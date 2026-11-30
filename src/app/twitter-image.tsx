import { ImageResponse } from "next/og";
import { OG_ALT, OG_SIZE, ShareCard, ogFonts } from "@/lib/brand-art";

// X (Twitter) kartı; paylaşım görseliyle aynı çizim.
export const alt = OG_ALT;
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(<ShareCard />, { ...size, fonts: await ogFonts() });
}
