// Automatic tests for the plan rules. Run them with:  node --test
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { DEFAULT_PLANS, isPlanRefusal, leftLine, minutesWords, offersFor, planFromRow, usedUp, whatIsLeft, whyNot } from "./planRules.js";

const plan = (id) => DEFAULT_PLANS.find((one) => one.id === id);
const NOW = new Date("2026-12-15T00:00:00.000Z");
const row = (minutes, { state = "used", plan: id = "starter", at = "2026-12-02T00:00:00.000Z" } = {}) => ({ minutes, state, plan: id, created_at: at });
const account = (id, rows = []) => ({ plan: plan(id), ...whatIsLeft(plan(id), rows, NOW) });

test("the spare copy of the plans is the same as the first rows of the table", async () => {
  const sql = await readFile(new URL("../../../supabase/migrations/20261230000000_plans.sql", import.meta.url), "utf8");
  const rows = sql
    .slice(sql.indexOf("insert into public.plans"), sql.indexOf("-- The accounts that exist today"))
    .split("\n")
    .filter((line) => line.trim().startsWith("('"))
    .map((line) => line.match(/'[^']*'|null|true|false|-?\d+/g).map((value) => (value.startsWith("'") ? value.slice(1, -1) : JSON.parse(value))));
  const names = "id name price_usd minutes_per_month videos_ever max_video_minutes shorts_per_video shorts_text keep_hours watermark on_sale listed position".split(" ");
  const table = rows.map((values) => planFromRow(Object.fromEntries(names.map((name, index) => [name, values[index]]))));
  assert.deepEqual(table.filter((one) => one.listed), DEFAULT_PLANS);
});

test("the trial is one video for life, whenever it was, and a failed one does not count", () => {
  assert.deepEqual(whatIsLeft(plan("free"), [], NOW), { videosLeft: 1, minutesLeft: null });
  assert.equal(whatIsLeft(plan("free"), [row(5, { plan: "free", at: "2025-01-01T00:00:00.000Z" })], NOW).videosLeft, 0);
  assert.equal(whatIsLeft(plan("free"), [row(5, { plan: "free", state: "held" })], NOW).videosLeft, 0);
  assert.equal(whatIsLeft(plan("free"), [row(5, { plan: "free", state: "released" })], NOW).videosLeft, 1);
});

test("paid minutes are counted per month, without the trial's", () => {
  const rows = [row("30.50"), row(10, { state: "held" }), row(20, { state: "released" }), row(15, { at: "2026-11-30T23:00:00.000Z" }), row(18, { plan: "free" })];
  assert.deepEqual(whatIsLeft(plan("starter"), rows, NOW), { videosLeft: null, minutesLeft: 39.5 });
  assert.equal(whatIsLeft(plan("starter"), [row(100)], NOW).minutesLeft, 0, "never below nothing");
});

test("why a video is refused, in plain words", () => {
  assert.equal(whyNot(null, 999999), null, "plans not set up: nothing is limited");
  assert.equal(whyNot(account("free")), null);
  assert.equal(whyNot(account("free"), 20 * 60), null);
  assert.equal(whyNot(account("free"), 34 * 60), "On the free trial, videos can be up to 20 minutes. This one is 34 minutes.");
  assert.equal(whyNot(account("free", [row(5, { plan: "free" })])), "You've used your free trial. Upgrade to keep making shorts.");
  assert.equal(whyNot(account("starter"), 45 * 60), "On the Starter plan, videos can be up to 30 minutes. This one is 45 minutes.");
  assert.equal(whyNot(account("starter", [row(68)]), 25 * 60), "You have 12 minutes left this month, and this video is 25 minutes.");
  assert.equal(whyNot(account("starter", [row(79.5)])), "You've used all your minutes for this month.");
  assert.equal(whyNot(account("studio"), 120 * 60), null);
  assert.equal(whyNot(account("starter"), NaN), null, "a length nobody knows yet is not refused");
});

test("the sidebar's line and the way minutes are said", () => {
  assert.equal(leftLine(account("free")), "Free trial · 1 free video"); // nothing used, so nothing is "left"
  assert.equal(leftLine(account("free", [row(3, { plan: "free" })])), "Free trial · used up");
  assert.equal(leftLine(account("starter")), "Starter · 80 min this month");
  assert.equal(leftLine(account("starter", [row(35.4)])), "Starter · 44 of 80 min left");
  assert.equal(leftLine({ plan: { name: "Team" }, videosLeft: null, minutesLeft: null }), "Team · no limits");
  assert.deepEqual([minutesWords(1), minutesWords(60), minutesWords(90), minutesWords(120)], ["1 minute", "60 minutes", "90 minutes", "2 hours"]);
});

test("plans to move up to are the dearer ones on the pricing page", () => {
  const [free, starter, , studio] = DEFAULT_PLANS;
  assert.deepEqual(offersFor(DEFAULT_PLANS, free).map(({ id }) => id), ["starter", "creator", "studio"]);
  assert.deepEqual(offersFor(DEFAULT_PLANS, starter).map(({ id }) => id), ["creator", "studio"]);
  assert.deepEqual(offersFor(DEFAULT_PLANS, studio), []);
});

test("used up means no video left or no minute left, and no limit is never used up", () => {
  assert.equal(usedUp({ videosLeft: 0, minutesLeft: null }), true);
  assert.equal(usedUp({ videosLeft: null, minutesLeft: 0.5 }), true);
  assert.equal(usedUp({ videosLeft: 1, minutesLeft: null }), false);
  assert.equal(usedUp({ videosLeft: null, minutesLeft: null }), false);
});

test("every refusal by a plan is one the upgrade pop-up opens for", () => {
  const [free, starter] = DEFAULT_PLANS;
  const refusals = [
    whyNot({ plan: free, videosLeft: 0, minutesLeft: null }),
    whyNot({ plan: starter, videosLeft: null, minutesLeft: 0 }),
    whyNot({ plan: free, videosLeft: 1, minutesLeft: null }, 25 * 60),
    whyNot({ plan: starter, videosLeft: null, minutesLeft: 80 }, 40 * 60),
    whyNot({ plan: starter, videosLeft: null, minutesLeft: 5 }, 10 * 60),
  ];
  for (const refusal of refusals) assert.equal(isPlanRefusal(refusal), true, refusal);
  assert.equal(isPlanRefusal("We couldn't download your video. Please try again."), false);
  assert.equal(isPlanRefusal(undefined), false);
});
