import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getContributionTotals } from "./dashboardMetrics.js";

describe("getContributionTotals", () => {
  it("adds partial confirmed payments per member", () => {
    assert.deepEqual(
      getContributionTotals([
        { memberId: "a@example.com", amount: 20, status: "confirmed" },
        { memberId: "a@example.com", amount: 30, status: "confirmed" },
        { memberId: "b@example.com", amount: 10, status: "confirmed" },
      ]),
      { "a@example.com": 50, "b@example.com": 10 },
    );
  });

  it("ignores unconfirmed, invalid, and unidentified payments", () => {
    assert.deepEqual(
      getContributionTotals([
        { memberId: "a@example.com", amount: 15, status: "unmatched" },
        { memberId: "a@example.com", amount: "invalid", status: "confirmed" },
        { memberId: "", amount: 20, status: "confirmed" },
        { memberId: "a@example.com", amount: -5, status: "confirmed" },
      ]),
      {},
    );
  });

  it("returns an empty result when there are no payments", () => {
    assert.deepEqual(getContributionTotals([]), {});
  });
});
