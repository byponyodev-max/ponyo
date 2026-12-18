"use client";

import { useState, type FormEvent } from "react";
import { useLocalization } from "@/components/layout/localization-provider";
import { ApiNotConfiguredError, ponyoApi, PONYO_API_BASE_URL } from "@/services/ponyo-api.client";

export function PreorderReminderUnsubscribeForm({ token }: { token: string }) {
  const { t } = useLocalization();
  const [saving, setSaving] = useState(false);
  const [unsubscribed, setUnsubscribed] = useState(false);
  const [error, setError] = useState("");

  async function unsubscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (!PONYO_API_BASE_URL) throw new ApiNotConfiguredError();
      await ponyoApi.unsubscribeProductPreorderReminder(token);
      setUnsubscribed(true);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : t("product.reminder.unsubscribe_error", "We couldn’t update this reminder. Please try again."));
    } finally {
      setSaving(false);
    }
  }

  const valid = Boolean(token && PONYO_API_BASE_URL);
  return <section className="preorder-reminder-unsubscribe-card" aria-labelledby="preorder-reminder-unsubscribe-title">
    <span className="preorder-reminder-unsubscribe-mark" aria-hidden="true">♡</span>
    <p className="eyebrow">{t("product.reminder.eyebrow", "A LITTLE HEADS-UP")}</p>
    <h1 id="preorder-reminder-unsubscribe-title">{unsubscribed
      ? t("product.reminder.unsubscribe_success_title", "Reminder turned off")
      : t("product.reminder.unsubscribe_title", "Manage your preorder reminder")}</h1>
    <p>{unsubscribed
      ? t("product.reminder.unsubscribe_success", "You won’t receive this preorder reminder.")
      : t("product.reminder.unsubscribe_body", "Confirm below to stop this one-time preorder reminder.")}</p>
    {error && <p className="api-form-error" role="alert">{error}</p>}
    {!unsubscribed && (valid
      ? <form onSubmit={(event) => void unsubscribe(event)}><button type="submit" disabled={saving}>{saving ? t("product.reminder.unsubscribe_saving", "Updating…") : t("product.reminder.unsubscribe_button", "Stop this reminder")}<span aria-hidden="true">→</span></button></form>
      : <p className="api-form-error" role="alert">{t("product.reminder.unsubscribe_invalid", "This reminder link is invalid or unavailable.")}</p>)}
  </section>;
}
