import { Abril_Fatface, Anton, Archivo_Black, Inter, Lato, Poppins } from "next/font/google";

/*
  The fonts the caption styles use (and the headline styles the home page shows). All of them are free on Google Fonts.
  Like the page font (see app/layout.js), next/font downloads them when the app is built and serves them
  from our own app, so visitors' browsers never contact Google.

  Each preset in features/caption-styles/captionStylePresets.js names its font family. The list at the bottom
  turns that name into the loaded font. When a preset starts to use another font or another weight, add it here too.
  The weights are those of the app's own font files (the fonts folder), so a preview matches the video. `preload: false`: a font
  is only fetched by a page that draws text in it.
*/
// Montserrat and Luckiest Guy come with the pages themselves (components/fonts.css, landing.css): declared again, both were
// downloaded twice.
const montserrat = { style: { fontFamily: "Montserrat" } };
const luckiestGuy = { style: { fontFamily: "'Luckiest Guy'" } };
const poppins = Poppins({ subsets: ["latin"], weight: "700", preload: false });
const inter = Inter({ subsets: ["latin"], weight: "700", preload: false });
const lato = Lato({ subsets: ["latin"], weight: "700", preload: false });
const anton = Anton({ subsets: ["latin"], weight: "400", preload: false });
const archivoBlack = Archivo_Black({ subsets: ["latin"], weight: "400", preload: false });
const abrilFatface = Abril_Fatface({ subsets: ["latin"], weight: "400", preload: false });

export const captionFonts = {
  Montserrat: montserrat,
  "Luckiest Guy": luckiestGuy,
  Poppins: poppins,
  Inter: inter,
  Lato: lato,
  Anton: anton,
  "Archivo Black": archivoBlack,
  "Abril Fatface": abrilFatface,
};
