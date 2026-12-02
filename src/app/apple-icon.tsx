import { ImageResponse } from "next/og";
import { brandMarkDataUrl } from "@/lib/brand";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <img src={brandMarkDataUrl({ radius: 0 })} width={180} height={180} alt="" />
    ),
    { ...size }
  );
}
