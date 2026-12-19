import { NextResponse } from "next/server";

export const runtime = "nodejs";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const MAX_MESSAGES = 12;
const MAX_MESSAGE_LENGTH = 1200;
const MAX_REQUEST_LENGTH = 16000;
const MAX_REQUESTS_PER_MINUTE = 12;
const RATE_LIMIT_WINDOW_MS = 60_000;
const requestWindows = new Map<string, { startedAt: number; count: number }>();

function parseChatMessages(payload: unknown): ChatMessage[] | null {
  if (typeof payload !== "object" || payload === null || !("messages" in payload)) return null;
  const { messages } = payload;
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > MAX_MESSAGES) return null;

  const parsed: ChatMessage[] = [];
  let previousRole: ChatMessage["role"] | undefined;

  for (const message of messages) {
    if (typeof message !== "object" || message === null || !("role" in message) || !("content" in message)) return null;
    if ((message.role !== "user" && message.role !== "assistant") || typeof message.content !== "string") return null;
    const content = message.content.trim();
    if (!content || content.length > MAX_MESSAGE_LENGTH || message.role === previousRole) return null;
    parsed.push({ role: message.role, content });
    previousRole = message.role;
  }

  if (parsed[0]?.role !== "user" || parsed[parsed.length - 1]?.role !== "user") return null;
  return parsed;
}

function isRateLimited(request: Request, now = Date.now()): boolean {
  const clientAddress = request.headers.get("cf-connecting-ip")
    || request.headers.get("x-real-ip")
    || "unknown";
  const window = requestWindows.get(clientAddress);

  if (!window || now - window.startedAt >= RATE_LIMIT_WINDOW_MS) {
    if (!window && requestWindows.size >= 2000) {
      for (const [address, entry] of requestWindows) {
        if (now - entry.startedAt >= RATE_LIMIT_WINDOW_MS) requestWindows.delete(address);
      }
      if (requestWindows.size >= 2000) return true;
    }
    requestWindows.set(clientAddress, { startedAt: now, count: 1 });
    return false;
  }

  if (window.count >= MAX_REQUESTS_PER_MINUTE) return true;
  window.count += 1;
  return false;
}

async function readBoundedBody(request: Request): Promise<string | null> {
  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > MAX_REQUEST_LENGTH) return null;

  const reader = request.body?.getReader();
  if (!reader) return "";

  const decoder = new TextDecoder();
  let rawBody = "";
  let byteLength = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    byteLength += value.byteLength;
    if (byteLength > MAX_REQUEST_LENGTH) {
      await reader.cancel();
      return null;
    }
    rawBody += decoder.decode(value, { stream: true });
  }

  return rawBody + decoder.decode();
}

export async function POST(request: Request) {
  if (isRateLimited(request)) {
    return NextResponse.json({ error: "Too many chat requests. Please wait a moment." }, { status: 429 });
  }

  const rawBody = await readBoundedBody(request);
  if (rawBody === null) {
    return NextResponse.json({ error: "Chat request is too large." }, { status: 413 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid chat request." }, { status: 400 });
  }

  const messages = parseChatMessages(payload);
  if (!messages) {
    return NextResponse.json({ error: "Invalid chat request." }, { status: 400 });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({ error: "Ponyo chat is not configured." }, { status: 503 });
  }

  const model = process.env.ANTHROPIC_MODEL?.trim() || "claude-haiku-5-5";
  let providerResponse: Response;
  try {
    providerResponse = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 400,
        system: [
          "You are Ponyo, the friendly shopping helper for the Ponyo plush-toy and home-goods store.",
          "Be warm, concise, and answer in the language used by the customer.",
          "Only state store facts supported by this prompt. You do not have live access to product inventory, orders, delivery estimates, or customer accounts; never invent those details.",
          "For product browsing, suggest /collections/all. For help with an order or other account-specific questions, direct the customer to the store's contact page.",
          "Never request or repeat payment-card details, passwords, full addresses, or other sensitive personal information.",
        ].join(" "),
        messages,
      }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    console.error("Anthropic chat request failed:", error);
    return NextResponse.json({ error: "Chat provider is unavailable." }, { status: 502 });
  }

  if (!providerResponse.ok) {
    console.error("Anthropic chat request returned status:", providerResponse.status);
    return NextResponse.json({ error: "Chat provider is unavailable." }, { status: 502 });
  }

  let responseBody: unknown;
  try {
    responseBody = await providerResponse.json();
  } catch (error) {
    console.error("Anthropic chat response was invalid:", error);
    return NextResponse.json({ error: "Chat provider returned an invalid response." }, { status: 502 });
  }

  const content = typeof responseBody === "object" && responseBody !== null && "content" in responseBody
    ? responseBody.content
    : undefined;
  const reply = Array.isArray(content)
    ? content
      .filter((block): block is { type: "text"; text: string } =>
        typeof block === "object" && block !== null && "type" in block && block.type === "text" && "text" in block && typeof block.text === "string")
      .map((block) => block.text)
      .join("")
      .trim()
    : "";

  if (!reply) {
    console.error("Anthropic chat response did not contain text.");
    return NextResponse.json({ error: "Chat provider returned an empty response." }, { status: 502 });
  }

  return NextResponse.json({ message: reply });
}
