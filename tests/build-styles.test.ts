import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import { buildStyles } from "../scripts/build-styles.js";

test("PostCSS config registers Tailwind's PostCSS plugin", async () => {
  const config = await readFile("postcss.config.mjs", "utf8");

  assert.match(config, /plugins:\s*{/);
  assert.match(config, /"@tailwindcss\/postcss":\s*{}/);
});

test("buildStyles compiles Tailwind CSS with PostCSS", async () => {
  await buildStyles();

  const css = await readFile("dist/styles.css", "utf8");

  assert.match(css, /--diffs-font-size:\s*14px/);
  assert.match(css, /\.min-h-screen/);
});
