import assert from "node:assert/strict";
import { test } from "node:test";

import { styles } from "../src/view.js";

test("diff renderer uses a 14px code font", () => {
  const diffRule = styles().match(/\.diff \{ (?<rule>[^}]+) \}/)?.groups?.rule ?? "";

  assert.match(diffRule, /--diffs-font-size: 14px/);
});
