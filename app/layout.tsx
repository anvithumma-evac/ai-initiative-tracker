import type { Metadata } from "next";
import Motion from "@/components/Motion";
import { demoLogin } from "@/lib/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Initiative Tracker | Evidence Action",
  description: "Every AI idea and project across Evidence Action, from request to deployment.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {demoLogin() && <p role="note" style={{ margin: 0, padding: "6px 16px", background: "#fff3cd", fontSize: 13, textAlign: "center" }}>Temporary team-password sign-in. Google sign-in comes later.</p>}
        {children}
        <Motion />
      </body>
    </html>
  );
}
