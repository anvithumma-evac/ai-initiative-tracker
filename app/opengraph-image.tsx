import { ImageResponse } from "next/og";

// The picture shown when the site's link is shared (Slack, email, Teams).
export const alt = "Evidence Action AI Initiative Tracker: ask the AI team for help";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#20253a", color: "#fff", padding: "72px 80px 0" }}>
        <div style={{ display: "flex", fontSize: 30, color: "#d5f4f7" }}>Evidence Action AI Initiative Tracker</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 92, fontWeight: 700, lineHeight: 1.02, letterSpacing: -2 }}>Ask the AI team for help</div>
          <div style={{ display: "flex", fontSize: 34, marginTop: 24, color: "#d5f4f7" }}>Send a request in two minutes. No sign-in needed.</div>
        </div>
        {/* eased gradient: extra stops so the blend has no hard bands */}
        <div style={{ display: "flex", height: 18, margin: "0 -80px", backgroundImage: "linear-gradient(to right, #e600a0 0%, #ea3fb4 14%, #f08bcc 30%, #ecfafb 50%, #b6cffc 68%, #8bb2fb 84%, #5e93fb 100%)" }} />
      </div>
    ),
    size,
  );
}
