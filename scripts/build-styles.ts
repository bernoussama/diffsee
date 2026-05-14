import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export async function buildStyles() {
  const directory = await mkdtemp(join(tmpdir(), "diffsee-tailwind-"));
  const output = join(directory, "styles.css");

  try {
    await execFileAsync("pnpm", ["exec", "tailwindcss", "-i", "src/styles.css", "-o", output, "--minify"]);
    const css = await readFile(output, "utf8");
    await writeFile("src/generated/styles.ts", `export const css = ${JSON.stringify(css)};\n`);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await buildStyles();
}
