import { formatVnd } from "@/lib/utils";
import { previewProducts } from "@/components/customer/preview-menu";

export const localMenuImages = [
  ...previewProducts.map(({ image, name }) => ({ image, name })),
  { image: "/images/hien/phin-den-da.webp", name: "Phin đen đá" },
  { image: "/images/hien/ca-phe-muoi.webp", name: "Cà phê muối" },
  { image: "/images/hien/ca-phe-dua.webp", name: "Cà phê dừa" },
  { image: "/images/hien/cacao-sua-da.webp", name: "Cacao sữa đá" },
  { image: "/images/hien/tra-sua-tran-chau.webp", name: "Trà sữa trân châu" },
  { image: "/images/hien/tra-vai.webp", name: "Trà vải" },
];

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
