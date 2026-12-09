import { Instrument_Sans } from "next/font/google";
import "./globals.css";

// next/font downloads the font at build time and serves it from our own app,
// so visitors' browsers never contact Google.
const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
});

export const metadata = {
  title: "Video AI Dashboard",
  description: "Choose a tool and transform your video with AI-powered features.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={instrumentSans.className}>
      <body>{children}</body>
    </html>
  );
}
