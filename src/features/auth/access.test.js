import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { decide, videoIdsIn } from "./access.js";

test("the public pages are open to anyone", () => {
  for (const path of ["/", "/about", "/terms", "/privacy", "/auth/callback"]) assert.equal(decide(path, false), null, path);
});

test("a visitor who is not signed in is sent to the login page", () => {
  for (const path of ["/dashboard", "/videos", "/favorites", "/create", "/settings", "/clip-detection/abc", "/login/new-password", "/added-later"]) {
    assert.deepEqual(decide(path, false), { redirect: "/login" }, path);
  }
  assert.equal(decide("/login", false), null);
});

test("requests are refused, not redirected", () => {
  assert.deepEqual(decide("/api/dashboard", false), { status: 401 });
  assert.deepEqual(decide("/api/clip-detection/jobs/abc/clips/1/final/video", false), { status: 401 });
});

test("signed in: everything opens, and the login page leads to the dashboard", () => {
  for (const path of ["/dashboard", "/api/dashboard", "/login/new-password"]) assert.equal(decide(path, true), null, path);
  assert.deepEqual(decide("/login", true), { redirect: "/dashboard" });
});

const ID = "0955dae6-7265-458c-ac6a-8385057f6afd";
const idsIn = (address) => videoIdsIn(new URL(address, "http://x").pathname, new URL(address, "http://x").searchParams);

test("the videos an address is about are found, whatever is written there", () => {
  assert.deepEqual(idsIn(`/clip-detection/${ID}`), [ID]);
  assert.deepEqual(idsIn(`/create?job=${ID}&label=x&job=other`), [ID, "other"]);
  assert.deepEqual(idsIn(`/api/clip-detection/jobs/${ID.toUpperCase()}/video`), [ID.toUpperCase()]);
  assert.deepEqual(idsIn(`/api/clip-detection/jobs/%30955dae6`), ["%30955dae6"]); // not one of anyone's, so refused
  for (const address of ["/dashboard", "/create", "/create?job=", "/api/dashboard", "/api/clip-detection/jobs/from-link", "/api/fonts/a.ttf"]) {
    assert.deepEqual(idsIn(address), [], address);
  }
});

// A page or request added later under another address would otherwise open any video to anyone who knows its id.
test("every page and request with a video's id in its address is one the check knows", () => {
  const app = fileURLToPath(new URL("../../app", import.meta.url));
  const files = readdirSync(app, { recursive: true }).map((file) => file.split("\\").join("/"));
  const withId = files.filter((file) => file.includes("[jobId]") && /\/(page|route)\.jsx?$/.test(file));
  assert.ok(withId.length >= 15, `only ${withId.length} found`);
  for (const file of withId) {
    const address = `/${file}`.replace(/\/\([^)]*\)/g, "").replace(/\/(page|route)\.jsx?$/, "").replace("[jobId]", ID).replace(/\[\w+\]/g, "1");
    assert.deepEqual(idsIn(address), [ID], file);
  }
});
