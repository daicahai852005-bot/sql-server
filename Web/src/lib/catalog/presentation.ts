import { formatVnd } from "@/lib/utils";
import { previewProducts } from "@/components/customer/preview-menu";

export const localMenuImages = previewProducts.map(({ image, name }) => ({ image, name }));

export function normalizeSearch(value: string) {
  return value.trim().toLocaleLowerCase("vi").normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d");
}

export function menuPrice(value: number | string) {
  return formatVnd(typeof value === "string" ? BigInt(value) : value);
}

export function displayExpiry(value: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short", timeStyle: "short", hour12: false, timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(value));
}
