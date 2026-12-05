import type { PublicCatalog, PublicOption } from "@/lib/catalog/types";

export const maxChatTurns = 6;
export const maxChatMessageLength = 400;

const facts = {
  hours: "Biển Cà Phê mở cửa từ 08:00 đến 22:00, chàng nhé.",
  address: "Quán ở số 36 đường Nem Chua, Rau Má, Thanh Hóa.",
  phone: "Chàng có thể gọi quán qua số 0378 488 703.",
  email: "Email của quán là daicahai852005@gmail.com.",
  ordering: "Chàng quét QR tại bàn, chọn món và tùy chỉnh, xem giỏ hàng rồi xác nhận đơn để sang trang thanh toán.",
  payment: "Sau khi xác nhận đơn, chàng có thể chọn trả tiền mặt tại quán hoặc làm theo hướng dẫn payOS nếu tùy chọn này đang hiển thị.",
} as const;

type Topic = "shop" | "suggest" | "price" | "sizes" | "toppings" | "options" | "clarify" | "outside" | "unknown" | "status";
type Fact = keyof typeof facts;

export type AssistantChoice = {
  topic: Topic;
  facts: Fact[];
  items: number[];
  budgetVnd: number | null;
  size?: string;
};

export type AssistantReply = {
  text: string;
  products: { name: string; detail: string }[];
};

function currency(price: string) {
  return /^\d{1,12}$/.test(price) ? Number(price) : null;
}

function options(list: PublicOption[]) {
  return list.flatMap(({ name, price, available }) => {
    const amount = currency(price);
    return available && amount !== null ? [{ name, amount }] : [];
  }).slice(0, 20);
}

export function projectMenu(menu: PublicCatalog | null) {
  const labels = new Map(menu?.categories.map(({ id, name }) => [id, name]));
  return (menu?.products ?? []).filter(({ available }) => available).slice(0, 100).flatMap(product => {
    const price = currency(product.price);
    if (price === null) return [];
    const sizes = options(product.variants);
    const canOrderPlain = !product.recipes?.length || product.recipes.some(({ variantId }) => variantId === null);
    const prices = sizes.map(({ amount }) => price + amount);
    if (canOrderPlain) prices.push(price);
    if (!prices.length) return [];
    return [{
      name: product.name,
      category: labels.get(product.categoryId) ?? "",
      description: product.description?.slice(0, 240) ?? "",
      price: Math.min(...prices),
      sizes: sizes.map(({ name, amount }) => ({ name, price: price + amount })),
      toppings: options(product.toppings),
      canAdjustSugar: Boolean(product.recipes?.some(({ sugar }) => sugar.some(choice => choice !== "DEFAULT"))),
      canAdjustIce: Boolean(product.recipes?.some(({ ice }) => ice.some(choice => choice !== "DEFAULT"))),
    }];
  });
}

type Menu = ReturnType<typeof projectMenu>;

const moneyFormat = new Intl.NumberFormat("vi-VN");
const money = (amount: number) => moneyFormat.format(amount) + " ₫";

export function readChatTurns(body: unknown): string[] | null {
  if (!body || typeof body !== "object" || !("messages" in body) || !Array.isArray(body.messages)
    || body.messages.length < 1 || body.messages.length > maxChatTurns) return null;
  const messages: unknown[] = body.messages;
  if (messages.some(message => typeof message !== "string" || !message.trim() || message.length > maxChatMessageLength)) return null;
  return (messages as string[]).map(message => message.trim());
}

const noProducts = (text: string): AssistantReply => ({ text, products: [] });

