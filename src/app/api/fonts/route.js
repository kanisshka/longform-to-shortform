import { readdir } from "node:fs/promises";
import { FONTS_FOLDER } from "@/features/captions/fontsFolder";
import { fontFamilyOf, isFontFile } from "@/features/text-overlay/fontNames";

/*
  GET /api/fonts
  The free fonts that ship with the project: [{ family, file }]. The browser preview loads them (from /api/fonts/<file>) so its text
  is drawn with the same fonts as the final video.
*/
export async function GET() {
  const files = (await readdir(FONTS_FOLDER)).filter(isFontFile).sort();
  return Response.json(files.map((file) => ({ family: fontFamilyOf(file), file })));
}
