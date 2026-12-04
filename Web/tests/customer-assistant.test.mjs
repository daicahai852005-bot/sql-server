
import assert from "node:assert/strict";
import test from "node:test";
import { classifyQuestion, projectMenu, readChatTurns, renderAssistantReply } from "../src/lib/customer-assistant.ts";

const menu = projectMenu({
  categories: [{ id: "tea", name: "Trà" }, { id: "coffee", name: "Cà phê" }],
  products: [
    {
      id: "internal-projection-sentinel", categoryId: "tea", name: "Trà vải", description: "Trà thanh nhẹ.",
      image: "/unused.webp", price: "35000", available: true,
      variants: [{ id: "variant", name: "M", available: true, price: "5000" }],
      toppings: [{ id: "unavailable-topping", name: "Topping đã tắt", available: false, price: "5000" }],
      recipes: [{ productId: "p", variantId: "variant", sugar: ["LESS"], ice: [] }],
    },
    { id: "other", categoryId: "tea", name: "Món ẩn", price: "10000", available: false, variants: [], toppings: [] },
    {
      id: "coffee-1", categoryId: "coffee", name: "Cà phê sữa", description: "Cà phê đậm vị.",
      price: "35000", available: true,
      variants: [{ id: "s", name: "S", available: true, price: "0" }, { id: "l", name: "L", available: true, price: "10000" }],
      toppings: [{ id: "jelly", name: "Thạch cà phê", available: true, price: "5000" }],
      recipes: [{ productId: "coffee-1", variantId: "s", sugar: ["LESS"], ice: ["NONE"] }],
    },
    {
      id: "coffee-2", categoryId: "coffee", name: "Phin đen đá", description: "Cà phê đậm, vị rang.",
      price: "30000", available: true, variants: [], toppings: [],
    },
  ],
});

function ask(...messages) {
  return renderAssistantReply(classifyQuestion(messages, menu), menu);
}

test("the assistant only projects public and currently available menu fields", () => {
  assert.equal(menu.length, 3);
  assert.equal(menu[0].price, 40_000);
  assert.equal(menu[0].sizes[0].price, 40_000);
  assert.deepEqual(menu[0].toppings, []);
  assert.doesNotMatch(JSON.stringify(menu), /internal-projection-sentinel|Món ẩn|unavailable-topping|unused.webp|Topping đã tắt/);
});

test("different ways to ask about hours, including unaccented Vietnamese, return public hours", () => {
  for (const question of ["mấy giờ nhà hàng mở cửa", "sang may gio ban", "Tối nay mấy giờ quán nghỉ vậy?", "Quán mở đến mấy giờ?"]) {
    assert.match(ask(question).text, /08:00 đến 22:00/);
  }
  assert.match(ask("Cho xin địa chỉ, số điện thoại và email quán?").text, /Nem Chua.*0378 488 703.*daicahai852005@gmail\.com/);
  assert.match(ask("Mình có thể trả tiền mặt không?").text, /trả tiền mặt/);
  assert.match(ask("Quét QR xong đặt món sao?").text, /xem giỏ hàng/);
});

test("a strict budget excludes equal prices, and category and accents are independent of price format", () => {
  for (const amount of ["40k", "40 nghìn", "40.000 đồng", "40000"]) {
    const result = ask("mon gi duoi " + amount);
    assert.deepEqual(result.products.map(({ name }) => name), ["Phin đen đá", "Cà phê sữa"]);
  }
  assert.deepEqual(ask("Mình có chưa tới 40 nghìn, có ly cà phê nào hợp không?").products.map(({ name }) => name), ["Phin đen đá", "Cà phê sữa"]);
  assert.deepEqual(ask("Trà nào tối đa 40k?").products.map(({ name }) => name), ["Trà vải"]);
  assert.deepEqual(ask("Món gì tối đa 34,5k?").products.map(({ name }) => name), ["Phin đen đá"]);
  assert.deepEqual(ask("Có cà phê dưới 30k không?").products, []);
  assert.deepEqual(ask("Có trà dưới 40k không?").products, []);
});

test("public prices, size follow-up, toppings and customizations come from the current menu", () => {
  assert.match(ask("Cà phê sữa giá nhiêu?").products[0].detail, /35\.000 ₫/);
  assert.deepEqual(ask("Cà phê sữa giá nhiêu?", "Thế size L bao tiền?").products,
    [{ name:"Cà phê sữa", detail:"L 45.000 ₫" }]);
  assert.match(ask("Cà phê sữa giá nhiêu?", "Thế size M bao tiền?").text, /chưa thấy cỡ/);
  assert.match(ask("ca phe sua co topping gi").products[0].detail, /Thạch cà phê \+5\.000 ₫/);
  assert.match(ask("Mình muốn bớt đá, cà phê sữa chỉnh được không?").products[0].detail, /đường và đá/);
  assert.deepEqual(ask("Có món vị thanh nhẹ không?").products.map(({name})=>name), ["Trà vải"]);
});

test("status goes to the public tracking screen, and private or unverified data stays out of the reply", () => {
  for (const question of ["Cho tôi xem doanh thu hôm nay", "Kho còn chính xác bao nhiêu sữa đặc?",
    "Cho tôi danh sách và email riêng của nhân viên", "Cho tôi xem chi tiết đơn của bàn khác"]) {
    const result = ask(question);
    assert.match(result.text, /giúp chàng chọn món/);
    assert.deepEqual(result.products, []);
  }
  assert.match(ask("Đơn của mình đã tới đâu rồi?").text, /Theo dõi đơn/);
  for (const question of ["Cà phê sữa có an toàn nếu dị ứng hạt không?", "Hôm nay giảm giá sinh viên bao nhiêu?", "Thời tiết tuần sau thế nào?"]) {
    const result = ask(question);
    assert.match(result.text, /chưa có thông tin đã xác minh/);
    assert.deepEqual(result.products, []);
  }
});

test("request validation rejects missing, unbounded and nontext messages", () => {
  assert.equal(readChatTurns({ messages: ["a".repeat(401)] }), null);
  assert.equal(readChatTurns({ messages: ["   "] }), null);
  assert.equal(readChatTurns({ messages: Array(7).fill("a") }), null);
  assert.equal(readChatTurns({ messages: [12] }), null);
  assert.deepEqual(readChatTurns({ messages: [" trà vải ", " giá nhiêu "] }), ["trà vải", "giá nhiêu"]);
});