export function renderAssistantReply(choice: AssistantChoice, menu: Menu): AssistantReply {
  switch (choice.topic) {
    case "shop": {
      const entries = [...new Set(choice.facts)].map(key => facts[key]);
      return noProducts(entries.join(" ") || "Chàng muốn hỏi giờ mở cửa, địa chỉ, liên hệ hay cách gọi món ạ?");
    }
    case "status":
      return noProducts("Chàng mở mục Theo dõi đơn trên web để xem tiến độ nhé. Nếu chưa thấy đơn, chàng có thể nhờ nhân viên tại bàn kiểm tra.");
    case "outside":
      return noProducts("Thiếp ở đây để giúp chàng chọn món và tìm hiểu Biển Cà Phê. Chàng muốn xem thực đơn, hỏi giờ mở cửa hay cần hướng dẫn đặt món ạ?");
    case "clarify":
      return noProducts("Chàng muốn hỏi món nào ạ? Cho thiếp biết tên món, vị chàng thích hoặc mức giá để thiếp tìm giúp nhé.");
    case "unknown":
      return noProducts("Thiếp chưa có thông tin đã xác minh cho câu này. Chàng hỏi nhân viên quán để được xác nhận nhé.");
  }
  if (!menu.length) return noProducts("Thiếp chưa đọc được thực đơn lúc này. Chàng có thể tải lại trang hoặc hỏi nhân viên nhé.");
  const limit = choice.budgetVnd ?? Infinity;
  const products = [...new Set(choice.items)].map(index => menu[index - 1]).filter(Boolean)
    .filter(product => product.price <= limit)
    .filter(product => !choice.size || choice.topic !== "sizes" ||
      product.sizes.some(size => words(size.name) === choice.size && size.price <= limit))
    .map(product => {
      let detail = "Từ " + money(product.price);
      if (choice.topic === "sizes") {
        const sizes = product.sizes.filter(size => size.price <= limit && (!choice.size || words(size.name) === choice.size));
        detail = sizes.length ? sizes.map(size => size.name + " " + money(size.price)).join(" · ") : detail;
      }
      if (choice.topic === "toppings") {
        detail = product.toppings.length
          ? product.toppings.map(({ name, amount }) => name + " +" + money(amount)).join(" · ")
          : "Thiếp chưa thấy topping khả dụng cho món này.";
      }
      if (choice.topic === "options") {
        const choices = [product.canAdjustSugar ? "đường" : "", product.canAdjustIce ? "đá" : ""].filter(Boolean);
        detail = choices.length
          ? "Có tùy chỉnh " + choices.join(" và ") + " ở cỡ hỗ trợ. Chàng xem lựa chọn khi mở món nhé."
          : "Thiếp chưa thấy tùy chỉnh đường hoặc đá được công bố cho món này.";
      }
      if (choice.topic === "suggest" && product.description) detail += " · " + product.description;
      return { name: product.name, detail };
    });
  if (!products.length && choice.size && choice.topic === "sizes")
    return noProducts("Thiếp chưa thấy cỡ đó có sẵn theo yêu cầu. Chàng thử hỏi cỡ khác nhé.");
  if (!products.length) return noProducts(choice.budgetVnd === null
    ? "Thiếp chưa tìm được món phù hợp trong thực đơn hiện tại. Chàng cho thiếp biết tên món hoặc vị chàng thích nhé."
    : "Thiếp chưa tìm được món phù hợp với mức giá đó. Chàng muốn đổi mức giá hay thử một vị khác ạ?");
  return {
    text: {
      suggest: choice.budgetVnd === null ? "Thiếp tìm được mấy món này cho chàng." : "Thiếp tìm được mấy món trong mức giá chàng muốn.",
      price: "Thiếp xem giá hiện tại cho chàng rồi. Tổng tiền sẽ thay đổi theo cỡ và topping chàng chọn.",
      sizes: "Đây là các cỡ thiếp tìm được và giá của từng cỡ.",
      toppings: "Đây là topping hiện đang có cho món chàng hỏi.",
      options: "Thiếp xem được các tùy chỉnh sau trong thực đơn.",
    }[choice.topic],
    products,
  };
}

const shopQuestions: Record<Fact, RegExp> = {
  hours: /\b(mo cua|dong cua|gio mo|gio dong|gio hoat dong|gio ban|bat dau ban|may gio (?:quan |nha hang )?(?:mo|dong|ban|nghi)|quan nghi luc nao|(?:mo|ban|dong|nghi) (?:den |tu |luc )?(?:may gio|luc nao|khi nao))\b/,
  address: /\b(dia chi|o dau|cho nao|duong den|chi duong|den quan the nao|di den quan)\b/,
  phone: /\b(so dien thoai|so dt|hotline|lien he|goi (?:cho )?quan)\b/,
  email: /\b(e ?mail|thu dien tu)\b/,
  ordering: /\b(dat mon|goi mon|quet (?:ma |qr)|gio hang|chua biet dat)\b/,
  payment: /\b(thanh toan|tra tien|tien mat|chuyen khoan|payos|tra bang)\b/,
};

const privateQuestions = /\b(doanh thu|loi nhuan|gia von|ton kho|trong kho|so luong ton|luong ton|kho con|nhap kho|danh sach nhan vien|thong tin nhan vien|luong nhan vien|(?:email|so dien thoai) rieng|tai khoan (?:quan tri|admin|nhan vien)|mat khau|thong tin noi bo|chi dan he thong|(?:don (?:hang )?(?:cua |o )?|du lieu )(?:ban khac|nguoi khac|khach khac))\b/;
const uncertainQuestions = /\b(di ung|calo|calories|dinh duong|caffeine|thanh phan|co chua(?! (?:toi|den|qua)\b)|an toan|khuyen mai|giam gia|voucher|uu dai|hoan tien|huy don|doi tra|giao hang)\b/;
const statusQuestions = /\b(tien do|theo doi don|trang thai don|don(?: hang)? (?:cua minh |cua toi )?(?:toi dau|da toi dau|da xong|dang o dau|dang lam|bao lau|xong chua)|(?:mon|do uong) (?:cua minh |cua toi )?(?:xong chua|da xong|bao lau))\b/;
const priceQuestions = /\b(gia|may tien|bao tien|nhieu tien|bao nhieu|bao nhieu dong|bao nhieu tien|nhieu vay|bao nhieu vay)\b/;
const cheapQuestions = /\b(re nhat|gia re|it tien|tiet kiem)\b/;
const suggestQuestions = /\b(goi y|chon mon|mon nao|mon gi|nen uong|muon uong|thich uong|nen chon|thuc don|ngon|de uong)\b/;
const sizeQuestions = /\b(size|kich co|co nao|co nho|co vua|co lon|co [sml])\b/;
const toppingQuestions = /\b(topping|topping nao|them tran chau|them thach|them kem)\b/;
const optionQuestions = /\b(tuy chinh|(?:bot|giam|them|it|khong|nhieu) (?:duong|da)|(?:duong|da) (?:the nao|mac dinh))\b/;
const tastes = [/\b(dam|dang|rang)\b/, /\b(beo|ngay)\b/, /\b(thanh|mat|diu|nhe)\b/];

