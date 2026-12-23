const test = require("node:test");
const assert = require("node:assert/strict");
const requireAuthor = require("./requireAuthor");

for (const role of ["reader", "author"]) {
  test(`regular ${role} accounts can use the Author Center`, () => {
    let passed = false;
    requireAuthor({ user: { role } }, {}, (error) => {
      assert.equal(error, undefined);
      passed = true;
    });
    assert.equal(passed, true);
  });
}

for (const role of ["admin", "superadmin"]) {
  test(`${role} accounts cannot use the Author Center`, () => {
    let receivedError;
    requireAuthor({ user: { role } }, {}, (error) => {
      receivedError = error;
    });
    assert.equal(receivedError.status, 403);
  });
}
