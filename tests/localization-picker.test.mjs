import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

test("globe preferences use one compact country-and-language panel", () => {
	const styles = readFileSync(
		new URL("../src/app/store-navigation.css", import.meta.url),
		"utf8",
	);
	assert.match(styles, /\.store-header \.localization-popover\s*\{[^}]*width:\s*min\(320px, calc\(100vw - 24px\)\)/s);
	assert.match(styles, /\.localization-tabs\s*\{[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\);/s);
	assert.match(styles, /\.localization-tab\[aria-selected="true"\]\s*\{[^}]*linear-gradient/s);
});

const compile = (path, imports = {}) => {
	const source = readFileSync(new URL(path, import.meta.url), "utf8");
	const context = {
		exports: {},
		document: { body: {} },
		require: (name) => {
			if (imports[name]) return imports[name];
			if (name === "react/jsx-runtime") {
				const jsx = (type, props) => ({ type, props });
				return { jsx, jsxs: jsx };
			}
			if (name === "react-dom") return { createPortal: (element) => element };
			if (name === "@/components/ui/ponyo-select") {
				return { PonyoSelect: (props) => ({ type: "PonyoSelect", props }) };
			}
			throw new Error(`Unexpected import: ${name}`);
		},
	};
	vm.runInNewContext(
		ts.transpileModule(source, {
			compilerOptions: {
				module: ts.ModuleKind.CommonJS,
				target: ts.ScriptTarget.ES2022,
				jsx: ts.JsxEmit.ReactJSX,
			},
		}).outputText,
		context,
	);
	return context.exports;
};

const options = compile("../src/lib/localization-options.ts");
const nodes = (node) => {
	if (!node || typeof node !== "object") return [];
	if (Array.isArray(node)) return node.flatMap(nodes);
	return [
		...(node.type ? [node] : []),
		...(typeof node.type === "function" ? nodes(node.type(node.props)) : []),
		...nodes(node.props?.children),
	];
};
const text = (node) => {
	if (node == null || typeof node === "boolean") return "";
	if (Array.isArray(node)) return node.map(text).join("");
	if (typeof node !== "object") return String(node);
	return text(node.props?.children);
};

function renderPicker(language, currency, rateStatus = "ready", handlers = {}, country = "JP") {
	const state = [false, "country"];
	let stateIndex = 0;
	let retries = 0;
	const picker = compile("../src/components/layout/localization-picker.tsx", {
		react: {
			useEffect() {},
			useMemo: (factory) => factory(),
			useRef: (current) => ({ current }),
			useState(initial) {
				const index = stateIndex++;
				if (state[index] === undefined) state[index] = initial;
				return [
					state[index],
					(value) => {
						state[index] = typeof value === "function" ? value(state[index]) : value;
					},
				];
			},
		},
		"@/components/layout/localization-provider": {
			useLocalization: () => ({
				language,
				currency,
				country,
				languages: options.languages,
				currencies: options.currencies,
				deliveryCountries: options.deliveryCountries,
				rates: rateStatus === "ready" ? { JPY: 1, KRW: 0.1 } : { JPY: 1 },
				rateStatus,
				refreshRates: async () => { retries += 1; },
				setLanguage: handlers.setLanguage ?? (async () => {}),
				setCurrency: handlers.setCurrency ?? (async () => {}),
				setDeliveryCountry: handlers.setDeliveryCountry ?? (async () => {}),
				t: (_key, fallback, values = {}) => fallback.replace(/\{\{\s*(\w+)\s*\}\}/g, (_match, name) => values[name] ?? _match),
			}),
		},
		"@/lib/localization-options": {
			currencyName: (_code, _language, fallback) => fallback,
			deliveryCountries: options.deliveryCountries,
			getInterestCountryOptions: options.getInterestCountryOptions,
			getRegionLocalization: options.getRegionLocalization,
			regionName: (_code, _language, fallback) => fallback,
		},
	});
	return {
		state,
		get retries() { return retries; },
		render(compact = false) {
			stateIndex = 0;
			return picker.LocalizationPicker({ compact });
		},
	};
}

test("globe opens one panel with country and language controls and derived currency", () => {
	for (const [country, language, currency] of [["JP", "ja", "JPY"], ["KR", "ko", "KRW"]]) {
		const picker = renderPicker(language, currency, "ready", {}, country);
		const trigger = nodes(picker.render(true)).find(
			(node) => node.type === "button" && node.props.className === "store-localization-trigger",
		);
		assert.ok(nodes(trigger).some((node) => node.type === "svg" && node.props.className === "localization-globe-icon"));
		assert.match(trigger.props["aria-label"], /country and language/i);
		assert.equal(text(trigger), "");

		picker.state[0] = true;
		const tree = picker.render(true);
		const panel = nodes(tree).find((node) => node.props?.role === "dialog");
		const tabs = nodes(tree).filter((node) => node.props?.role === "tab");
		const selects = nodes(tree).filter((node) => node.type === "PonyoSelect");
		assert.ok(panel);
		assert.equal(tabs.length, 2);
		assert.equal(tabs[0].props["aria-selected"], true);
		assert.equal(tabs[1].props["aria-selected"], false);
		assert.equal(selects.length, 1);
		assert.equal(selects[0].props.value, country);
		assert.deepEqual(
			Array.from(selects[0].props.options, (option) => option.value),
			["JP", "KR"],
		);
		assert.match(text(tree), new RegExp(`Currency follows country: ${currency}`));

		tabs[1].props.onClick();
		const languageTree = picker.render(true);
		const activeLanguageTab = nodes(languageTree).find((node) => node.props?.role === "tab" && node.props["aria-selected"]);
		const languageSelect = nodes(languageTree).find((node) => node.type === "PonyoSelect");
		assert.equal(activeLanguageTab.props.id, "localization-tab-language");
		assert.equal(languageSelect.props.value, language);
	}
});

test("country and language changes call their own preference handlers", () => {
	let selectedCountry;
	let selectedLanguage;
	const picker = renderPicker("ja", "JPY", "ready", {
		setDeliveryCountry: async (country) => { selectedCountry = country; },
		setLanguage: async (language) => { selectedLanguage = language; },
	});

	picker.state[0] = true;
	let selects = nodes(picker.render(true)).filter((node) => node.type === "PonyoSelect");
	selects[0].props.onChange("KR");
	assert.equal(selectedCountry, "KR");
	const languageTab = nodes(picker.render(true)).find((node) => node.props?.role === "tab" && node.props.id === "localization-tab-language");
	languageTab.props.onClick();
	selects = nodes(picker.render(true)).filter((node) => node.type === "PonyoSelect");
	selects[0].props.onChange("ko");
	assert.equal(selectedLanguage, "ko");
});

test("clicking a portaled country or language option does not dismiss the globe panel", () => {
	const picker = readFileSync(new URL("../src/components/layout/localization-picker.tsx", import.meta.url), "utf8");
	const select = readFileSync(new URL("../src/components/ui/ponyo-select.tsx", import.meta.url), "utf8");
	assert.match(picker, /clickedInsideSelect = targetElement\?\.closest\("\[data-ponyo-select-popover\]"\)/);
	assert.match(select, /data-ponyo-select-popover=""/);
	assert.match(picker, /if \(!clickedInsidePicker && !clickedInsideSelect\) setOpen\(false\)/);
});

test("currency conversion recovers after temporary rate API failures", async () => {
	const states = [];
	const refs = [];
	const effects = [];
	let cursor = 0;
	let refCursor = 0;
	let rateRequests = 0;
	let routerRefreshes = 0;
	const translationModules = {
		"@/locales/app-translations": "appTranslations",
		"@/locales/storefront-translations": "storefrontTranslations",
		"@/locales/checkout-translations": "checkoutTranslations",
		"@/locales/contact-translations": "contactTranslations",
		"@/locales/wishlist-translations": "wishlistTranslations",
		"@/locales/auth-translations": "authTranslations",
		"@/locales/order-translations": "orderTranslations",
		"@/locales/account-translations": "accountTranslations",
	};
	const context = {
		exports: {},
		document: { documentElement: { lang: "" } },
		window: { setTimeout: (callback) => { callback(); return 0; } },
		fetch: async (url) => {
			if (String(url).includes("/api/localization/rates")) {
				rateRequests += 1;
				if (rateRequests < 3) return { ok: false };
				return {
					ok: true,
					json: async () => ({ data: { base: "JPY", rates: { KRW: 0.1 } } }),
				};
			}
			return { ok: false };
		},
		require(name) {
			if (name === "react") {
				return {
					createContext: () => ({ Provider: "Provider" }),
					useCallback: (callback) => callback,
					useContext: () => null,
					useEffect: (effect) => effects.push(effect),
					useMemo: (factory) => factory(),
					useRef(initial) {
						const index = refCursor++;
						if (!(index in refs)) refs[index] = { current: initial };
						return refs[index];
					},
					useState(initial) {
						const index = cursor++;
						if (!(index in states)) states[index] = initial;
						return [
							states[index],
							(value) => {
								states[index] = typeof value === "function" ? value(states[index]) : value;
							},
						];
					},
				};
			}
			if (name === "next/navigation") return { useRouter: () => ({ refresh() { routerRefreshes += 1; } }) };
			if (name === "next-intl") return { useTranslations: () => ({ has: () => false, raw: () => undefined }) };
			if (name === "@/lib/localization-options") return options;
			if (name === "@/services/ponyo-api.client") return { PONYO_API_BASE_URL: "" };
			if (name === "react/jsx-runtime") {
				const jsx = (type, props) => ({ type, props });
				return { jsx, jsxs: jsx };
			}
			if (translationModules[name]) return { [translationModules[name]]: {} };
			throw new Error(`Unexpected localization provider import: ${name}`);
		},
	};
	const source = readFileSync(
		new URL("../src/components/layout/localization-provider.tsx", import.meta.url),
		"utf8",
	);
	vm.runInNewContext(
		ts.transpileModule(source, {
			compilerOptions: {
				module: ts.ModuleKind.CommonJS,
				target: ts.ScriptTarget.ES2022,
				jsx: ts.JsxEmit.ReactJSX,
			},
		}).outputText,
		context,
	);
	const render = () => {
		cursor = 0;
		refCursor = 0;
		return context.exports.LocalizationProvider({
			children: null,
			initialLanguage: "en",
			initialCountry: "KR",
		}).props.value;
	};
	const preferences = render();
	assert.equal(routerRefreshes, 0);
	await preferences.refreshRates();
	assert.equal(rateRequests, 3);
	const updated = render();
	assert.equal(updated.convertMajorAmount(1000, "JPY"), 100);
	assert.match(updated.formatPrice(1000, "JPY"), /₩100/);
});

test("delivery country options render flag artwork in the leading badge", () => {
	const state = [true, ""];
	let stateIndex = 0;
	const banner = compile("../src/components/layout/delivery-region-banner.tsx", {
		react: {
			useEffect() {},
			useMemo: (factory) => factory(),
			useState(initial) {
				const index = stateIndex++;
				if (state[index] === undefined) state[index] = initial;
				return [state[index], (value) => { state[index] = value; }];
			},
		},
		"next/link": { default: "a" },
		"@/components/layout/localization-provider": {
			useLocalization: () => ({
				language: "en",
				country: "JP",
				deliveryCountries: options.deliveryCountries,
				deliveryNoticeDismissed: true,
				setDeliveryCountry() {},
				dismissDeliveryNotice() {},
				t: (_key, fallback) => fallback,
			}),
		},
		"@/lib/localization-options": {
			regionName: (_code, _language, fallback) => fallback,
		},
	});
	const tree = banner.DeliveryRegionBanner();
	const countryOptions = nodes(tree).filter(
		(node) => node.type === "button" && node.props.role === "option",
	);
	assert.equal(countryOptions.length, 2);
	for (const option of countryOptions) {
		const badge = nodes(option).find(
			(node) => node.props?.className === "delivery-country-flag",
		);
		assert.ok(nodes(badge).some((node) => node.type === "svg"));
	}
});