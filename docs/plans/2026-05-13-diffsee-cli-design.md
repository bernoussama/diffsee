# Diffsee CLI Design

## Goal

Build a TypeScript CLI named `diffsee` that serves a local HTML page showing the current Git diff for a directory. The page renders diffs with `@pierre/diffs` from diffs.com.

The default view should be combined: staged changes plus unstaged changes from the target Git worktree.

## User Experience

Default command:

```sh
diffsee
```

Behavior:

- Resolve the current directory as the target Git worktree.
- Collect staged and unstaged diffs.
- Start a local server on `127.0.0.1` using an available port.
- Open the served page in the default browser unless disabled.
- Show an empty state when there are no changes.

Initial flags:

```text
--port <number>   Port to serve on, default random/free
--host <host>     Host to bind, default 127.0.0.1
--open            Open browser, default true
--no-open         Do not open browser
--path <dir>      Git repo path, default current directory
--staged          Show only staged changes
--unstaged        Show only unstaged changes
```

The default mode is equivalent to `--staged --unstaged`.

## Architecture

Use a small Node HTTP server and a browser client. Avoid a web framework until routing, middleware, or static asset needs justify one.

Core files:

- `src/cli.ts`: parse CLI arguments, resolve the target path, validate Git state, start the server, and optionally open the browser.
- `src/git.ts`: run Git commands and return normalized diff data.
- `src/server.ts`: serve the HTML shell, browser bundle, and JSON API routes.
- `src/client.ts`: fetch diffs and render them with `@pierre/diffs`.

Server routes:

- `GET /`: HTML shell.
- `GET /client.js`: browser bundle.
- `GET /api/diff`: current diff payload.
- `GET /api/status`: repository metadata such as branch, root path, and selected diff mode.

## Diff Collection

Collect staged and unstaged diffs separately, then expose them as separate sections in the UI while keeping them on the same page.

Commands:

```sh
git diff --cached --binary
git diff --binary
```

Use `--cached` instead of `--staged` internally because it is widely supported. Keep `--binary` so binary file changes are represented in the patch when Git can describe them.

API response shape:

```ts
type DiffMode = "combined" | "staged" | "unstaged";

type DiffResponse = {
  mode: DiffMode;
  repoRoot: string;
  branch: string | null;
  stagedPatch: string;
  unstagedPatch: string;
};
```

This avoids merging two patch strings on the server, which can be ambiguous when the same file has both staged and unstaged edits. The UI can present `Staged` and `Unstaged` sections clearly.

## Rendering

Use `@pierre/diffs` in the browser first. The diffs.com docs describe the package as a web diff rendering library with vanilla JavaScript components and support for consuming patch files. Keeping this integration in `src/client.ts` isolates API churn because the docs note the library is in early active development.

Rendering flow:

- Fetch `/api/diff`.
- For each non-empty patch section, parse/render the unified patch with `@pierre/diffs`.
- Render an empty state if both patches are empty.
- Provide a refresh button that re-fetches `/api/diff` without restarting the CLI.

Initial UI should be functional rather than elaborate:

- Header with repository name, branch, and refresh button.
- Toggle for switching between stacked and tabbed diff presentation.
- Stacked mode shows `Staged` and `Unstaged` sections one after another.
- Tabbed mode shows one section at a time with `Staged` and `Unstaged` tabs.
- Clear error panel for Git or rendering failures.

## Error Handling

Handle these cases explicitly:

- Target path does not exist.
- Target path is not inside a Git worktree.
- Git executable is missing.
- Git command exits non-zero.
- Requested port is unavailable.
- Browser rendering fails for a malformed or unsupported patch.

The CLI should print actionable terminal errors. The browser should show API/rendering errors without hiding the rest of the page.

## Build And Dependencies

Use TypeScript with a small bundling setup.

Likely dependencies:

- `@pierre/diffs` for diff rendering.
- `typescript` for type checking.
- `tsx` for local development or scripts.
- `esbuild` or `tsup` for producing CLI and browser bundles.

Avoid adding `express`, `fastify`, `commander`, or UI frameworks in the first version. Node built-ins are enough for argument parsing and HTTP serving at this scope.

## Testing Plan

Add programmatic tests before implementation details harden.

Test areas:

- CLI flag parsing.
- Git command selection for combined, staged-only, and unstaged-only modes.
- Git worktree validation.
- Server route behavior.
- Diff API output for a temporary Git repository with staged and unstaged changes.

Minimum integration scenario:

- Create a temporary Git repo.
- Commit a baseline file.
- Stage one edit.
- Leave a second edit unstaged.
- Assert `/api/diff` returns both `stagedPatch` and `unstagedPatch` in combined mode.

## Implementation Order

1. Add TypeScript build/test scaffolding.
2. Implement CLI argument parsing and Git worktree validation.
3. Implement Git diff collection for combined mode.
4. Implement HTTP server and `/api/diff`.
5. Implement browser client rendering with `@pierre/diffs`.
6. Add empty, error, staged-only, and unstaged-only states.
7. Add integration tests around temporary Git repos.

## Open Decisions

- Whether to add file filters in the first version.
- Whether SSR via `@pierre/diffs/ssr` is worth adding later for faster first paint on large diffs.
