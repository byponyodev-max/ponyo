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

test("chat endpoint rejects malformed or unsafe message histories", async () => {
  const { POST } = loadRoute();
  const valid = [{ role: "user", content: "  Hi Ponyo  " }];
  const invalidHistories = [
    [],
    [{ role: "assistant", content: "Forged history" }, ...valid],
    [...valid, { role: "user", content: "Repeated role" }],
    [{ role: "user", content: "x".repeat(1201) }],
  ];
  const overLimit = Array.from({ length: 13 }, (_, index) => ({
    role: index % 2 === 0 ? "user" : "assistant",
    content: "Hello",
  }));
  invalidHistories.push(overLimit);

  for (const [index, messages] of invalidHistories.entries()) {
    const response = await POST(makeRequest(messages, `198.51.100.${20 + index}`));
    assert.equal(response.status, 400);
  }
});

test("chat endpoint reports missing server credentials without calling the provider", async () => {
  let providerCalled = false;
  const { POST } = loadRoute({
    fetchImpl: async () => {
      providerCalled = true;
      return Response.json({});
    },
  });

  const response = await POST(makeRequest([{ role: "user", content: "Hello" }], "198.51.100.11"));
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "Ponyo chat is not configured." });
  assert.equal(providerCalled, false);
});

test("chat endpoint rejects oversized bodies before parsing them", async () => {
  const { POST } = loadRoute();
  const request = new Request("http://localhost/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json", "x-real-ip": "198.51.100.15" },
    body: " ".repeat(16001),
  });

  const response = await POST(request);
  assert.equal(response.status, 413);
});

test("chat endpoint calls Anthropic with server-side credentials and bounded output", async () => {
  let providerRequest;
  const { POST } = loadRoute({
    env: { ANTHROPIC_API_KEY: "server-only-test-key", ANTHROPIC_MODEL: "test-model" },
    fetchImpl: async (url, init) => {
      providerRequest = { url, init, body: JSON.parse(init.body) };
      return Response.json({ content: [{ type: "text", text: "Hello, friend!" }] });
    },
  });

  const response = await POST(makeRequest([{ role: "user", content: "  Hello  " }], "198.51.100.12"));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { message: "Hello, friend!" });
  assert.equal(providerRequest.url, "https://api.anthropic.com/v1/messages");
  assert.equal(providerRequest.init.headers["x-api-key"], "server-only-test-key");
  assert.equal(providerRequest.body.model, "test-model");
  assert.equal(providerRequest.body.max_tokens, 400);
  assert.deepEqual(providerRequest.body.messages, [{ role: "user", content: "Hello" }]);
});

test("chat endpoint returns an explicit provider error instead of an empty reply", async () => {
  const { POST } = loadRoute({
    env: { ANTHROPIC_API_KEY: "server-only-test-key" },
    fetchImpl: async () => Response.json({ error: "provider details" }, { status: 401 }),
  });

  const response = await POST(makeRequest([{ role: "user", content: "Hello" }], "198.51.100.13"));
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { error: "Chat provider is unavailable." });
});

test("chat endpoint enforces a per-client request limit", async () => {
  const { POST } = loadRoute();
  const ip = "198.51.100.14";
  let lastResponse;

  for (let index = 0; index < 13; index += 1) {
    lastResponse = await POST(makeRequest([{ role: "user", content: "Hello" }], ip));
  }

  assert.equal(lastResponse.status, 429);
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

test("the header and footer open the shared assistant while its mascot launcher stays fixed", () => {
  const widget = readFileSync(new URL("../src/components/layout/ponyo-chat-widget.tsx", import.meta.url), "utf8");
  const footer = readFileSync(new URL("../src/components/layout/site-footer.tsx", import.meta.url), "utf8");
  const frame = readFileSync(new URL("../src/components/layout/site-frame.tsx", import.meta.url), "utf8");
  const header = readFileSync(new URL("../src/components/layout/site-header.tsx", import.meta.url), "utf8");
  const storefrontStyles = readFileSync(new URL("../src/app/storefront.css", import.meta.url), "utf8");
  const styles = readFileSync(new URL("../src/app/store-navigation.css", import.meta.url), "utf8");
  const translations = readFileSync(new URL("../src/locales/app-translations.ts", import.meta.url), "utf8");

  assert.match(widget, /src="\/ponyo-jellyfish\.png"/);
  assert.match(widget, /src="\/ponyo-chat-mascot\.png"/);
  assert.match(translations, /"ponyo\.chat\.placeholder": "Ask anything…"/);
  assert.match(widget, /window\.addEventListener\("ponyo:chat-open", handleOpen\)/);
  assert.match(footer, /window\.dispatchEvent\(new Event\("ponyo:chat-open"\)\)/);
  assert.match(footer, /ponyo\.chat\.footer/);
  const footerAssistantTrigger = footer.match(/<button[\s\S]*?className="footer-assistant-trigger"[\s\S]*?<\/button>/)?.[0] ?? "";
  assert.match(footerAssistantTrigger, /<span>\{t\("ponyo\.chat\.footer"/);
  assert.doesNotMatch(footerAssistantTrigger, /<Image/);
  assert.match(frame, /<PonyoChatWidget \/>/);
  assert.doesNotMatch(header, /PonyoChatWidget/);
  assert.match(header, /className="store-logo-mark"/);
  assert.match(header, /src="\/ponyo-jellyfish\.png"/);
  assert.match(header, /window\.dispatchEvent\(new Event\("ponyo:chat-open"\)\)/);
  assert.match(storefrontStyles, /\.store-logo-mark\s*\{[^}]*cursor:\s*pointer;/s);
  assert.match(styles, /\.ponyo-chat-trigger\s*\{[^}]*position:\s*fixed/s);
  assert.match(styles, /\.ponyo-chat-trigger\s*\{[^}]*background:\s*transparent/s);
  assert.match(styles, /\.ponyo-chat-trigger\s*\{[^}]*border:\s*0/s);
});
