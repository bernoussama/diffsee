import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

test("container styles keep content within bounds", async () => {
  const clientSource = await readFile(new URL("../src/client.ts", import.meta.url), "utf8");
  const containerRule = clientSource.match(/\.container \{ (?<rule>[^}]+) \}/)?.groups?.rule ?? "";

  assert.match(containerRule, /width: 100%/);
  assert.match(containerRule, /max-width: 1200px/);
  assert.match(containerRule, /min-width: 0/);
  assert.match(containerRule, /overflow: hidden/);
  assert.match(containerRule, /overflow-wrap: anywhere/);
});
