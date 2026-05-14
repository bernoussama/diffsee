import assert from "node:assert/strict";
import { test } from "node:test";

import { parseArgs } from "../src/cli.js";

test("parseArgs defaults to combined mode, current path, random port, and open browser", () => {
  const options = parseArgs([]);

  assert.equal(options.mode, "combined");
  assert.equal(options.path, process.cwd());
  assert.equal(options.port, 0);
  assert.equal(options.host, "127.0.0.1");
  assert.equal(options.open, true);
});

test("parseArgs supports staged-only and no-open flags", () => {
  const options = parseArgs(["--staged", "--no-open", "--path", "/tmp/example", "--port", "4321"]);

  assert.equal(options.mode, "staged");
  assert.equal(options.open, false);
  assert.equal(options.path, "/tmp/example");
  assert.equal(options.port, 4321);
});

test("parseArgs exposes the server on the local network with --host", () => {
  const options = parseArgs(["--host"]);

  assert.equal(options.host, "0.0.0.0");
});

test("parseArgs accepts an explicit host value", () => {
  const options = parseArgs(["--host", "localhost"]);

  assert.equal(options.host, "localhost");
});

test("parseArgs supports unstaged-only mode", () => {
  const options = parseArgs(["--unstaged"]);

  assert.equal(options.mode, "unstaged");
});
