// Automatic tests for picking items evenly. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { spreadEvenly } from "./spreadEvenly.js";

const NUMBERS = Array.from({ length: 12 }, (_, index) => index); // 0, 1, ... 11

test("keeps every item when there are no more than asked for", () => {
  assert.deepEqual(spreadEvenly([1, 2, 3], 3), [1, 2, 3]);
  assert.deepEqual(spreadEvenly([1, 2, 3], 10), [1, 2, 3]);
});

test("picks items evenly along the list", () => {
  assert.deepEqual(spreadEvenly(NUMBERS, 4), [1, 4, 7, 10]);
  assert.deepEqual(spreadEvenly(NUMBERS, 2), [3, 9]);
});

test("never picks the same item twice, and keeps the order", () => {
  for (let count = 1; count < NUMBERS.length; count++) {
    const picked = spreadEvenly(NUMBERS, count);
    assert.equal(picked.length, count);
    assert.equal(new Set(picked).size, count);
    assert.deepEqual(picked, [...picked].sort((a, b) => a - b));
  }
});

test("asking for none gives none", () => {
  assert.deepEqual(spreadEvenly(NUMBERS, 0), []);
});
