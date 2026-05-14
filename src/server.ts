import { readFile } from "node:fs/promises";
import { createServer, type ServerResponse } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";


import type { DiffResponse, RepoStatus } from "./git.js";
import { defaultTheme, defaultViewMode, isTheme, isViewMode, renderApp, renderDiffPage, renderError } from "./view.js";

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

async function readBuiltFile(fileName: string, sourceFallback?: string) {
  try {
    return await readFile(join(distDir, fileName));
  } catch (error) {
    if (!sourceFallback || !(error instanceof Error) || !("code" in error) || error.code !== "ENOENT") {
      throw error;
    }
    return readFile(join(distDir, sourceFallback));
  }
}

function sendJson(response: ServerResponse, statusCode: number, body: unknown) {
  response.writeHead(statusCode, { "content-type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(body));
}

function sendText(response: ServerResponse, statusCode: number, body: string, contentType: string) {
  response.writeHead(statusCode, { "content-type": contentType });
  response.end(body);
}

function sendFile(response: ServerResponse, statusCode: number, body: Buffer, contentType: string) {
  response.writeHead(statusCode, { "content-type": contentType });
  response.end(body);
}

async function htmlShell(diff: DiffResponse, theme: string | null, viewMode: string | null) {
  const rendered = await renderDiffPage(diff, isTheme(theme) ? theme : defaultTheme(), isViewMode(viewMode) ? viewMode : defaultViewMode());
  return `<!doctype html>
<html lang="en" data-theme="${rendered.theme}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="stylesheet" href="/styles.css" />
    <title>diffsee</title>
  </head>
  <body>
    <div id="app">${renderApp(rendered)}</div>
    <script type="module" src="/client.js"></script>
  </body>
</html>`;
}

function parseThemeHeader(header: string | undefined) {
  return header?.match(/(?:^|;\s*)diffsee-theme=([^;]+)/)?.[1] ?? null;
}

function parseViewModeHeader(header: string | undefined) {
  return header?.match(/(?:^|;\s*)diffsee-view-mode=([^;]+)/)?.[1] ?? null;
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
        sendText(response, 200, await htmlShell(await options.collectDiff(), parseThemeHeader(request.headers.cookie), parseViewModeHeader(request.headers.cookie)), "text/html; charset=utf-8");
        return;
      }

      if (url.pathname === "/client.js") {
        const client = await readFile(join(distDir, "client.js"), "utf8");
        sendText(response, 200, client, "text/javascript; charset=utf-8");
        return;
      }

      if (url.pathname === "/styles.css") {
        const stylesheet = await readFile(join(distDir, "styles.css"), "utf8");
        sendText(response, 200, stylesheet, "text/css; charset=utf-8");
        return;
      }

      if (url.pathname === "/Inter.woff2") {
        const font = await readBuiltFile("Inter.woff2", "assets/fonts/Inter.woff2");
        sendFile(response, 200, font, "font/woff2");
        return;
      }

      if (url.pathname === "/api/status") {
        sendJson(response, 200, options.status);
        return;
      }

      if (url.pathname === "/api/diff") {
        const requestedTheme = url.searchParams.get("theme");
        const theme = isTheme(requestedTheme) ? requestedTheme : defaultTheme();
        const requestedViewMode = url.searchParams.get("view");
        const viewMode = isViewMode(requestedViewMode) ? requestedViewMode : defaultViewMode();
        sendJson(response, 200, await renderDiffPage(await options.collectDiff(), theme, viewMode));
        return;
      }

      sendJson(response, 404, { error: "Not found" });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (url.pathname === "/") {
        sendText(response, 500, `<!doctype html><html lang="en"><body><div id="app">${renderError(message)}</div></body></html>`, "text/html; charset=utf-8");
        return;
      }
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
