import path from "node:path";

/*
  The free fonts we ship (the "fonts" folder in the project, licences in fonts/licenses). FFmpeg draws the captions and the
  hook with them, so the text looks the same on Windows, Mac and Linux and nothing has to be installed.
*/
export const FONTS_FOLDER = path.join(process.cwd(), "fonts");

// The fonts folder as FFmpeg's "ass" filter wants it, given relative to the folder FFmpeg runs in. That keeps the drive letter
// and its colon (which FFmpeg's filter text would need escaped) out of the command.
export function getFontsDirOption(jobFolder) {
  return `fontsdir=${path.relative(jobFolder, FONTS_FOLDER).replace(/\\/g, "/")}`;
}
