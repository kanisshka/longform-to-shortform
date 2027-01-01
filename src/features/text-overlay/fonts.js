import { readdirSync } from "node:fs";
import path from "node:path";
import { FONTS_FOLDER } from "../captions/fontsFolder.js";
import { canvasLibrary } from "./canvasLibrary.js";
import { fontFamilyOf, isFontFile } from "./fontNames.js";

/*
  The free fonts that ship with the project (the "fonts" folder, licences in fonts/licenses) are registered once, under the
  family names the caption styles use ("Montserrat", "Luckiest Guy", ...). The text is drawn with these files only, so it looks
  the same on Windows, Mac and Linux and nothing has to be installed.
*/
let registered = false;

export function registerBundledFonts() {
  if (registered) return;
  for (const fileName of readdirSync(FONTS_FOLDER)) {
    if (!isFontFile(fileName)) continue;
    canvasLibrary().GlobalFonts.registerFromPath(path.join(FONTS_FOLDER, fileName), fontFamilyOf(fileName));
  }
  registered = true;
}
