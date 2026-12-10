import { readFile, writeFile } from "node:fs/promises";
import { tableCell } from "./markdown.ts";
import type { Verification } from "./verify.ts";

/** A line that marks where a generated block begins or ends, of any name. */
const MARKER = /^<!-- mves:(?:begin|end) \S+ -->$/;

/**
 * Replaces the text between the lines `<!-- mves:begin NAME -->` and `<!-- mves:end NAME -->` of a Markdown
 * document. Generated charts and tables live in such blocks, next to the prose a person wrote.
 * A marker counts only when it is a whole line, so a document can mention one in its prose. A document with more than
 * one begin or end line of that name, and content that holds a marker line itself, are errors. The new content takes
 * the document's line endings: CRLF when the document has them, LF otherwise.
 */
export function replaceBlock(markdown: string, name: string, content: string): string {
  const begin = `<!-- mves:begin ${name} -->`;
  const end = `<!-- mves:end ${name} -->`;
  // Splitting at LF keeps the CR of a CRLF document at the end of each line, and joining at LF restores it.
  const lines = markdown.split("\n");
  const at = (marker: string): number[] => lines.flatMap((line, index) => (line.trimEnd() === marker ? [index] : []));
  const starts = at(begin);
  const stops = at(end);
  if (starts.length > 1 || stops.length > 1) {
    throw new Error(`The document has more than one block ${name}. Keep a single pair of the lines\n${begin}\n${end}`);
  }
  const [start] = starts;
  const [stop] = stops;
  if (start === undefined || stop === undefined || stop < start) {
    throw new Error(`The document has no block ${name}. Add the two lines\n${begin}\n${end}`);
  }
  const inserted = content.trim().split(/\r?\n/);
  if (inserted.some((line) => MARKER.test(line.trim()))) {
    throw new Error(`The content for the block ${name} holds a block marker line, which would break the document's blocks.`);
  }
  const cr = markdown.includes("\r\n") ? "\r" : "";
  return [...lines.slice(0, start + 1), ...inserted.map((line) => line + cr), ...lines.slice(stop)].join("\n");
}

/**
 * Brings the generated blocks of a file up to date. With `check`, the file is left alone and a stale block is an
 * error, which lets a test or a CI job fail when documentation no longer matches the model.
 * Returns whether the file was (or would be) changed.
 */
export async function updateDocument(
  file: string,
  blocks: Record<string, string>,
  options: { check?: boolean } = {},
): Promise<boolean> {
  const before = await readFile(file, "utf8");
  let after = before;
  for (const [name, content] of Object.entries(blocks)) after = replaceBlock(after, name, content);
  if (after === before) return false;
  if (options.check) throw new Error(`${file} is out of date with the model. Regenerate it and commit the result.`);
  await writeFile(file, after);
  return true;
}

/** The result of `verify` as a Markdown table: each property, what it means, and whether it holds. */
export function evidenceTable(result: Verification): string {
  const outcome = (kind: string, holds: boolean): string =>
    kind === "observation" ? (holds ? "reached" : "never reached") : holds ? "holds" : "violated";
  const transitions = result.transitions === undefined ? "" : ` and ${result.transitions} transitions`;
  const scope =
    result.states === undefined
      ? `Module \`${result.main}\`.`
      : `Module \`${result.main}\`: ${result.states} reachable states${transitions}, all explored.`;
  return [
    scope,
    "",
    "| Property | Kind | Result | Meaning |",
    "| --- | --- | --- | --- |",
    ...result.verdicts.map(
      (verdict) => `| \`${verdict.name}\` | ${verdict.kind} | ${outcome(verdict.kind, verdict.holds)} | ${tableCell(verdict.doc ?? "")} |`,
    ),
  ].join("\n");
}
