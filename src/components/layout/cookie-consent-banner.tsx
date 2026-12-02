"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useLocalization } from "@/components/layout/localization-provider";

type ConsentChoice = "necessary" | "all" | "custom";

export function CookieConsentBanner({ initialConsent, initialAnalyticsConsent = false, initialMarketingConsent = false }: { initialConsent: ConsentChoice | null; initialAnalyticsConsent?: boolean; initialMarketingConsent?: boolean }) {
	const { t } = useLocalization();
	const [consent, setConsent] = useState<ConsentChoice | null>(initialConsent);
	const [detailsOpen, setDetailsOpen] = useState(false);
	const [isSaving, setIsSaving] = useState(false);
	const [readyToShow, setReadyToShow] = useState(false);
	const [isLeaving, setIsLeaving] = useState(false);
	const [isDismissed, setIsDismissed] = useState(false);
	const [saveError, setSaveError] = useState(false);
	const [analyticsEnabled, setAnalyticsEnabled] = useState(initialAnalyticsConsent);
	const [marketingEnabled, setMarketingEnabled] = useState(initialMarketingConsent);
	const bannerRef = useRef<HTMLElement>(null);

	useEffect(() => {
		if (initialConsent) return;
		const revealTimer = window.setTimeout(() => setReadyToShow(true), 250);
		return () => window.clearTimeout(revealTimer);
	}, [initialConsent]);

	useEffect(() => {
		if (consent || isDismissed || !readyToShow) return;
		const banner = bannerRef.current;
		if (!banner) return;
		const layer = banner.closest<HTMLElement>(".cookie-consent-layer");
		const mobileTabBar = document.querySelector<HTMLElement>(".mobile-tab-bar");
		const previousPaddingBottom = document.body.style.paddingBottom;
		const previousLayerBottom = layer?.style.bottom ?? "";
		const updateLayout = () => {
			const tabBarHeight = mobileTabBar?.getBoundingClientRect().height ?? 0;
			if (layer) layer.style.bottom = `${tabBarHeight}px`;
			document.body.style.paddingBottom = `${banner.getBoundingClientRect().height + tabBarHeight}px`;
		};
		const resizeObserver = new ResizeObserver(updateLayout);
		resizeObserver.observe(banner);
		if (mobileTabBar) resizeObserver.observe(mobileTabBar);
		updateLayout();
		return () => {
			resizeObserver.disconnect();
			document.body.style.paddingBottom = previousPaddingBottom;
			if (layer) layer.style.bottom = previousLayerBottom;
		};
	}, [consent, isDismissed, readyToShow]);

	async function chooseConsent(choice: ConsentChoice, allowAnalytics = false, allowMarketing = false) {
		setIsSaving(true);
		setSaveError(false);
		try {
			const response = await fetch("/api/preferences", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ cookieConsent: choice, optionalAnalytics: allowAnalytics, optionalMarketing: allowMarketing }),
			});
			if (!response.ok) throw new Error("Unable to save cookie preference");
			setIsLeaving(true);
			window.setTimeout(() => setConsent(choice), 240);
		} catch {
			setSaveError(true);
		} finally {
			setIsSaving(false);
		}
	}

	function dismissBanner() {
		setIsLeaving(true);
		window.setTimeout(() => setIsDismissed(true), 240);
	}

	if (consent || isDismissed || !readyToShow) return null;

	return (
		<div className="cookie-consent-layer">
			<aside ref={bannerRef} className={`cookie-consent-banner${isLeaving ? " is-leaving" : ""}`} role="region" aria-labelledby="cookie-consent-title" aria-describedby="cookie-consent-description" aria-live="polite">
				<div className="cookie-consent-mark" aria-hidden="true">
					<Image className="cookie-consent-mark-image" src="/images/ponyo-jellyfish-mark.png" alt="" width={48} height={48} />
				</div>
				<div className="cookie-consent-copy">
					<strong id="cookie-consent-title">{t("cookies.title", "Cookies")}</strong>
					<p id="cookie-consent-description">{t("cookies.description", "Essential cookies remember your destination and currency. Optional cookies stay off unless you accept.")}</p>
					{detailsOpen && <div className="cookie-consent-settings-panel">
						<label className="cookie-consent-toggle"><span><b>{t("cookies.essential", "Essential")}</b><small>{t("cookies.essential_description", "Required for security and core shop features")}</small></span><input type="checkbox" checked disabled aria-label={t("cookies.essential_always_on", "Essential cookies are always on")} /><i>{t("cookies.always_on", "Always on")}</i></label>
						<label className="cookie-consent-toggle"><span><b>{t("cookies.preferences", "Preferences")}</b><small>{t("cookies.preferences_description", "Remember your language, currency, and delivery region")}</small></span><input type="checkbox" checked disabled aria-label={t("cookies.preferences_always_on", "Preference cookies are always on")} /><i>{t("cookies.always_on", "Always on")}</i></label>
						<label className="cookie-consent-toggle"><span><b>{t("cookies.analytics", "Analytics")}</b><small>{t("cookies.analytics_description", "Help us understand how the shop is used (not active in this preview)")}</small></span><input type="checkbox" checked={analyticsEnabled} onChange={(event) => setAnalyticsEnabled(event.target.checked)} aria-label={t("cookies.allow_analytics", "Allow optional analytics cookies")} /></label>
						<label className="cookie-consent-toggle"><span><b>{t("cookies.marketing", "Marketing")}</b><small>{t("cookies.marketing_description", "Personalize promotions (not active in this preview)")}</small></span><input type="checkbox" checked={marketingEnabled} onChange={(event) => setMarketingEnabled(event.target.checked)} aria-label={t("cookies.allow_marketing", "Allow optional marketing cookies")} /></label>
					</div>}
				</div>
				<div className="cookie-consent-actions">
					{detailsOpen ? <>
						<button type="button" className="cookie-consent-settings" disabled={isSaving} onClick={() => setDetailsOpen(false)}>{t("cookies.back", "Back")}</button>
						<button type="button" className="cookie-consent-necessary" disabled={isSaving} onClick={() => void chooseConsent("custom", analyticsEnabled, marketingEnabled)}>{t("cookies.save_choices", "Save my choices")}</button>
					</> : <>
						<button type="button" className="cookie-consent-accept" disabled={isSaving} onClick={() => void chooseConsent("all", true, true)}>{t("cookies.accept_short", "Accept")}</button>
						<button type="button" className="cookie-consent-necessary" disabled={isSaving} onClick={() => void chooseConsent("necessary")}>{t("cookies.reject_short", "Reject")}</button>
						<button type="button" className="cookie-consent-settings" disabled={isSaving} aria-expanded={detailsOpen} onClick={() => setDetailsOpen(true)}>{t("cookies.settings_short", "Settings")}</button>
					</>}
					<button type="button" className="cookie-consent-close" aria-label={t("general.close", "Close")} onClick={dismissBanner}>×</button>
				</div>
				{saveError && <p className="cookie-consent-error" role="alert">{t("cookies.save_error", "Couldn’t save your choice. Please try again.")}</p>}
			</aside>
		</div>
	);
}
