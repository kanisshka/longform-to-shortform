import { readdirSync } from "node:fs";
import path from "node:path";
import { GlobalFonts } from "@napi-rs/canvas";
import { FONTS_FOLDER } from "../captions/fontsFolder.js";

/*
  The free fonts that ship with the project (the "fonts" folder, licences in fonts/licenses) are registered once, under the
  family names the caption styles use ("Montserrat", "Luckiest Guy", ...). The text is drawn with these files only, so it looks
  the same on Windows, Mac and Linux and nothing has to be installed.
*/
let registered = false;

export function registerBundledFonts() {
  if (registered) return;
  for (const fileName of readdirSync(FONTS_FOLDER)) {
    if (!/\.(ttf|otf)$/i.test(fileName)) continue;
    // "LuckiestGuy-Regular.ttf" -> "Luckiest Guy", "Montserrat-Bold.ttf" -> "Montserrat"
    const family = path.basename(fileName).split("-")[0].replace(/([a-z])([A-Z])/g, "$1 $2");
    GlobalFonts.registerFromPath(path.join(FONTS_FOLDER, fileName), family);
  }
  registered = true;
}
