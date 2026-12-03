
import "server-only";
import sharp from "sharp";
import { localMenuImages } from "@/lib/catalog/presentation";
import { SqlRule } from "./db";

const uploadedPrefix = "data:image/webp;base64,";
const maxInput = 750 * 1024;

export async function sqlMenuPhoto(input: Record<string, unknown>) {
  const mode = input.imageMode;
  if (mode === undefined || mode === "keep") return { replace: false, image: null };
  if (mode === "none") return { replace: true, image: null };
  if (mode === "local" && typeof input.image === "string" && localMenuImages.some(choice => choice.image === input.image))
    return { replace: true, image: input.image };
  if (mode !== "upload" || typeof input.image !== "string" || input.image.length > Math.ceil(maxInput / 3) * 4
    || !/^[A-Za-z0-9+/]+={0,2}$/.test(input.image)) throw new SqlRule("INVALID_MENU_IMAGE");

  try {
    const buffer = Buffer.from(input.image, "base64");
    if (!buffer.length || buffer.length > maxInput) throw new Error("Invalid image size");
    const decoder = sharp(buffer, { limitInputPixels: 16_000_000 });
    const { format } = await decoder.metadata();
    if (!format || !["jpeg", "png", "webp"].includes(format)) throw new Error("Invalid image type");
    const webp = await decoder.rotate().resize(1000, 1000, { fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
    return { replace: true, image: uploadedPrefix + webp.toString("base64") };
  } catch {
    throw new SqlRule("INVALID_MENU_IMAGE");
  }
}
