import type { Metadata } from "next";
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
        {demoLogin() && <p role="note" style={{ margin: 0, padding: "6px 16px", background: "#fff3cd", fontSize: 13, textAlign: "center" }}>Demo sign-in: these are test accounts, not real Google sign-in.</p>}
        {children}
      </body>
    </html>
  );
}
