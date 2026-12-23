const test = require("node:test");
const assert = require("node:assert/strict");

process.env.DATABASE_URL = process.env.DATABASE_URL || "postgres://test:test@127.0.0.1:5432/test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret-for-http-smoke-test";

const { app } = require("./server");

test("server serves the frontend with security headers and protects reader endpoints", async () => {
  assert.equal(app.get("trust proxy"), 1);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  const address = server.address();
  const origin = `http://127.0.0.1:${address.port}`;

  try {
    const home = await fetch(origin);
    assert.equal(home.status, 200);
    assert.match(home.headers.get("content-type"), /text\/html/);
    assert.equal(home.headers.get("x-content-type-options"), "nosniff");
    assert.match(await home.text(), /MakNovels/i);

    const privateData = await fetch(`${origin}/api/reader/library`);
    assert.equal(privateData.status, 401);
    assert.deepEqual(await privateData.json(), { error: "Authentication required" });

    const forwardedPrivateData = await fetch(`${origin}/api/reader/library`, {
      headers: { "X-Forwarded-For": "198.51.100.23" }
    });
    assert.equal(forwardedPrivateData.status, 401);

    const privateContractDocument = await fetch(`${origin}/api/contracts/documents/1`);
    assert.equal(privateContractDocument.status, 401);
    assert.deepEqual(await privateContractDocument.json(), { error: "Authentication required" });

    const blockedOrigin = await fetch(`${origin}/api/reader/library`, {
      headers: { Origin: "https://not-allowed.example" }
    });
    assert.equal(blockedOrigin.status, 403);
    assert.deepEqual(await blockedOrigin.json(), { error: "Origin is not allowed by CORS" });
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});
