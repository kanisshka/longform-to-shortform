/*
  Which font family a font file in the project's "fonts" folder is, from its file name:
  "LuckiestGuy-Regular.ttf" -> "Luckiest Guy", "Montserrat-Bold.ttf" -> "Montserrat". These are the names the caption styles use.
  No imports, so the server (fonts.js) and the browser (the preview) use the same rule.
*/
export function fontFamilyOf(fileName) {
  return fileName.split("-")[0].replace(/([a-z])([A-Z])/g, "$1 $2");
}

export const isFontFile = (fileName) => /^[\w-]+\.(ttf|otf)$/i.test(fileName);
