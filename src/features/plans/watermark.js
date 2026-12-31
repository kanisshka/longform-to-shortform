/*
  Our logo on a free trial's shorts, top left. To change the logo, replace assets/watermark.png: a PNG with a see-through
  background, any size (it is fitted into a 220 x 80 box on the 720 x 1280 short).
*/
import path from "node:path";

export const WATERMARK_FILE = path.join(process.cwd(), "assets", "watermark.png");

// `graph` is an FFmpeg filter graph that makes [out]. This lays the logo (input 1) over it and makes [marked].
export const withWatermark = (graph) =>
  `${graph};[1:v]scale=220:80:force_original_aspect_ratio=decrease,format=rgba,colorchannelmixer=aa=0.85[logo];[out][logo]overlay=24:40,format=yuv420p[marked]`;
