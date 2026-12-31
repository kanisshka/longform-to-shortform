import assert from "node:assert/strict";
import { test } from "node:test";
import { makeOwnershipCheck } from "./ownership.js";

const list = (...ids) => {
  const load = async () => (load.times++, new Set(ids));
  load.times = 0;
  return load;
};

test("one look at the list serves every file of a person's videos, asked together", async () => {
  const owns = makeOwnershipCheck();
  const load = list("a", "b");
  assert.deepEqual(await Promise.all([owns("me", "a", load), owns("me", "b", load), owns("me", "a", load)]), [true, true, true]);
  assert.equal(load.times, 1);
});

test("someone else's video is refused, and one person's list is never used for another", async () => {
  const owns = makeOwnershipCheck();
  assert.equal(await owns("me", "a", list("a")), true);
  assert.equal(await owns("you", "a", list("z")), false);
  assert.equal(await owns("me", "z", list("a")), false);
});

test("a video added after the list was read is found, and the list is re-read when it grows old", async () => {
  let time = 0;
  const owns = makeOwnershipCheck({ now: () => time });
  assert.equal(await owns("me", "a", list("a")), true);
  assert.equal(await owns("me", "new", list("a", "new")), true);
  time += 10 * 60_000;
  assert.equal(await owns("me", "a", list()), false);
});

test("a list that could not be read is not remembered", async () => {
  const owns = makeOwnershipCheck();
  await assert.rejects(owns("me", "a", async () => Promise.reject(new Error("offline"))));
  assert.equal(await owns("me", "a", list("a")), true);
});
