import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";

import postcss from "postcss";
import tailwindcss from "@tailwindcss/postcss";

export async function buildStyles() {
  await mkdir("dist", { recursive: true });

  const input = await readFile("src/styles.css", "utf8");
  const result = await postcss([tailwindcss({ optimize: { minify: true } })]).process(input, {
    from: "src/styles.css",
    to: "dist/styles.css"
  });

  await writeFile("dist/styles.css", result.css);
  await copyFile("src/Inter.woff2", "dist/Inter.woff2");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await buildStyles();
}
