import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { tmpdir } from "node:os";

import { buildProject } from "../scripts/build.js";

test("build tooling uses Vite instead of a direct esbuild dependency", async () => {
  const manifest = JSON.parse(await readFile("package.json", "utf8")) as {
    devDependencies?: Record<string, string>;
  };

  assert.ok(manifest.devDependencies?.vite);
  assert.equal(manifest.devDependencies?.esbuild, undefined);
});

test("Tailwind uses the Vite plugin instead of PostCSS", async () => {
  const manifest = JSON.parse(await readFile("package.json", "utf8")) as {
    devDependencies?: Record<string, string>;
  };

  assert.ok(manifest.devDependencies?.["@tailwindcss/vite"]);
  assert.equal(manifest.devDependencies?.["@tailwindcss/postcss"], undefined);
  assert.equal(manifest.devDependencies?.postcss, undefined);
});

test("build emits the stylesheet and font served by the CLI", async () => {
  const outDir = await mkdtemp(join(tmpdir(), "diffsee-build-"));

  try {
    await buildProject(outDir);

    const stylesheet = await readFile(join(outDir, "styles.css"), "utf8");
    assert.match(stylesheet, /@font-face\{/);
    assert.match(stylesheet, /src:url\(\/?Inter\.woff2\)/);
    assert.doesNotMatch(stylesheet, /data:font\/woff2/);

    const font = await stat(join(outDir, "Inter.woff2"));
    assert.ok(font.size > 0);

    await assert.rejects(stat(join(outDir, "assets")), { code: "ENOENT" });
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
});
