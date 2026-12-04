import { NextResponse, type NextRequest } from "next/server";
import { readPublicMenu } from "@/lib/catalog/public";
import { classifyQuestion, projectMenu, readChatTurns, renderAssistantReply } from "@/lib/customer-assistant";
import { customerAssistantOrigin } from "@/lib/customer-assistant-site";
import { readCheckoutBody } from "@/lib/ordering/server";

type AssistantMenu = ReturnType<typeof projectMenu>;
let cachedMenu: { value: AssistantMenu; expiresAt: number } | undefined;
let pendingMenu: Promise<AssistantMenu> | undefined;

function loadMenu() {
  if (cachedMenu && cachedMenu.expiresAt > Date.now()) return cachedMenu.value;
  // Share a short-lived copy of public menu data to avoid duplicate SQL reads during a burst of questions.
  pendingMenu ??= readPublicMenu().then(catalog => {
    const value = projectMenu(catalog);
    if (catalog) cachedMenu = { value, expiresAt: Date.now() + 10_000 };
    return value;
  }).finally(() => { pendingMenu = undefined; });
  return pendingMenu;
}

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: NextRequest) {
  const origin = customerAssistantOrigin(request.headers.get("host"));
  if (!origin) return reply({ error: "Không tìm thấy trợ lý." }, 404);
  if (request.headers.get("origin") !== origin)
    return reply({ error: "Thiếp chưa nhận được yêu cầu từ trang thực đơn." }, 403);
  const messages = readChatTurns(await readCheckoutBody(request, 16 * 1024));
  if (!messages) return reply({ error: "Chàng gửi lại câu hỏi ngắn hơn nhé." }, 400);
  const menu = await loadMenu();
  return reply({ data: renderAssistantReply(classifyQuestion(messages, menu), menu) });
}
