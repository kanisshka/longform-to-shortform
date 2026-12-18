import { JetBrains_Mono } from "next/font/google";

// The small "machine" labels on the login page (times, scores, status words). Served from our own app like the other fonts.
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-mono", display: "swap" });
export const loginFontClass = mono.variable;
