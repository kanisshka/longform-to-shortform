import assert from "node:assert/strict";
import { test } from "node:test";
import { plainError, problemFrom, problemText } from "./authMessages.js";

test("a known error gets its own sentence, anything else a general one", () => {
  assert.match(plainError({ code: "invalid_credentials" }), /Wrong email or password/);
  assert.match(plainError({ code: "something_new", message: "internal detail" }), /^That didn’t work/);
  assert.match(plainError(undefined), /^That didn’t work/);
});

test("what came back to the callback picks the reason shown", () => {
  assert.equal(problemFrom(new URLSearchParams("error=access_denied")), "cancelled");
  assert.equal(problemFrom(new URLSearchParams("error=access_denied&error_code=otp_expired")), "expired");
  assert.equal(problemFrom(new URLSearchParams("code=used")), "link");
});

test("only the listed reasons are shown, whatever the address says", () => {
  assert.match(problemText("expired"), /expired/);
  for (const name of ["constructor", "__proto__", "nope", "", undefined, ["expired", "x"]]) assert.equal(problemText(name), "");
});
