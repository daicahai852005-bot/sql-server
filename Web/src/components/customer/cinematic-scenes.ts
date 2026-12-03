const mediaPath = "/media/cinematic";

const scenes = [
  { file: "01-roasted-beans", title: "Hạt cà phê rang", description: "Hạt nâu sẫm, thơm ấm sau khi rang." },
  { file: "02-ground-coffee", title: "Cà phê vào phin", description: "Bột cà phê xay được dàn đều trong phin." },
  { file: "03-first-drip", title: "Từng giọt cà phê", description: "Cà phê nhỏ chậm qua đáy phin." },
  { file: "04-milk-and-ice", title: "Cà phê quyện sữa", description: "Cà phê còn ấm gặp sữa đặc và đá." },
  { file: "05-iced-coffee", title: "Ly cà phê sữa đá", description: "Vị cà phê đậm, dịu lại cùng sữa." },
] as const;

export const cinematicScenes = scenes.map(({ file, ...copy }) => ({
  ...copy,
  desktop: `${mediaPath}/${file}.webp`,
  mobile: `${mediaPath}/${file}-mobile.webp`,
}));

export const cinematicFallback = "/images/hien/coffee-hero.webp";
