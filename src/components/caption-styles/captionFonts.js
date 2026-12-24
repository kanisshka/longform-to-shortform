import { Anton, Archivo_Black, Inter, Lato, Luckiest_Guy, Montserrat, Poppins } from "next/font/google";

/*
  The fonts the caption styles use. All of them are free on Google Fonts.
  Like the page font (see app/layout.js), next/font downloads them when the app is built and serves them
  from our own app, so visitors' browsers never contact Google.

  Each preset in features/caption-styles/captionStylePresets.js names its font family. The list at the bottom
  turns that name into the loaded font. When a preset starts to use another font or another weight, add it here too.
  Only the weights we show are downloaded.
*/
const montserrat = Montserrat({ subsets: ["latin"], weight: "800" });
const luckiestGuy = Luckiest_Guy({ subsets: ["latin"], weight: "400" });
const poppins = Poppins({ subsets: ["latin"], weight: "700" });
const inter = Inter({ subsets: ["latin"], weight: "800" });
const lato = Lato({ subsets: ["latin"], weight: "700" });
const anton = Anton({ subsets: ["latin"], weight: "400" });
const archivoBlack = Archivo_Black({ subsets: ["latin"], weight: "400" });

export const captionFonts = {
  Montserrat: montserrat,
  "Luckiest Guy": luckiestGuy,
  Poppins: poppins,
  Inter: inter,
  Lato: lato,
  Anton: anton,
  "Archivo Black": archivoBlack,
};
