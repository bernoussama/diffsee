import { readFile } from "node:fs/promises";
import { createServer, type ServerResponse } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import type { DiffResponse, RepoStatus } from "./git.js";

export type ServerOptions = {
  host: string;
  port: number;
  status: RepoStatus;
  collectDiff: () => Promise<DiffResponse>;
};

export type RunningServer = {
  url: string;
  close: () => Promise<void>;
};

const distDir = dirname(fileURLToPath(import.meta.url));
const preferredAutoPort = 42069;

function sendJson(response: ServerResponse, statusCode: number, body: unknown) {
  response.writeHead(statusCode, { "content-type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(body));
}

function sendText(response: ServerResponse, statusCode: number, body: string, contentType: string) {
  response.writeHead(statusCode, { "content-type": contentType });
  response.end(body);
}

function htmlShell() {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>diffsee</title>
    <style>
      body { margin: 0; font-family: ui-sans-serif, system-ui, sans-serif; background: #0f1115; color: #eef2f7; }
      button { font: inherit; }
      #app { min-height: 100vh; }
    </style>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/client.js"></script>
  </body>
</html>`;
}

export async function startServer(options: ServerOptions): Promise<RunningServer> {
  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? "/", `http://${options.host}`);

    try {
      if (request.method !== "GET") {
        sendJson(response, 405, { error: "Method not allowed" });
        return;
      }

      if (url.pathname === "/") {
        sendText(response, 200, htmlShell(), "text/html; charset=utf-8");
        return;
      }

      if (url.pathname === "/client.js") {
        const client = await readFile(join(distDir, "client.js"), "utf8");
        sendText(response, 200, client, "text/javascript; charset=utf-8");
        return;
      }

      if (url.pathname === "/api/status") {
        sendJson(response, 200, options.status);
        return;
      }

      if (url.pathname === "/api/diff") {
        sendJson(response, 200, await options.collectDiff());
        return;
      }

      sendJson(response, 404, { error: "Not found" });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      sendJson(response, 500, { error: message });
    }
  });

  const listen = (port: number) =>
    new Promise<void>((resolveListen, rejectListen) => {
      server.once("error", rejectListen);
      server.listen(port, options.host, () => {
        server.off("error", rejectListen);
        resolveListen();
      });
    });

  try {
    await listen(options.port === 0 ? preferredAutoPort : options.port);
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
    if (options.port !== 0 || code !== "EADDRINUSE") {
      throw error;
    }
    await listen(0);
  }

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Unable to determine server address");
  }

  return {
    url: `http://${options.host}:${address.port}`,
    close: () => new Promise((resolveClose, rejectClose) => server.close((error) => (error ? rejectClose(error) : resolveClose())))
  };
}
