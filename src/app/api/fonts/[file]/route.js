import { readFile } from "node:fs/promises";
import path from "node:path";
import { FONTS_FOLDER } from "@/features/captions/fontsFolder";
import { isFontFile } from "@/features/text-overlay/fontNames";

/*
  GET /api/fonts/<file>
  One font file from the project's "fonts" folder. Only plain file names of fonts are served (no folders, no other files).
*/
export async function GET(_request, { params }) {
  const { file } = await params;
  if (!isFontFile(file)) return new Response("Not found", { status: 404 });

  try {
    const bytes = await readFile(path.join(FONTS_FOLDER, file));
    return new Response(bytes, {
      headers: { "Content-Type": file.toLowerCase().endsWith(".otf") ? "font/otf" : "font/ttf", "Cache-Control": "public, max-age=86400" },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
