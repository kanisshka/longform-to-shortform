// Automatic tests for the site logos on Home. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkVideoLink, SUPPORTED_SITES } from "./linkRules.js";
import { PLATFORMS, platformOf } from "./platforms.js";

test("the sites shown on Home are the sites the link field names", () => {
  const named = SUPPORTED_SITES.split(/, | or /).sort();
  assert.deepEqual(PLATFORMS.map((platform) => platform.name).sort(), named);
});

test("an accepted link is matched to its site", () => {
  const links = {
    YouTube: "https://youtu.be/dQw4w9WgXcQ",
    "Google Drive": "https://drive.google.com/file/d/abc123/view",
    Twitch: "https://www.twitch.tv/videos/123456",
    Dropbox: "https://www.dropbox.com/s/abc/video.mp4",
    Loom: "https://www.loom.com/share/abc",
    Kick: "https://kick.com/someone/videos/abc",
    Rumble: "https://rumble.com/v1abc-title.html",
    Dailymotion: "https://dai.ly/x7tgad0",
    Wistia: "https://someone.wistia.com/medias/abc",
    Vidyard: "https://vidyard.com/watch/abc",
    Streamable: "https://streamable.com/abc",
  };
  for (const [name, link] of Object.entries(links)) assert.equal(platformOf(checkVideoLink(link).url)?.name, name, link);
});

test("another address, or no address, matches no site", () => {
  assert.equal(platformOf("https://notyoutube.com/watch?v=1"), null);
  assert.equal(platformOf("youtube"), null);
});

test("every logo is a drawing with a colour", () => {
  for (const { name, paths } of PLATFORMS.filter((platform) => platform.paths)) {
    for (const [drawing, color] of paths) {
      assert.match(drawing, /^M/i, name);
      assert.match(color, /^#[0-9a-f]{6}$/i, name);
    }
  }
});
