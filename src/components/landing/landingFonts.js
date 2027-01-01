import { Archivo } from "next/font/google";

/*
  Archivo, the font of the app's pages (the root layout puts it on every page). next/font downloads it at build time and serves it
  from our own app (visitors' browsers never contact Google). The home page brings its own font files (public/clipscaler/fonts).
*/
export const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });
