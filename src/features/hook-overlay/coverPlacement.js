/*
  Where the hook goes on the cover page so it never covers a face, and how big it can be there.
  Pure maths, no files and nothing server-only, so the browser preview lays the cover out with the very same code.
  A face is { left, right, top, bottom }, each a share (0..1) of the picture, around the part from forehead to chin.
*/
import { hookBlock } from "../text-overlay/textBlocks.js";

// The text stays between these heights: above, a page's score badge and download button (and the apps' own top bar) would sit
// on it, and below are the apps' captions and buttons.
const EDGE_TOP = 0.11;
const EDGE_BOTTOM = 0.84;
const MIDDLE = 0.5;
const MARGIN = 0.015; // kept free between the text and a face
const MAX_BLOCK = 0.34; // the tallest the hook gets
const SMALLEST_FACE = 0.06; // a smaller "face" (a photo on a slide, someone far behind) is not worth moving the text for
const SMALLEST_BAND = 0.06;
const SMALLEST_TEXT = 0.03; // smaller letters than this (share of the height) cannot be read on a phone
// The wanted place is taken when its letters are at least this share of the biggest possible. Someone who asks for the top or the
// bottom by name gets it with smaller letters too.
const GOOD_ENOUGH = { top: 0.55, middle: 0.8, bottom: 0.55 };

export const tallest = (faces) => faces.reduce((best, face) => (!best || face.bottom - face.top > best.bottom - best.top ? face : best), null);

// The stretches of the picture's height that no face is in: [{ top, bottom }], from the top down.
export function freeBands(faces = []) {
  let bands = [{ top: EDGE_TOP, bottom: EDGE_BOTTOM }];
  for (const face of faces.filter((each) => each.bottom - each.top >= SMALLEST_FACE)) {
    bands = bands
      .flatMap((band) => [
        { top: band.top, bottom: Math.min(band.bottom, face.top - MARGIN) },
        { top: Math.max(band.top, face.bottom + MARGIN), bottom: band.bottom },
      ])
      .filter((band) => band.bottom - band.top >= SMALLEST_BAND);
  }
  return bands;
}

/*
  The hook block for a cover page, ready to paint: as big as fits in a part of the picture with no face, as close to the wanted
  `position` ("top", "middle" or "bottom") as possible. `ctx`, `text`, `hookLine`, `width` and `height` are as for hookBlock.
*/
export function placeHook({ ctx, text, hookLine, width, height, position = "middle", faces = [] }) {
  const fit = (band) => ({ band, block: hookBlock({ ctx, text, hookLine, width, height, maxHeight: Math.min(MAX_BLOCK, band.bottom - band.top) * height }) });
  let options = freeBands(faces)
    .map(fit)
    .filter(({ block }) => block.fontSize >= SMALLEST_TEXT * height);
  // A face fills the whole picture: the text goes low, where it covers as little as it can (the chin and the chest).
  if (options.length === 0) options = [fit({ top: 0.64, bottom: 0.92 })];

  const biggest = Math.max(...options.map(({ block }) => block.fontSize));
  const placed = options
    .filter(({ block }) => block.fontSize >= biggest * GOOD_ENOUGH[position])
    .map(({ band, block }) => {
      const half = block.blockHeight / height / 2;
      const wanted = position === "top" ? EDGE_TOP + half : position === "bottom" ? EDGE_BOTTOM - half : MIDDLE;
      const centre = Math.min(Math.max(wanted, band.top + half), band.bottom - half);
      return { block, centre, away: Math.abs(centre - wanted) };
    })
    .sort((a, b) => a.away - b.away || b.block.fontSize - a.block.fontSize)[0];
  return { ...placed.block, y: placed.centre * height };
}
