import type { Metadata, Viewport } from "next";
import Motion from "@/components/Motion";
import "./globals.css";

const site = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";
const description = "Ask Evidence Action's AI team for help with a project, and see every AI idea from request to deployment.";

// Link previews (Slack, email, Teams) use these; the preview image is app/opengraph-image.tsx.
export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: "AI Initiative Tracker | Evidence Action",
  description,
  applicationName: "AI Initiative Tracker",
  openGraph: { type: "website", siteName: "Evidence Action", title: "Ask the AI team for help", description, url: "/" },
  twitter: { card: "summary_large_image", title: "Ask the AI team for help", description },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#20253a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Motion />
      </body>
    </html>
  );
}
