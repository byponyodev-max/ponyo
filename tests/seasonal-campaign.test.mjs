import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/seasonal-campaign.ts", import.meta.url), "utf8");
const context = { exports: {} };
vm.runInNewContext(
	ts.transpileModule(source, {
		compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
	}).outputText,
	context,
);
const { getSeasonalCampaign } = context.exports;

test("seasonal campaign follows Tokyo season and holiday boundaries", () => {
	const cases = [
		["2025-02-28T14:59:59Z", "winter"],
		["2025-02-28T15:00:00Z", "spring"],
		["2025-05-31T14:59:59Z", "spring"],
		["2025-05-31T15:00:00Z", "summer"],
		["2025-08-31T15:00:00Z", "autumn"],
		["2025-09-30T15:00:00Z", "halloween"],
		["2025-10-31T15:00:00Z", "autumn"],
		["2025-11-30T15:00:00Z", "christmas"],
		["2025-12-25T15:00:00Z", "winter"],
	];

	for (const [timestamp, expected] of cases) {
		assert.equal(getSeasonalCampaign(new Date(timestamp)), expected, timestamp);
	}
});

test("seasonal campaign rejects an invalid date", () => {
	assert.throws(() => getSeasonalCampaign(new Date(Number.NaN)), /valid date is required/);
});

test("seasonal particle themes match each campaign", async () => {
	const particleSource = readFileSync(new URL("../src/lib/seasonal-particles.ts", import.meta.url), "utf8");
	const particleContext = { exports: {} };
	vm.runInNewContext(
		ts.transpileModule(particleSource, {
			compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
		}).outputText,
		particleContext,
	);
	const { getSeasonalParticleRadiusRange, getSeasonalParticleTheme } = particleContext.exports;
	const seasonalShapes = [
		["spring", "bokeh"],
		["spring", "sakura-blossom"],
		["spring", "maple-leaf"],
		["summer", "sun-glint"],
		["autumn", "maple-leaf"],
		["winter", "snowflake"],
		["winter", "ice-crystal"],
		["halloween", "bat"],
		["halloween", "glow"],
		["christmas", "snowflake"],
		["christmas", "star"],
	];

	for (const [season, shape] of seasonalShapes) {
		const theme = getSeasonalParticleTheme(season);
		assert.ok(theme.shapes.includes(shape), `${season} should use ${shape}`);
		assert.ok(theme.colors.length > 0, `${season} should have a seasonal color palette`);
		assert.ok(theme.count.mobile > 0 && theme.count.desktop > 0, `${season} should render on both screen sizes`);
	}

	const springMapleRange = getSeasonalParticleRadiusRange("maple-leaf", "spring");
	const autumnMapleRange = getSeasonalParticleRadiusRange("maple-leaf", "autumn");
	const springBlossomRange = getSeasonalParticleRadiusRange("sakura-blossom", "spring");
	assert.ok(springMapleRange[1] < 7, "spring leaves should stay petite");
	assert.ok(springBlossomRange[1] < 6, "spring blossoms should stay petite");
	assert.ok(autumnMapleRange[0] >= 6, "autumn momiji should remain clearly visible");
	assert.ok(autumnMapleRange[1] <= 10, "autumn momiji should not overwhelm the hero");
	assert.ok(autumnMapleRange[0] > springMapleRange[0], "autumn momiji should be larger than spring leaves");
});
