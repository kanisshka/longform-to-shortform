import { canvasLibrary } from "./canvasLibrary.js";
import { registerBundledFonts } from "./fonts.js";
import { paintTextBlock } from "./paintTextBlock.js";

/*
  The server's side of the drawing: a see-through picture (PNG) of the video's size with the text painted on it
  (see paintTextBlock.js for how). FFmpeg then lays the picture over the video (overlayImages.js), so no FFmpeg subtitle or font
  feature is needed. The fonts are the free ones in the project's "fonts" folder.
*/
export function drawTextBlock({ width, height, ...block }) {
  registerBundledFonts();
  const canvas = canvasLibrary().createCanvas(width, height);
  paintTextBlock(canvas.getContext("2d"), block);
  return canvas.encode("png");
}
