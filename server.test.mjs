import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createAppServer } from "./server.mjs";

const server = createAppServer();
let baseUrl;

before(async () => {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test("valid model output returns a ready result", async () => {
  const response = await fetch(`${baseUrl}/api/triage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: "Вопрос о доставке" }),
  });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    status: "ready",
    topic: "delivery",
    draft: "Спасибо за обращение. Уточним детали заявки.",
  });
});

test("model failures return manual review without a draft", async () => {
  for (const text of ["[timeout]", "[error]", "[bad-json]", "[bad-topic]", "[empty-draft]"]) {
    const response = await fetch(`${baseUrl}/api/triage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });

    assert.equal(response.status, 200, text);
    assert.deepEqual(await response.json(), {
      status: "manual_review",
      topic: null,
      draft: null,
    });
  }
});

test("invalid JSON and empty or non-string text return invalid_input", async () => {
  for (const body of ["{", "{}", "null", '{"text":"  "}', '{"text":42}']) {
    const response = await fetch(`${baseUrl}/api/triage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });

    assert.equal(response.status, 400, body);
    assert.deepEqual(await response.json(), { status: "invalid_input" });
  }
});
