import { chmod } from "node:fs/promises";
import { build } from "esbuild";

import { buildStyles } from "./build-styles.js";

await buildStyles();

await build({
  entryPoints: ["src/cli.ts"],
  outfile: "dist/cli.js",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  external: ["@pierre/diffs"]
});

await build({
  entryPoints: ["src/client.ts"],
  outfile: "dist/client.js",
  bundle: true,
  platform: "browser",
  format: "esm",
  target: "es2022"
});

await chmod("dist/cli.js", 0o755);
