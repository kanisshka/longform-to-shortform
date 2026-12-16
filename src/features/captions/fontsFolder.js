import path from "node:path";

/*
  The free fonts we ship (the "fonts" folder in the project, licences in fonts/licenses). The captions and the hook are drawn
  with them (see features/text-overlay), so the text looks the same on Windows, Mac and Linux and nothing has to be installed.
*/
export const FONTS_FOLDER = path.join(process.cwd(), "fonts");
