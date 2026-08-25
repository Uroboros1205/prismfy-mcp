import assert from "node:assert/strict";
import test from "node:test";

import { PrismfyClient } from "../src/client.js";

test("search sends the documented Prismfy request shape", async () => {
  let received: Request | undefined;
  const fetchImpl: typeof fetch = async (input, init) => {
    received = new Request(input, init);
    return new Response(JSON.stringify({ results: [], cached: false, query: "agent systems", meta: {} }), { status: 200 });
  };
  const client = new PrismfyClient("test-key", "https://api.example.test", fetchImpl);

  await client.search({ query: "agent systems", engines: ["github"], timeRange: "week", page: 2 });

  assert.equal(received?.url, "https://api.example.test/v1/search");
  assert.equal(received?.headers.get("authorization"), "Bearer test-key");
  assert.deepEqual(await received?.json(), {
    query: "agent systems", engines: ["github"], language: "en", timeRange: "week", page: 2,
  });
});
test("a missing API key is rejected before a request is made", async () => {
  const client = new PrismfyClient(undefined, "https://api.example.test", async () => {
    throw new Error("fetch must not run");
  });
  await assert.rejects(client.quota(), /PRISMFY_API_KEY/);
});
