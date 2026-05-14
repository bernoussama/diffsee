#!/usr/bin/env node
import { spawn } from "node:child_process";
import { resolve } from "node:path";

import { collectDiff, type DiffMode, getRepoStatus } from "./git.js";
import { startServer } from "./server.js";

export type CliOptions = {
  host: string;
  port: number;
  open: boolean;
  path: string;
  mode: DiffMode;
};

function readValue(args: string[], index: number, flag: string) {
  const value = args[index + 1];
  if (!value || value.startsWith("--")) {
    throw new Error(`Missing value for ${flag}`);
  }
  return value;
}

export function parseArgs(args: string[]): CliOptions {
  let host = "127.0.0.1";
  let port = 0;
  let open = true;
  let path = process.cwd();
  let staged = false;
  let unstaged = false;

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    switch (arg) {
      case "--host":
        if (args[index + 1] && !args[index + 1].startsWith("--")) {
          host = args[index + 1];
          index += 1;
        } else {
          host = "0.0.0.0";
        }
        break;
      case "--port": {
        const value = Number(readValue(args, index, arg));
        if (!Number.isInteger(value) || value < 0 || value > 65535) {
          throw new Error("--port must be an integer between 0 and 65535");
        }
        port = value;
        index += 1;
        break;
      }
      case "--open":
        open = true;
        break;
      case "--no-open":
        open = false;
        break;
      case "--path":
        path = resolve(readValue(args, index, arg));
        index += 1;
        break;
      case "--staged":
        staged = true;
        break;
      case "--unstaged":
        unstaged = true;
        break;
      case "--help":
      case "-h":
        throw new Error(`Usage: diffsee [--port <number>] [--host [host]] [--open] [--no-open] [--path <dir>] [--staged] [--unstaged]`);
      default:
        throw new Error(`Unknown argument: ${arg}`);
    }
  }

  const mode: DiffMode = staged && !unstaged ? "staged" : unstaged && !staged ? "unstaged" : "combined";
  return { host, port, open, path, mode };
}

async function openBrowser(url: string) {
  const opener = process.platform === "darwin" ? "open" : process.platform === "win32" ? "cmd" : "xdg-open";
  const args = process.platform === "win32" ? ["/c", "start", "", url] : [url];
  const child = spawn(opener, args, { detached: true, stdio: "ignore" });
  child.unref();
}

export async function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  const status = await getRepoStatus(options.path, options.mode);
  const server = await startServer({
    host: options.host,
    port: options.port,
    status,
    collectDiff: () => collectDiff(status, options.mode)
  });

  console.log(`diffsee serving ${status.repoRoot} at ${server.url}`);
  if (options.open) {
    await openBrowser(server.url);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    process.exitCode = 1;
  });
}