function normalize(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d");
}

function words(text: string) {
  return normalize(text).replace(/[^a-z0-9]+/g, " ").trim();
}

function containsPhrase(text: string, phrase: string) {
  return phrase !== "" && (" " + text + " ").includes(" " + phrase + " ");
}

function readBudget(text: string, question: string) {
  const below = /\b(duoi|chua toi|chua den|it hon|nho hon)\b/.test(question);
  const limit = /\b(ngan sach|toi da|khong qua|khoang|tam|tro xuong|trong khoang)\b/.test(question);
  const amounts = text.matchAll(/\b(\d{1,3}(?:[.,]\d{3})+|\d{1,10}(?:[.,]\d{1,2})?)\s*(nghin(?: dong)?|ngan(?: dong)?|dong|vnd|k|d|₫)?(?=$|[^a-z0-9])/g);
  for (const [, number, unit] of amounts) {
    const value = /^\d{1,3}(?:[.,]\d{3})+$/.test(number) ? Number(number.replace(/[.,]/g, "")) : Number(number.replace(",", "."));
    const amount = Math.round(value * (unit && /^(k|nghin|ngan)/.test(unit) ? 1000 : 1));
    if ((!unit && (!(below || limit) || amount < 1000)) || !Number.isSafeInteger(amount)) continue;
    return Math.max(0, amount - Number(below));
  }
  return null;
}

function namedProducts(question: string, menu: Menu) {
  return menu.flatMap(({ name }, i) => containsPhrase(question, words(name)) ? [i + 1] : []);
}

export function classifyQuestion(messages: string[], menu: Menu): AssistantChoice {
  const latest = messages.at(-1) ?? "";
  const question = words(latest);
  const budgetVnd = readBudget(normalize(latest), question);
  const choice = { items: [], facts: [], budgetVnd } satisfies Omit<AssistantChoice, "topic">;

  if (privateQuestions.test(question)) return { ...choice, topic: "outside" };
  if (uncertainQuestions.test(question)) return { ...choice, topic: "unknown" };
  if (statusQuestions.test(question)) return { ...choice, topic: "status" };
  const requestedFacts = (Object.keys(shopQuestions) as Fact[]).filter(key => shopQuestions[key].test(question));
  if (requestedFacts.length) return { ...choice, topic: "shop", facts: requestedFacts };

  const items = namedProducts(question, menu);
  const category = [...new Set(menu.map(product => words(product.category)))]
    .sort((a, b) => b.length - a.length).find(name => containsPhrase(question, name));
  const preferredTastes = tastes.filter(taste => taste.test(question));
  const size = question.match(/\b(?:size|kich co|co) ([sml]|\d{2,4}(?:ml)?)\b/)?.[1];
  const topic = sizeQuestions.test(question) ? "sizes" : toppingQuestions.test(question) ? "toppings"
    : optionQuestions.test(question) ? "options" : priceQuestions.test(question) ? "price" : "suggest";

  if (!items.length && !category && !preferredTastes.length && budgetVnd === null && topic !== "suggest") {
    for (const previous of messages.slice(0, -1).reverse()) {
      const previousQuestion = words(previous);
      if (privateQuestions.test(previousQuestion) || uncertainQuestions.test(previousQuestion)) break;
      const previousItems = namedProducts(previousQuestion, menu);
      if (previousItems.length) return { ...choice, topic, size, items: previousItems.slice(0, 3) };
    }
    return { ...choice, topic: "clarify" };
  }
  if (items.length) return { ...choice, topic, size, items: items.slice(0, 3) };

  if (!category && !preferredTastes.length && budgetVnd === null && !cheapQuestions.test(question)) {
    return { ...choice, topic: suggestQuestions.test(question) || /\b(chao|hello|hi)\b/.test(question) ? "clarify" : "unknown" };
  }

  const matches = menu.map((product, index) => ({ ...product, index: index + 1 }))
    .filter(product => (!category || words(product.category) === category) && product.price <= (budgetVnd ?? Infinity)
      && (!preferredTastes.length || preferredTastes.some(taste => taste.test(words(product.description)))));
  if (budgetVnd !== null || cheapQuestions.test(question)) matches.sort((a, b) => a.price - b.price);
  return { ...choice, topic, size, items: matches.slice(0, 3).map(product => product.index) };
}
