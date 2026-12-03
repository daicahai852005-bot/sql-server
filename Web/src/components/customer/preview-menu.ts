export const categories = [
  { id: "all", label: "Tất cả" },
  { id: "coffee", label: "Cà phê" },
  { id: "tea", label: "Trà" },
  { id: "matcha", label: "Matcha" },
] as const;

export type MenuCategory = (typeof categories)[number]["id"];

export type PreviewProduct = {
  id: string;
  name: string;
  description: string;
  price: number;
  category: Exclude<MenuCategory, "all">;
  image: string;
};

export const previewProducts: PreviewProduct[] = [
  { id: "ca-phe-sua", name: "Cà phê sữa", description: "Cà phê phin đậm vị, quyện cùng sữa đặc.", price: 35000, category: "coffee", image: "/images/hien/ca-phe-sua.webp" },
  { id: "bac-xiu", name: "Bạc xỉu", description: "Vị sữa béo dịu với một lớp cà phê thơm.", price: 40000, category: "coffee", image: "/images/hien/bac-xiu.webp" },
  { id: "matcha-latte", name: "Matcha latte", description: "Matcha thơm nhẹ hòa cùng sữa tươi.", price: 45000, category: "matcha", image: "/images/hien/matcha-latte.webp" },
  { id: "tra-dao", name: "Trà đào cam sả", description: "Trà mát cùng đào, cam và hương sả.", price: 50000, category: "tea", image: "/images/hien/tra-dao.webp" },
];
