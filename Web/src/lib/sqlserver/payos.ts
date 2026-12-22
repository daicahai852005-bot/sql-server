import "server-only";
import { randomInt, randomUUID } from "node:crypto";
import { pool, rows, SqlRule, transaction } from "./db";
import { sessionByHash, type SqlConnection } from "./catalog";
import { lockedOrder, startSqlPreparation } from "./staff";
import { paymentTotals } from "./orders";
import { recordSqlPayment } from "./payments";
import { payOsClient, payOsEnabled, payOsOrderOrigin } from "./payos-client";

type Checkout = { id: string; orderCode: string; amount: string; expiresAt: string; linkId: string | null };
type PayOs = NonNullable<ReturnType<typeof payOsClient>>;
type Link = Awaited<ReturnType<PayOs["paymentRequests"]["get"]>>;
const selectCheckout = [
  "SELECT CONVERT(varchar(36),order_id) id, CONVERT(varchar(20),order_code) orderCode,",
  "CONVERT(varchar(24),amount) amount, CONVERT(varchar(35),expires_at,127) expiresAt,link_id linkId",
  "FROM dbo.payos_checkouts",
].join(" ");
const payOsLink = /^[a-f0-9]{32}$/i;
const bankReference = /^[a-z0-9_./:-]{1,120}$/i;

async function assertOwner(db: SqlConnection, hash: string, id: string) {
  const session = await sessionByHash(hash, db, true);
  if (!session?.active || !session.valid || session.closed) throw new SqlRule("INVALID_SESSION");
  const owned = await rows(db, "SELECT id FROM dbo.orders WHERE id=@id AND session_id=@session", { id, session: session.id });
  if (!owned.length) throw new SqlRule("ORDER_NOT_FOUND");
}

async function checkoutForOrder(db: SqlConnection, id: string) {
  const [checkout] = await rows<Checkout>(db, selectCheckout + " WHERE order_id=@id", { id });
  return checkout;
}

function matchesCheckout(checkout: Checkout, link: Link) {
  return String(link.orderCode) === checkout.orderCode && String(link.amount) === checkout.amount &&
    payOsLink.test(link.id) && (!checkout.linkId || checkout.linkId === link.id);
}

async function applyPayment(checkout: Checkout, link: Link) {
  if (!matchesCheckout(checkout, link)) throw new SqlRule("PAYOS_LINK_MISMATCH");
  // Only a provider-confirmed, terminal link without any transfer can release the cash lock.
  const cancelled = (link.status === "CANCELLED" || link.status === "EXPIRED") &&
    link.amountPaid === 0 && Array.isArray(link.transactions) && link.transactions.length === 0;
  if (!cancelled && link.amountPaid <= 0) return false;
  const paid = link.status === "PAID" && String(link.amountPaid) === checkout.amount && link.amountRemaining === 0;
  const payments = Array.isArray(link.transactions) ? link.transactions : [];
  const reference = payments.length === 1 ? payments[0].reference : "";
  return transaction(async (db) => {
    const order = await lockedOrder(db, checkout.id);
    const [saved] = await rows<{ paid: string | null; amount: string; linkId: string | null; review: boolean }>(db, [
      "SELECT paid_payment_id paid,CONVERT(varchar(24),amount) amount,link_id linkId, review_required review",
      "FROM dbo.payos_checkouts WHERE order_id=@id AND order_code=@code",
    ].join(" "), { id: order.id, code: checkout.orderCode });
    // A concurrent check may already have retired this attempt and opened another one.
    if (!saved && cancelled) return false;
    if (!saved || saved.amount !== order.total || (saved.linkId && saved.linkId !== link.id))
      throw new SqlRule("PAYOS_LINK_MISMATCH");
    if (saved.paid) return true;

    const uncharged = BigInt((await paymentTotals(db, order.id)).charged) === BigInt(0);
    if (cancelled) {
      if (saved.review || !uncharged) return false;
      // Archive the unpaid attempt. A retry needs a fresh, unique payOS order code.
      await rows(db, [
        "DELETE FROM dbo.payos_checkouts WHERE order_id=@id AND order_code=@code",
        "AND paid_payment_id IS NULL AND review_required=0;",
        "IF @@ROWCOUNT=1 INSERT dbo.audit_logs(action,entity,entity_id,metadata)",
        "VALUES (N'PAYOS_LINK_RELEASED',N'orders',@id,@metadata);",
      ].join(" "), { id: order.id, code: checkout.orderCode, metadata: JSON.stringify({
        orderCode: checkout.orderCode, linkId: link.id, amount: checkout.amount, status: link.status,
      }) });
      return false;
    }

    const record = paid && bankReference.test(reference) && uncharged;
    if (!record) {
      await rows(db, "UPDATE dbo.payos_checkouts SET link_id=@link,review_required=1 WHERE order_id=@id",
        { id: order.id, link: link.id });
      return false;
    }

    const canPrepare = order.status === "PENDING" || order.status === "ACCEPTED";
    const entry = await recordSqlPayment(db, { order: order.id, key: randomUUID(), operation: "PAYOS_CONFIRMED",
      amount: order.total, method: "PAYOS", externalReference: "PAYOS-" + reference });
    if (canPrepare) await startSqlPreparation(db, order, null, "PAYOS_CONFIRMED");
    await rows(db, [
      "UPDATE dbo.payos_checkouts SET link_id=@link,paid_payment_id=@payment,review_required=@review",
      "WHERE order_id=@id;",
      "IF @review=1 INSERT dbo.audit_logs(action,entity,entity_id) VALUES (N'PAYOS_LATE_PAYMENT',N'orders',@id);",
    ].join(" "), { id: order.id, link: link.id, payment: entry.id, review: !canPrepare });
    return true;
  });
}

