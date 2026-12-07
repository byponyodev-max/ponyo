"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocalization } from "@/components/layout/localization-provider";
import { currencyName, deliveryCountries, getRegionLocalization, regionName } from "@/lib/localization-options";

type PickerTab = "language" | "destination" | "currency";

const countryCodes: Record<string, string> = { "United Kingdom": "GB", Spain: "ES", Indonesia: "ID", Japan: "JP", "South Korea": "KR", China: "CN", "United States": "US", "Euro area": "EU", Australia: "AU", Canada: "CA" };

export function LocalizationPicker({ compact = false, menuTab }: { compact?: boolean; menuTab?: PickerTab }) {
  const { language, currency, country, languages, currencies, rates, rateStatus, refreshRates, setLanguage, setCurrency, setDeliveryCountry, t } = useLocalization();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<PickerTab>(menuTab ?? "language");
  const [query, setQuery] = useState("");
  const wrapper = useRef<HTMLDivElement>(null);
  const selectedCurrency = currencies.find((item) => item.code === currency) ?? currencies[0];
  const selectedLanguage = languages.find((item) => item.code === language)?.label ?? language;
  const destinations = useMemo(
    () => deliveryCountries.map((item) => ({ ...item, label: regionName(item.code, language, item.label) })),
    [language],
  );
  const selectedCountry = destinations.find((item) => item.code === country) ?? destinations[0] ?? { code: "JP", label: "Japan" };
  const displayCountry = (country: string) => regionName(countryCodes[country] ?? "", language, country);
  const selectedCurrencyName = currencyName(selectedCurrency.code, language, selectedCurrency.label);
  const selectedCountryName = regionName(selectedCountry.code, language, selectedCountry.label);
  const menuSettingTitle = menuTab === "destination"
    ? t("localization.destination", "Destination")
    : menuTab === "language"
      ? t("localization.language", "Language")
      : t("localization.currency", "Currency");
  const menuSettingValue = menuTab === "destination"
    ? selectedCountryName
    : menuTab === "language"
      ? selectedLanguage
      : `${selectedCurrency.symbol} ${selectedCurrency.code}`;
  const filteredLanguages = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    if (!search) return languages;
    return languages.filter((item) => `${item.label} ${item.country} ${item.code} ${regionName(countryCodes[item.country] ?? "", language, item.country)}`.toLocaleLowerCase().includes(search));
  }, [languages, language, query]);

  const filteredCurrencies = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    if (!search) return currencies;
    return currencies.filter((item) => `${item.label} ${item.country} ${item.code} ${currencyName(item.code, language, item.label)} ${regionName(countryCodes[item.country] ?? "", language, item.country)}`.toLocaleLowerCase().includes(search));
  }, [currencies, language, query]);

  const filteredDestinations = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    if (!search) return destinations;
    return destinations.filter((item) => `${item.label} ${item.code}`.toLocaleLowerCase().includes(search));
  }, [destinations, query]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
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

  function switchTab(next: PickerTab) {
    setTab(next);
    setQuery("");
    if (next === "currency" && currency !== "JPY" && !rates[currency] && rateStatus === "error") void refreshRates();
  }

  return (
    <div className={`localization-picker${compact ? " is-compact" : ""}${menuTab ? " is-menu-setting" : ""}`} ref={wrapper}>
      <button
        type="button"
        className={`store-localization-trigger${menuTab ? " localization-menu-setting" : ""}`}
        aria-label={menuTab ? undefined : t("localization.change_preferences", `Destination ${selectedCountryName}, currency ${selectedCurrencyName}. Change language, destination or currency`, { destination: selectedCountryName, currency: selectedCurrencyName })}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => {
          if (menuTab) {
            setTab(menuTab);
            setQuery("");
            setOpen((value) => !value);
          } else {
            setOpen((value) => !value);
          }
        }}
      >
        {menuTab ? <span className="localization-menu-setting-copy">
          <span>{menuSettingTitle}</span>
          <b>{menuSettingValue}</b>
        </span> : compact ? <svg className="localization-globe-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg> : <>
          <span className="localization-trigger-country"><b>{selectedCountry.code}</b></span>
          <i aria-hidden="true">·</i>
          <span className="localization-trigger-currency"><b><span className="localization-currency-symbol">{selectedCurrency.symbol}</span> {selectedCurrency.code}</b></span>
          <svg className="localization-chevron" viewBox="0 0 12 12" aria-hidden="true"><path d="m2 4 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </>}
        {menuTab && <svg className="localization-chevron" viewBox="0 0 12 12" aria-hidden="true"><path d="m2 4 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>}
      </button>

      {open && <section className="localization-popover" role="dialog" aria-label={menuTab ? menuSettingTitle : t("localization.form_label", "Language and currency preferences")}>
        <div className="localization-popover-heading">
          <span className="localization-sparkle" aria-hidden="true">✦</span>
          <div><strong>{menuTab ? menuSettingTitle : t("localization.form_label", "Make it yours")}</strong></div>
          <button type="button" className="localization-close" aria-label={t("general.close", "Close preferences")} onClick={() => setOpen(false)}>×</button>
        </div>
        {!menuTab && <div className="localization-tabs" role="tablist" aria-label={t("localization.form_label", "Language and currency preferences")}>
          <button type="button" role="tab" aria-selected={tab === "destination"} onClick={() => switchTab("destination")}>{t("localization.destination", "Destination")}</button>
          <button type="button" role="tab" aria-selected={tab === "language"} onClick={() => switchTab("language")}>{t("localization.language", "Language")}</button>
          <button type="button" role="tab" aria-selected={tab === "currency"} onClick={() => switchTab("currency")}>{t("localization.currency", "Currency")}</button>
        </div>}
        <label className="localization-search">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.7"/><path d="m15.2 15.2 4.8 4.8" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>
          <input autoFocus type="search" aria-label={t("general.search", "Search")} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t(tab === "language" ? "localization.search_language" : tab === "destination" ? "localization.search_destination" : "localization.search_currency", tab === "language" ? "Search languages or countries" : tab === "destination" ? "Search destinations" : "Search currencies or countries")} />
        </label>
        <div className="localization-options" role="listbox" aria-label={t(tab === "language" ? "localization.languages" : tab === "destination" ? "localization.destinations" : "localization.currencies", tab === "language" ? "Languages" : tab === "destination" ? "Destinations" : "Currencies")}>
          {tab === "language" ? filteredLanguages.map((item) => <button type="button" role="option" aria-selected={language === item.code} className="localization-option" key={item.code} onClick={() => { setOpen(false); void setLanguage(item.code); }}>
            <span className="localization-option-icon localization-language-code" aria-hidden="true">{item.badge}</span><span className="localization-option-copy"><b>{item.label}</b>{!menuTab && <small>{displayCountry(item.country)}</small>}</span>{language === item.code && <span className="localization-check" aria-hidden="true">✓</span>}
          </button>) : tab === "destination" ? filteredDestinations.map((item) => {
            const destinationCurrency = getRegionLocalization(item.code).currency;
            return <button type="button" role="option" aria-selected={country === item.code} className="localization-option" key={item.code} onClick={() => { setOpen(false); void setDeliveryCountry(item.code); }}>
              <span className="localization-option-icon localization-destination-code" aria-hidden="true">{item.code}</span><span className="localization-option-copy"><b>{regionName(item.code, language, item.label)}</b>{!menuTab && <small>{t("localization.currency", "Currency")}: {destinationCurrency}</small>}</span>{country === item.code && <span className="localization-check" aria-hidden="true">✓</span>}
            </button>;
          }) : filteredCurrencies.map((item) => <button type="button" role="option" aria-selected={currency === item.code} className="localization-option" key={item.code} onClick={() => { setOpen(false); void setCurrency(item.code); }}>
            <span className="localization-option-icon localization-currency-code" aria-hidden="true">{item.symbol}</span><span className="localization-option-copy"><b>{currencyName(item.code, language, item.label)}</b>{!menuTab && <small>{displayCountry(item.country)}</small>}</span><span className="localization-option-code">{item.code}</span>{currency === item.code && <span className="localization-check" aria-hidden="true">✓</span>}
          </button>)}
          {((tab === "language" && filteredLanguages.length === 0) || (tab === "destination" && filteredDestinations.length === 0) || (tab === "currency" && filteredCurrencies.length === 0)) && <p className="localization-empty">{t("localization.no_matches", "No matches yet. Try another search.")}</p>}
        </div>
        {tab === "currency" && !rates[currency] && currency !== "JPY" && rateStatus === "error" && <p className="localization-rates-note" role="status">{t("localization.rates_unavailable", "Exchange rates are temporarily unavailable. Display prices use the catalog currency until rates load.")}<button type="button" className="localization-rates-retry" onClick={() => void refreshRates()}>{t("general.retry", "Try again")}</button></p>}
        {(!menuTab || menuTab === "currency") && <p className="localization-popover-footnote">{t("localization.rates_note", "Prices are converted from JPY using daily reference rates.")}</p>}
      </section>}
    </div>
  );
}
