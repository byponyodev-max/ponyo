import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import {
	getRegionLocalization,
	languages,
	resolveRegionCountry,
} from "@/lib/localization-options";
import { getMessages } from "@/i18n/messages";

export default getRequestConfig(async () => {
	const [cookieStore, requestHeaders] = await Promise.all([cookies(), headers()]);
	const isAdminPortal = requestHeaders.get("x-ponyo-admin-portal") === "1";
	const savedLanguage = cookieStore.get(isAdminPortal ? "ponyo-admin-language" : "ponyo-language")?.value;
	const savedCountry = cookieStore.get("ponyo-country")?.value;
	const detectedCountries = [
		requestHeaders.get("cf-ipcountry"),
		requestHeaders.get("x-vercel-ip-country"),
	];
	const regionCountry = resolveRegionCountry(savedCountry, detectedCountries, requestHeaders.get("accept-language"));
	const locale =
		languages.find((language) => language.code === savedLanguage)?.code ??
		(isAdminPortal ? "en" : getRegionLocalization(regionCountry).language);

	return {
		locale,
		messages: await getMessages(locale),
	};
});
