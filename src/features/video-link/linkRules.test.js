// Automatic tests for the link rules. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkVideoLink } from "./linkRules.js";

const GOOD = "https://www.youtube.com/watch?v=Dg3yC82J7To";

test("accepts the usual kinds of YouTube video links and keeps only the video id", () => {
  for (const link of [
    GOOD,
    "https://youtu.be/Dg3yC82J7To?si=L-wgVHm6_T4uCkAW", // the kind the share button gives
    "  https://youtube.com/watch?v=Dg3yC82J7To&list=PL123&t=40s ",
    "https://m.youtube.com/watch?v=Dg3yC82J7To",
    "https://www.youtube.com/shorts/Dg3yC82J7To",
    "https://www.youtube.com/live/Dg3yC82J7To?feature=share",
    "http://youtu.be/Dg3yC82J7To",
  ]) {
    assert.deepEqual(checkVideoLink(link), { url: GOOD }, link);
  }
});

test("says what is wrong with an empty, broken or non-web link", () => {
  assert.match(checkVideoLink("").error, /Paste a video link/);
  assert.match(checkVideoLink(undefined).error, /Paste a video link/);
  assert.match(checkVideoLink("not a link").error, /does not look like a link/);
  assert.match(checkVideoLink("file:///C:/secret.mp4").error, /web link/);
  assert.match(checkVideoLink("javascript:alert(1)").error, /web link/);
});

test("accepts the other video sites and keeps the whole address", () => {
  for (const link of [
    "https://www.twitch.tv/videos/1234567890",
    "https://kick.com/somebody/videos/abc-123",
    "https://drive.google.com/file/d/0ByeS4oOUV-49Zzh4R1J6R09zazQ/view?usp=sharing",
    "https://www.dropbox.com/scl/fi/abc/talk.mp4?rlkey=xyz&dl=0",
    "https://www.loom.com/share/43d05f362f734614a2e81b4694a3a523",
    "https://rumble.com/v1abcd-a-talk.html",
    "https://company.wistia.com/medias/abc123",
    "https://share.vidyard.com/watch/abc",
    "https://streamable.com/dnd1",
    "https://dai.ly/x7tgad0",
  ]) {
    assert.deepEqual(checkVideoLink(link), { url: link }, link);
  }
});

test("Vidyard and Wistia links work without the part before the name too", () => {
  assert.deepEqual(checkVideoLink("https://vidyard.com/watch/abc"), { url: "https://share.vidyard.com/watch/abc" });
  assert.deepEqual(checkVideoLink("https://wistia.com/medias/abc123"), { url: "https://wistia.com/medias/abc123" });
});

test("refuses other websites, including look-alikes and addresses inside a network", () => {
  for (const link of [
    "https://example.com/video.mp4",
    "http://localhost:3000/video.mp4",
    "http://169.254.169.254/latest/meta-data",
    "https://youtube.com.evil.example/watch?v=Dg3yC82J7To",
    "https://evil.example/youtube.com/watch?v=Dg3yC82J7To",
    "https://user@evil.example/watch?v=Dg3yC82J7To",
    "https://notwistia.com/medias/abc",
    "https://twitch.tv.evil.example/videos/1",
  ]) {
    assert.match(checkVideoLink(link).error ?? "", /Paste a link from YouTube, Twitch/, link);
  }
  assert.match(checkVideoLink("https://streamable.com:8080/1").error, /web link/);
  assert.match(checkVideoLink("https://www.dropbox.com/").error, /one video/);
});

test("refuses YouTube pages that are not one video", () => {
  for (const link of [
    "https://www.youtube.com/",
    "https://www.youtube.com/@somechannel",
    "https://www.youtube.com/playlist?list=PL123456789",
    "https://www.youtube.com/watch",
    "https://www.youtube.com/watch?v=--help",
    "https://youtu.be/",
  ]) {
    assert.match(checkVideoLink(link).error ?? "", /one YouTube video/, link);
  }
});
