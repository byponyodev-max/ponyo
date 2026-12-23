import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(
	new URL("../src/components/layout/cookie-consent-banner.tsx", import.meta.url),
	"utf8",
);
const styles = readFileSync(
	new URL("../src/app/theme-parity-polish.css", import.meta.url),
	"utf8",
);
const state = [];
let stateIndex = 0;
const context = {
	exports: {},
	window: {
		setTimeout(callback) {
			callback();
			return 1;
		},
	},
	require(name) {
		if (name === "next/image") return { __esModule: true, default: "Image" };
		if (name === "react") {
			return {
				useEffect() {},
				useRef: (current) => ({ current }),
				useState(initial) {
					const index = stateIndex++;
					if (state[index] === undefined) state[index] = initial;
					return [state[index], (value) => { state[index] = value; }];
				},
			};
		}
		if (name === "react/jsx-runtime") {
			const jsx = (type, props) => ({ type, props });
			return { jsx, jsxs: jsx };
		}
		if (name === "@/components/layout/localization-provider") {
			return { useLocalization: () => ({ t: (_key, fallback) => fallback }) };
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

const nodes = (node) => {
	if (!node || typeof node !== "object") return [];
	if (Array.isArray(node)) return node.flatMap(nodes);
	return [
		...(node.type ? [node] : []),
		...(typeof node.type === "function" ? nodes(node.type(node.props)) : []),
		...nodes(node.props?.children),
	];
};

test("cookie notice is non-modal and its close button dismisses it", () => {
	state[3] = true;
	stateIndex = 0;
	const banner = context.exports.CookieConsentBanner({ initialConsent: null });
	const closeButton = nodes(banner).find(
		(node) => node.type === "button" && node.props.className === "cookie-consent-close",
	);

	assert.ok(closeButton);
	assert.equal(banner.props.children.props.role, "region");
	assert.doesNotMatch(source, /aria-modal="true"|document\.body\.style\.overflow|trapTabKey/);
	assert.doesNotMatch(source, /document\.body\.style\.paddingBottom|ResizeObserver|mobileTabBar/);
	closeButton.props.onClick();
	stateIndex = 0;
	assert.equal(context.exports.CookieConsentBanner({ initialConsent: null }), null);
});

test("cookie notice docks at the bottom without a backdrop or rounded corners", () => {
	const dockStyles = styles.slice(styles.lastIndexOf(".cookie-consent-layer {"));
	assert.match(dockStyles, /inset:\s*auto 0 0/);
	assert.match(dockStyles, /background:\s*transparent/);
	assert.match(dockStyles, /min-height:\s*84px/);
	assert.match(dockStyles, /border-top:\s*3px solid var\(--color-tangerine\)/);
	assert.match(dockStyles, /background:\s*linear-gradient\(110deg, #fff4ea, #fffaf5 72%, #ffede2\)/);
	assert.match(dockStyles, /box-shadow:\s*0 -8px 24px/);
	assert.match(dockStyles, /border-radius:\s*0/);
	assert.doesNotMatch(source, /document\.body\.style\.paddingBottom/);
	assert.match(dockStyles, /\.cookie-consent-actions button\s*\{[^}]*border-radius:\s*999px/s);
	assert.match(dockStyles, /\.cookie-consent-actions button\s*\{[^}]*min-width:\s*96px;[^}]*min-height:\s*48px;/);
	assert.match(dockStyles, /\.cookie-consent-copy\s*\{[^}]*padding-right:\s*52px;/);
	assert.match(dockStyles, /@media \(max-width: 767px\)[\s\S]*?\.cookie-consent-actions\s*\{[^}]*position:\s*static;[^}]*justify-content:\s*center;[^}]*padding-inline:\s*0;/);
	assert.match(dockStyles, /\.cookie-consent-actions button:not\(\.cookie-consent-close\)\s*\{[^}]*flex:\s*1 1 0;[^}]*min-height:\s*46px;/);
	assert.match(dockStyles, /\.cookie-consent-actions \.cookie-consent-close\s*\{[^}]*position:\s*absolute;[^}]*top:\s*10px;[^}]*right:\s*12px;/);
	assert.match(dockStyles, /\.cookie-consent-mark\s*\{[^}]*width:\s*58px/);
	assert.match(dockStyles, /\.cookie-consent-mark-image\s*\{[^}]*width:\s*48px/);
	assert.match(dockStyles, /translateY\(100%\)/);
	assert.match(source, /className="cookie-consent-mark"/);
	assert.match(source, /src="\/ponyo-jellyfish\.png"/);
});
