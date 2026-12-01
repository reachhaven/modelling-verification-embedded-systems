import assert from "node:assert/strict";
import { test } from "node:test";
import { frontmatter } from "../src/frontmatter.ts";

test("a chapter's title is read from its YAML frontmatter", () => {
  assert.equal(frontmatter("---\ntitle: 2 · Transition systems\ndescription: Steps.\n---\n# Body\n").title, "2 · Transition systems");
  assert.equal(frontmatter("---\ntitle: 'It''s #1: \"the model\"'\n---\n").title, `It's #1: "the model"`);
  assert.equal(frontmatter('---\ntitle: "Say \\"hi\\""\n---\n').title, 'Say "hi"');
  assert.equal(frontmatter("---\ntitle: >-\n  A title\n  over two lines\n---\n").title, "A title over two lines");
  assert.equal(frontmatter("---\r\ntitle: Written on Windows\r\n---\r\n").title, "Written on Windows");
  assert.equal(frontmatter("---\ndescription: No title.\n---\ntitle: in the body\n").title, undefined, "only the frontmatter counts");
  assert.deepEqual(frontmatter("# No frontmatter\n\ntitle: in the body\n"), {});
});
