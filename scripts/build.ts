import { chmod } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";


export async function buildProject(outDir = "dist") {
  await build({
    build: {
      emptyOutDir: true,
      minify: true,
      outDir,
      ssr: "src/cli.ts",
      target: "node22",
      rolldownOptions: {
        external: ["@pierre/diffs"],
        output: {
          codeSplitting: false,
          entryFileNames: "cli.js",
          format: "es"
        }
      }
    }
  });

  await build({
    build: {
      emptyOutDir: false,
      lib: {
        entry: "src/client.ts",
        formats: ["es"],
        fileName: () => "client.js"
      },
      minify: true,
      outDir,
      target: "es2022",
      rolldownOptions: {
        output: {
          codeSplitting: false,
          entryFileNames: "[name].js"
        }
      }
    }
  });

  await build({
    build: {
      assetsInlineLimit: 0,
      emptyOutDir: false,
      minify: true,
      outDir,
      target: "es2022",
      rolldownOptions: {
        input: "src/styles.css",
        output: {
          assetFileNames: "[name][extname]",
          codeSplitting: false,
          entryFileNames: "styles.js"
        }
      }
    }
  });

  await chmod(join(outDir, "cli.js"), 0o755);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await buildProject();
}
