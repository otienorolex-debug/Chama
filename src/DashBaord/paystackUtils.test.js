import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeKenyanPhone } from "./paystackUtils.js";

describe("normalizeKenyanPhone", () => {
  it("normalizes Kenyan mobile numbers to international format", () => {
    assert.equal(normalizeKenyanPhone("0712 345 678"), "254712345678");
    assert.equal(normalizeKenyanPhone("+254 112 345 678"), "254112345678");
    assert.equal(normalizeKenyanPhone("712345678"), "254712345678");
  });

  it("rejects invalid or incomplete phone numbers", () => {
    assert.equal(normalizeKenyanPhone(""), null);
    assert.equal(normalizeKenyanPhone("071234"), null);
    assert.equal(normalizeKenyanPhone("254312345678"), null);
  });
});
