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

test("client marks the visible theme toggle option from the active theme", async () => {
  const source = await readFile(new URL("../src/client.ts", import.meta.url), "utf8");

  assert.match(source, /theme\.id === activeTheme \? " theme-option-active" : ""/);
  assert.doesNotMatch(source, /<span class="theme-option">Light<\/span><span class="theme-option theme-option-active">Dark<\/span>/);
});

test("client does not render stacked or tabbed presentation controls", async () => {
  const source = await readFile(new URL("../src/client.ts", import.meta.url), "utf8");

  assert.doesNotMatch(source, /data-action="stacked"/);
  assert.doesNotMatch(source, /data-action="tabbed"/);
  assert.doesNotMatch(source, /presentation/);
});

test("client shell follows the compact app editor design without replacing Pierre diff themes", async () => {
  const source = await readFile(new URL("../src/client.ts", import.meta.url), "utf8");

  assert.match(source, /--page: #050505/);
  assert.match(source, /--panel: #181818/);
  assert.match(source, /max-width: 1200px/);
  assert.match(source, /JetBrains Mono/);
  assert.match(source, /class="app-divider"/);
  assert.match(source, /class="workspace-card"/);
  assert.match(source, /class="theme-toggle"/);
  assert.match(source, /class="editor"/);
  assert.match(source, /escapeHtml\(diff\.repoRoot\)/);
  assert.match(source, /changeSummary\(diff\)/);
  assert.doesNotMatch(source, /class="hero"/);
  assert.doesNotMatch(source, /Diffs <span>by The Pierre Computer Co\.<\/span>/);
  assert.match(source, /new FileDiff\(\{ diffStyle: "unified", theme: theme\.id, themeType: theme\.type \}\)/);
});
