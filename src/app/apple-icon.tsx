import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#1B100E",
        }}
      >
        <svg width="132" height="132" viewBox="-20 -22 40 44">
          <polygon
            points="0,-20 17.3,-10 17.3,10 0,20 -17.3,10 -17.3,-10"
            fill="#E0693A"
          />
          <polygon
            points="0,-9 7.8,-4.5 7.8,4.5 0,9 -7.8,4.5 -7.8,-4.5"
            fill="#1B100E"
          />
        </svg>
      </div>
    ),
    { ...size }
  );
}
