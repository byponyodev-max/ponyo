import "server-only";

import { getLocale } from "next-intl/server";
import { journalUI, type JournalUIKey } from "@/locales/journal-ui";

export async function getJournalLocalization() {
  const locale = await getLocale();

  function ui(key: JournalUIKey, fallback?: string, values: Record<string, string | number> = {}) {
    const template = journalUI[locale]?.[key] ?? journalUI.en[key] ?? fallback ?? key;
    return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
      Object.hasOwn(values, name) ? String(values[name]) : placeholder,
    );
  }

  function formatDate(date: string) {
    return new Intl.DateTimeFormat(locale === "en" ? "en-US" : locale, {
      year: "numeric", month: "long", day: "numeric", timeZone: "UTC",
    }).format(new Date(`${date}T12:00:00Z`));
  }

  return { locale, ui, formatDate };
}