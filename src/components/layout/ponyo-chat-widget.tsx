"use client";

import { createPortal } from "react-dom";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useLocalization } from "@/components/layout/localization-provider";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const MAX_VISIBLE_MESSAGES = 12;

export function PonyoChatWidget() {
  const { t } = useLocalization();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [hasError, setHasError] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const closeChat = useCallback(() => {
    setIsOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    function handleOpen() {
      setIsOpen(true);
    }

    window.addEventListener("ponyo:chat-open", handleOpen);
    return () => window.removeEventListener("ponyo:chat-open", handleOpen);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    inputRef.current?.focus({ preventScroll: true });

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") closeChat();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeChat, isOpen]);

  useEffect(() => {
    if (isOpen) messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [isOpen, isSending, messages]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || isSending) return;

    const nextMessages = [...messages, { role: "user" as const, content }].slice(-MAX_VISIBLE_MESSAGES);
    if (nextMessages[0]?.role === "assistant") nextMessages.shift();
    setMessages(nextMessages);
    setDraft("");
    setHasError(false);
    setIsSending(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages }),
      });
      const result: unknown = await response.json();
      const reply = typeof result === "object" && result !== null && "message" in result
        ? result.message
        : undefined;

      if (!response.ok || typeof reply !== "string" || !reply.trim()) {
        throw new Error("Chat request failed");
      }

      setMessages((current) => [...current, { role: "assistant" as const, content: reply.trim() }].slice(-MAX_VISIBLE_MESSAGES));
    } catch (error) {
      console.error("Ponyo chat request failed:", error);
      setHasError(true);
    } finally {
      setIsSending(false);
    }
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  const panel = isOpen ? (
    <section
      id="ponyo-chat-panel"
      className="ponyo-chat-panel"
      role="dialog"
      aria-modal="false"
      aria-labelledby="ponyo-chat-title"
    >
      <header className="ponyo-chat-header">
        <div className="ponyo-chat-heading">
          <span className="ponyo-chat-avatar" aria-hidden="true">
            <Image src="/ponyo-jellyfish.png" alt="" width={42} height={42} />
          </span>
          <div>
            <h2 id="ponyo-chat-title">{t("ponyo.chat.title", "Ponyo chat")}</h2>
            <p>{t("ponyo.chat.subtitle", "A little help finding your next favorite.")}</p>
          </div>
        </div>
        <button
          type="button"
          className="ponyo-chat-close"
          aria-label={t("ponyo.chat.close", "Close chat")}
          onClick={closeChat}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        </button>
      </header>

      <div className="ponyo-chat-messages" role="log" aria-live="polite" aria-relevant="additions text">
        <p className="ponyo-chat-welcome">{t("ponyo.chat.welcome", "Hi, I'm Ponyo! Tell me what you are looking for and I’ll do my best to help.")}</p>
        {messages.map((message, index) => (
          <p
            className={`ponyo-chat-message ponyo-chat-message-${message.role}`}
            key={`${message.role}-${index}`}
          >
            {message.content}
          </p>
        ))}
        {isSending && <p className="ponyo-chat-thinking">{t("ponyo.chat.thinking", "Ponyo is thinking…")}</p>}
        {hasError && <p className="ponyo-chat-error" role="alert">{t("ponyo.chat.error", "Sorry, chat is temporarily unavailable. Please try again.")}</p>}
        <div ref={messagesEndRef} />
      </div>

      <form className="ponyo-chat-form" onSubmit={sendMessage}>
        <label className="ponyo-chat-sr-only" htmlFor="ponyo-chat-input">
          {t("ponyo.chat.input_label", "Message Ponyo")}
        </label>
        <textarea
          id="ponyo-chat-input"
          ref={inputRef}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleInputKeyDown}
          placeholder={t("ponyo.chat.placeholder", "Ask anything…")}
          maxLength={1200}
          rows={1}
          disabled={isSending}
        />
        <button
          type="submit"
          className="ponyo-chat-send"
          aria-label={t("ponyo.chat.send", "Send")}
          disabled={!draft.trim() || isSending}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 19V5m-6 6 6-6 6 6" />
          </svg>
        </button>
      </form>
      <p className="ponyo-chat-disclaimer">
        {t("ponyo.chat.disclaimer", "AI replies are powered by Claude. Please don’t share payment details or sensitive personal information.")}
      </p>
    </section>
  ) : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="ponyo-chat-trigger"
        aria-label={t("ponyo.chat.open", "Chat with Ponyo")}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        <Image src="/ponyo-chat-mascot.png" alt="" width={100} height={100} className="ponyo-chat-trigger-image" />
      </button>
      {panel && typeof document !== "undefined" ? createPortal(panel, document.body) : null}
    </>
  );
}
