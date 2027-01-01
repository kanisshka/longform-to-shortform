import { archivo } from "@/components/landing/landingFonts";
import "./globals.css";

export const metadata = {
  title: "Clipscaler — long videos to shorts",
  description: "Paste a long video and get captioned shorts for TikTok and Reels.",
  metadataBase: new URL("https://clipscaler.com"), // link previews need the picture's full address (app/opengraph-image.png)
  openGraph: { siteName: "Clipscaler", type: "website" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={archivo.className}>
      <body>{children}</body>
    </html>
  );
}
