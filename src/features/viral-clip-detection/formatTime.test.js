// Automatic tests for showing times. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { formatTime } from "./formatTime.js";

test("shows minutes and seconds", () => {
  assert.equal(formatTime(0), "0:00");
  assert.equal(formatTime(9), "0:09");
  assert.equal(formatTime(65.43), "1:05");
  assert.equal(formatTime(306), "5:06");
});

test("can show a decimal place", () => {
  assert.equal(formatTime(65.43, 1), "1:05.4");
  assert.equal(formatTime(0, 1), "0:00.0");
  assert.equal(formatTime(9.96, 1), "0:10.0");
});

test("rounding carries over instead of showing 60 seconds", () => {
  assert.equal(formatTime(59.96), "1:00");
  assert.equal(formatTime(59.96, 1), "1:00.0");
});

test("a video longer than an hour shows hours", () => {
  assert.equal(formatTime(3725), "1:02:05");
  assert.equal(formatTime(3600), "1:00:00");
  assert.equal(formatTime(3599.6), "1:00:00");
  assert.equal(formatTime(3725, 1), "1:02:05.0");
});
