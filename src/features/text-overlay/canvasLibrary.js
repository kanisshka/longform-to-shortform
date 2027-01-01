import { createRequire } from "node:module";

/*
  The drawing library (@napi-rs/canvas), loaded when first used, never when a file is imported: the server must be able to start
  and show pages on a host that cannot run it (Cloudflare Workers). Everything that draws asks for it here.
*/
const require = createRequire(import.meta.url);
let library = null;

export const canvasLibrary = () => (library ??= require("@napi-rs/canvas"));