export async function openPayOsCheckout(hash: string, id: string) {
  const client = payOsClient();
  const origin = payOsOrderOrigin();
  if (!client || !origin || !payOsEnabled()) throw new SqlRule("PAYOS_DISABLED");
  const checkout = await transaction(async (db) => {
    await assertOwner(db, hash, id);
    const order = await lockedOrder(db, id);
    if (order.expired || !["PENDING", "ACCEPTED"].includes(order.status) || order.cashRequestedAt ||
      BigInt((await paymentTotals(db, id)).charged) > BigInt(0)) throw new SqlRule("PAYMENT_CLOSED");
    const existing = await checkoutForOrder(db, id);
    if (existing) return existing;
    if (!Number.isSafeInteger(Number(order.total)) || Number(order.total) <= 0) throw new SqlRule("PAYMENT_CLOSED");
    const [created] = await rows<Checkout>(db, [
      "INSERT dbo.payos_checkouts(order_id,order_code,amount,expires_at)",
      "OUTPUT CONVERT(varchar(36),inserted.order_id) id,CONVERT(varchar(20),inserted.order_code) orderCode,",
      "CONVERT(varchar(24),inserted.amount) amount,CONVERT(varchar(35),inserted.expires_at,127) expiresAt,inserted.link_id linkId",
      "SELECT id,@orderCode,total,DATEADD(second,-30,reservation_expires_at) FROM dbo.orders",
      "WHERE id=@id AND reservation_expires_at>DATEADD(second,90,SYSDATETIMEOFFSET());",
    ].join(" "), { id, orderCode: String(randomInt(100_000_000_000, 1_000_000_000_000)) });
    if (!created) throw new SqlRule("ORDER_EXPIRED");
    return created;
  });
  if (Date.parse(checkout.expiresAt) <= Date.now()) throw new SqlRule("ORDER_EXPIRED");
  if (checkout.linkId) return { checkoutUrl: "https://pay.payos.vn/web/" + checkout.linkId };

  const back = new URL("/payment", origin);
  back.searchParams.set("orderId", id);
  const orderCode = Number(checkout.orderCode);
  let linkId: string;
  try {
    const link = await client.paymentRequests.create({
      orderCode, amount: Number(checkout.amount), description: "BIEN" + checkout.orderCode,
      cancelUrl: back.href, returnUrl: back.href, expiredAt: Math.floor(Date.parse(checkout.expiresAt) / 1000),
    });
    if (link.orderCode !== orderCode || String(link.amount) !== checkout.amount || link.currency !== "VND" ||
      !payOsLink.test(link.paymentLinkId)) throw new SqlRule("PAYOS_LINK_MISMATCH");
    linkId = link.paymentLinkId;
  } catch (issue) {
    if (issue instanceof SqlRule) throw issue;
    const link = await client.paymentRequests.get(orderCode);
    if (!matchesCheckout(checkout, link)) throw new SqlRule("PAYOS_LINK_MISMATCH");
    if (await applyPayment(checkout, link)) return { paid: true };
    if (link.status !== "PENDING") throw new SqlRule("PAYMENT_CLOSED");
    linkId = link.id;
  }
  const [stored] = await rows<{ linkId: string }>(await pool(), [
    "UPDATE dbo.payos_checkouts SET link_id=@link OUTPUT inserted.link_id linkId",
    "WHERE order_id=@id AND order_code=@code AND (link_id IS NULL OR link_id=@link);",
  ].join(" "), { id, code: checkout.orderCode, link: linkId });
  if (!stored) throw new SqlRule("PAYOS_LINK_MISMATCH");
  return { checkoutUrl: "https://pay.payos.vn/web/" + stored.linkId };
}

export async function checkPayOsCheckout(hash: string, id: string) {
  const client = payOsClient();
  if (!client) throw new SqlRule("PAYOS_DISABLED");
  const checkout = await transaction(async (db) => {
    await assertOwner(db, hash, id);
    return checkoutForOrder(db, id);
  });
  if (!checkout) return { paid: false };
  return { paid: await applyPayment(checkout, await client.paymentRequests.get(Number(checkout.orderCode))) };
}

export async function receivePayOsNotice(client: PayOs, data: { orderCode: number; paymentLinkId: string }) {
  const [checkout] = await rows<Checkout>(await pool(), selectCheckout + " WHERE order_code=@code",
    { code: String(data.orderCode) });
  if (!checkout || (checkout.linkId && checkout.linkId !== data.paymentLinkId)) return;
  const link = await client.paymentRequests.get(data.paymentLinkId);
  await applyPayment(checkout, link);
}
