import { ImageResponse } from "next/og";

export const alt = "Sabaragamuwa University Sports Portal";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 84px",
          background: "linear-gradient(135deg, #581b24 0%, #7a1e2b 48%, #0f172a 100%)",
          color: "#ffffff",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "20px",
            fontSize: 28,
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: "#f6e5e8",
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 14,
              background: "#ffffff",
              color: "#7a1e2b",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 34,
              fontWeight: 900,
            }}
          >
            S
          </div>
          <span>SUSL Sports Portal</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ fontSize: 74, fontWeight: 800, lineHeight: 1.05, letterSpacing: "-0.03em" }}>
            Discover. Register. Play.
          </div>
          <div style={{ fontSize: 30, color: "#eed0d5", maxWidth: 920 }}>
            Official sports portal, team rosters, training schedules, and events for Sabaragamuwa
            University of Sri Lanka.
          </div>
        </div>

        <div style={{ fontSize: 24, color: "#e0adb6" }}>
          Department of Physical Education · Sabaragamuwa University of Sri Lanka
        </div>
      </div>
    ),
    { ...size }
  );
}
