import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

// Cloudflare cannot run these two. An import at the top of a file loads them as soon as the server starts, and then no page opens.
// The build still says "Success", so this is the only warning.
const AT_THE_TOP = /^import\s[^;]*?["'](onnxruntime-node|@napi-rs\/canvas)["']/m;

test("the libraries for making videos are loaded only when used", () => {
  const src = path.join(process.cwd(), "src");
  const files = readdirSync(src, { recursive: true }).filter((name) => /\.jsx?$/.test(name) && !/\.test\.jsx?$/.test(name));
  assert.deepEqual(
    files.filter((name) => AT_THE_TOP.test(readFileSync(path.join(src, name), "utf8"))),
    [],
  );
});
