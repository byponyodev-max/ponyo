import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import test from "node:test";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const routePath = new URL("../src/app/api/chat/route.ts", import.meta.url);
const routeSource = readFileSync(routePath, "utf8");

function loadRoute({ env = {}, fetchImpl = async () => Response.json({ content: [{ type: "text", text: "Hello!" }] }) } = {}) {
  const compiled = ts.transpileModule(routeSource, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const exports = {};

  runInNewContext(compiled, {
    exports,
    process: { env },
    fetch: fetchImpl,
    console: { error() {} },
    Response,
    AbortSignal,
    TextDecoder,
    require: (specifier) => {
      assert.equal(specifier, "next/server");
      return { NextResponse: { json: (body, init) => Response.json(body, init) } };
    },
  });

  return exports;
}

function makeRequest(messages, ip = "198.51.100.10") {
  return new Request("http://localhost/api/chat", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-real-ip": ip,
    },
    body: JSON.stringify({ messages }),
  });
}

test("disabled chat endpoint never contacts a third-party provider", async () => {
  let providerCalled = false;
  const { POST } = loadRoute({
    env: { ANTHROPIC_API_KEY: "server-only-test-key" },
    fetchImpl: async () => {
      providerCalled = true;
      return Response.json({});
    },
  });

  const response = await POST(makeRequest([{ role: "user", content: "Hello" }]));
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: "Ponyo chat is currently unavailable." });
  assert.equal(providerCalled, false);
});

test("chat interface copy is available in all app translation catalogs", () => {
  const translations = readFileSync(new URL("../src/locales/app-translations.ts", import.meta.url), "utf8");
  const keys = [
    "ponyo.chat.open",
    "ponyo.chat.footer",
    "ponyo.chat.title",
    "ponyo.chat.welcome",
    "ponyo.chat.input_label",
    "ponyo.chat.placeholder",
    "ponyo.chat.send",
    "ponyo.chat.close",
    "ponyo.chat.thinking",
    "ponyo.chat.error",
    "ponyo.chat.disclaimer",
  ];

  for (const key of keys) {
    const matches = translations.match(new RegExp(`"${key.replaceAll(".", "\\.")}"\\s*:`, "g")) ?? [];
    assert.equal(matches.length, 6, `${key} should exist in every app translation catalog`);
  }
});

test("chat is hidden from the storefront until Ponyo's own assistant is ready", () => {
  const footer = readFileSync(new URL("../src/components/layout/site-footer.tsx", import.meta.url), "utf8");
  const frame = readFileSync(new URL("../src/components/layout/site-frame.tsx", import.meta.url), "utf8");
  const header = readFileSync(new URL("../src/components/layout/site-header.tsx", import.meta.url), "utf8");
  const chatApi = readFileSync(new URL("../src/app/api/chat/route.ts", import.meta.url), "utf8");

  assert.doesNotMatch(frame, /PonyoChatWidget/);
  assert.doesNotMatch(footer, /ponyo\.chat|ponyo:chat-open|footer-assistant-trigger/);
  assert.match(header, /className="store-logo-mark"/);
  assert.match(header, /src="\/ponyo-jellyfish\.png"/);
  assert.match(header, /<span className="store-logo-mark" aria-hidden="true">/);
  assert.doesNotMatch(header, /ponyo\.chat|ponyo:chat-open/);
  assert.match(chatApi, /status:\s*404/);
  assert.doesNotMatch(chatApi, /api\.anthropic\.com|ANTHROPIC_API_KEY/);
});
