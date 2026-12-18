"use client";

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useLocalization } from "@/components/layout/localization-provider";
import { PonyoSelect } from "@/components/ui/ponyo-select";
import { deliveryCountries, getRegionLocalization, regionName } from "@/lib/localization-options";

export function LocalizationPicker({ compact = false }: { compact?: boolean }) {
  const { language, country, languages, setLanguage, setDeliveryCountry, t } = useLocalization();
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"country" | "language">("country");
  const wrapper = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const destinations = deliveryCountries.map((item) => ({
    ...item,
    label: regionName(item.code, language, item.label),
  }));
  const currency = getRegionLocalization(country).currency;
  const countryOptions = destinations.map(({ code, label }) => ({ value: code, label }));
  const languageOptions = languages.map(({ code, label }) => ({ value: code, label }));

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      const targetElement = target instanceof Element ? target : target.parentElement;
      const clickedInsidePicker = wrapper.current?.contains(target);
      const clickedInsideSelect = targetElement?.closest("[data-ponyo-select-popover]");
      if (!clickedInsidePicker && !clickedInsideSelect) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function handleTabKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const nextTab = event.key === "ArrowRight" || event.key === "End" ? "language" : "country";
    setActiveTab(nextTab);
    tabRefs.current[nextTab === "country" ? 0 : 1]?.focus();
  }

  return (
    <div className={`localization-picker${compact ? " is-compact" : ""}`} ref={wrapper}>
      <button
        type="button"
        className="store-localization-trigger"
        aria-label={t("localization.change_preferences", "Change country and language")}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((value) => !value)}
      >
        <svg className="localization-globe-icon" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0-18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <section className="localization-popover" role="dialog" aria-label={t("localization.country_language", "Country and language")}>
          <div className="localization-popover-heading">
            <span className="localization-sparkle" aria-hidden="true">✦</span>
            <strong>{t("localization.country_language", "Country and language")}</strong>
            <button type="button" className="localization-close" aria-label={t("general.close", "Close preferences")} onClick={() => setOpen(false)}>×</button>
          </div>
          <div className="localization-tabs" role="tablist" aria-label={t("localization.country_language", "Country and language")}>
            <button
              ref={(node) => { tabRefs.current[0] = node; }}
              type="button"
              id="localization-tab-country"
              className="localization-tab"
              role="tab"
              aria-selected={activeTab === "country"}
              aria-controls="localization-tabpanel"
              tabIndex={activeTab === "country" ? 0 : -1}
              onClick={() => setActiveTab("country")}
              onKeyDown={handleTabKeyDown}
            >{t("localization.country", "Country")}</button>
            <button
              ref={(node) => { tabRefs.current[1] = node; }}
              type="button"
              id="localization-tab-language"
              className="localization-tab"
              role="tab"
              aria-selected={activeTab === "language"}
              aria-controls="localization-tabpanel"
              tabIndex={activeTab === "language" ? 0 : -1}
              onClick={() => setActiveTab("language")}
              onKeyDown={handleTabKeyDown}
            >{t("localization.language", "Language")}</button>
          </div>
          <div
            className="localization-tabpanel"
            id="localization-tabpanel"
            role="tabpanel"
            aria-labelledby={`localization-tab-${activeTab}`}
            tabIndex={0}
          >
            {activeTab === "country" ? <>
              <PonyoSelect
                label={t("localization.country", "Country")}
                value={country}
                onChange={(value) => void setDeliveryCountry(value)}
                options={countryOptions}
              />
              <small className="localization-currency-note">
                {t("localization.currency_follows_country", `Currency follows country: ${currency}`, { currency })}
              </small>
            </> : <PonyoSelect
              label={t("localization.language", "Language")}
              value={language}
              onChange={(value) => void setLanguage(value)}
              options={languageOptions}
            />}
          </div>
        </section>
      )}
    </div>
  );
}
