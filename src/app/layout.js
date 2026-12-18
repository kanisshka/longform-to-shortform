import { archivo } from "@/components/landing/landingFonts";
import "./globals.css";


export const metadata = {
  title: "Video AI Dashboard",
  description: "Choose a tool and transform your video with AI-powered features.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={archivo.className}>
      <body>{children}</body>
    </html>
  );
}
