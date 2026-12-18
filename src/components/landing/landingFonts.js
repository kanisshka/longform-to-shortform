import { Archivo, Inter, Lato, Luckiest_Guy, Montserrat, Poppins } from "next/font/google";

/*
  The fonts of the landing page. next/font downloads them at build time and serves them from our own app (visitors' browsers never
  contact Google).
  - Archivo is the page's font. Its "wdth" axis is what makes the headline words squeezed ("shorts") and stretched ("long")
    (CSS font-stretch).
  - The others only draw the caption and hook mock-ups, so they look like the real styles of the product.
  Each one sets a CSS variable (--font-archivo, --font-montserrat...) that the landing page's styles use.
*/
export const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });
const montserrat = Montserrat({ subsets: ["latin"], weight: "800", variable: "--font-montserrat", display: "swap" });
const poppins = Poppins({ subsets: ["latin"], weight: "700", variable: "--font-poppins", display: "swap" });
const inter = Inter({ subsets: ["latin"], weight: "800", variable: "--font-inter", display: "swap" });
const lato = Lato({ subsets: ["latin"], weight: "700", variable: "--font-lato", display: "swap" });
const luckiest = Luckiest_Guy({ subsets: ["latin"], weight: "400", variable: "--font-luckiest", display: "swap" });

// Put this on the element that holds the whole landing page.
export const landingFontClasses = [archivo, montserrat, poppins, inter, lato, luckiest].map((font) => font.variable).join(" ");
