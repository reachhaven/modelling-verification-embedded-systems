import { parse } from "yaml";

/**
 * The YAML frontmatter of a Markdown file: the block between a first line `---` and the next line `---`.
 * Empty when the file has no such block or the block is not a mapping.
 */
export function frontmatter(markdown: string): Record<string, unknown> {
  const lines = markdown.split(/\r?\n/);
  const end = lines.indexOf("---", 1);
  if (lines[0] !== "---" || end === -1) return {};
  const data: unknown = parse(lines.slice(1, end).join("\n"));
  return typeof data === "object" && data !== null && !Array.isArray(data) ? (data as Record<string, unknown>) : {};
}
