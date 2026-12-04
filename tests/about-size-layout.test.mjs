import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const styles = readFileSync(new URL("../src/app/theme-parity-polish.css", import.meta.url), "utf8");

test("the About size grid keeps Giant beside Large on mobile", () => {
  assert.match(styles, /\.about-size-grid\s*\{\s*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
  assert.doesNotMatch(styles, /\.about-size-grid a:last-child\s*\{\s*grid-column:\s*1\s*\/\s*-1;/);
});
