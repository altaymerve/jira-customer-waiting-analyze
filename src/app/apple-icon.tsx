import { ImageResponse } from "next/og";
import { Logo } from "@/lib/brand-art";

// iPhone/iPad ana ekranına eklenince görünen simge. iOS köşeleri kendisi yuvarlar; bu yüzden tam kare çizilir.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#0b64ad" }}>
        <Logo size={180} />
      </div>
    ),
    { ...size },
  );
}
