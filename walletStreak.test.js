const test = require("node:test");
const assert = require("node:assert/strict");
const { _test } = require("./walletController");

test("daily streak resets to Day 1 after a missed Ghana check-in day", () => {
  assert.equal(_test.nextDailyStreak("2026-06-01", "2026-06-03", "2026-06-02", 6), 1);
  assert.equal(_test.visibleDailyStreak("2026-06-01", "2026-06-03", "2026-06-02", 6), 0);
  assert.equal(_test.rewardForStreak(1), 2);
});

test("a check-in on the next logical day continues the existing streak", () => {
  assert.equal(_test.nextDailyStreak("2026-06-02", "2026-06-03", "2026-06-02", 4), 5);
  assert.equal(_test.visibleDailyStreak("2026-06-02", "2026-06-03", "2026-06-02", 4), 4);
  assert.equal(_test.rewardForStreak(5), 5);
});

test("a second check-in in one logical day cannot advance the streak", () => {
  assert.equal(_test.nextDailyStreak("2026-06-03", "2026-06-03", "2026-06-02", 4), 4);
  assert.equal(_test.rewardForStreak(7), 15);
});
