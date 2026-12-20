import assert from "node:assert/strict";
import test from "node:test";
import { deleteJob } from "./jobStorage.js";

test("deleteJob refuses an id that is not one of ours, so nothing outside storage/jobs can be deleted", async () => {
  await assert.rejects(() => deleteJob("../.."), /Invalid job id/);
  await assert.rejects(() => deleteJob(""), /Invalid job id/);
});
