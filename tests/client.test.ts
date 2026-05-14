import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

test("client injects Pierre diff core styles into rendered diff shadow roots", async () => {
  const source = await readFile(new URL("../src/client.ts", import.meta.url), "utf8");

  assert.match(source, /wrapCoreCSS/);
  assert.match(source, /shadowRoot\.prepend\(style\)/);
});

test("client renders a persisted theme selector with available themes", async () => {
  const source = await readFile(new URL("../src/client.ts", import.meta.url), "utf8");

  assert.match(source, /const themes = \[/);
  assert.match(source, /pierre-dark/);
  assert.match(source, /pierre-light/);
  assert.match(source, /data-action="theme"/);
  assert.match(source, /theme: theme\.id/);
  assert.match(source, /themeType: theme\.type/);
  assert.match(source, /localStorage\.setItem\("diffsee-theme"/);
  assert.match(source, /document\.documentElement\.dataset\.theme/);
});
