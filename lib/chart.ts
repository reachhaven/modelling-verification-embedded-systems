import type { Trace } from "./itf.ts";
import { tableCell } from "./markdown.ts";

export interface ChartOptions {
  /**
   * The words a reader sees for a model state. States with the same label are drawn as one.
   * Defaults to every variable with its value as a reader writes it, such as `hold = Held(1), seen = {1, 2}`.
   */
  label?: (state: Record<string, any>) => string;
  /** Model actions to leave out of the chart, for example a command that is refused. */
  hide?: (action: string, picks: Record<string, any>) => boolean;
}

interface Edge {
  from: string;
  to: string;
  action: string;
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const numeric = (value: unknown): value is number | bigint => typeof value === "number" || typeof value === "bigint";

/** A reader's order for the elements of a set or the keys of a map: numbers by size, other values by their text. */
function byValue(a: unknown, b: unknown): number {
  if (numeric(a) && numeric(b)) return a < b ? -1 : a > b ? 1 : 0;
  return compare(readable(a), readable(b));
}

/**
 * A model value as a reader writes it, from the shape `fromItf` gives it: a variant as `Held(1)`, a variant without a
 * value as its name, a set as `{a, b}`, a map as `{a: 1, b: 2}`, a record as `{balance: 1, frozen: true}`, a list or
 * a tuple as `[1, 2]`, a string without quotes. Elements, keys and fields are sorted, so equal values read the same.
 */
export function readable(value: unknown): string {
  if (value instanceof Set) return `{${[...value].sort(byValue).map(readable).join(", ")}}`;
  if (value instanceof Map) {
    return `{${[...value].sort(([a], [b]) => byValue(a, b)).map(([key, inner]) => `${readable(key)}: ${readable(inner)}`).join(", ")}}`;
  }
  if (Array.isArray(value)) return `[${value.map(readable).join(", ")}]`;
  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    const fields = Object.keys(record);
    if (fields.length === 2 && typeof record.tag === "string" && "value" in record) return `${record.tag}(${readable(record.value)})`;
    return `{${fields.sort(compare).map((field) => `${field}: ${readable(record[field])}`).join(", ")}}`;
  }
  return String(value);
}

/**
 * A label that shows the named state variables, or all of them, each as `name = value` with the value as `readable`
 * writes it. `mves-check chart --vars a,b` uses `variablesLabel(["a", "b"])`, so a test that passes this label to
 * `stateChart` and `transitionTable` draws the chart the command draws.
 */
export function variablesLabel(names?: string[]): (state: Record<string, any>) => string {
  return (state) => (names ?? Object.keys(state)).map((name) => `${name} = ${readable(state[name])}`).join(", ");
}

function edges(traces: Trace[], options: ChartOptions): { initial: string[]; labels: string[]; edges: Edge[] } {
  const label = options.label ?? variablesLabel();
  const labels = new Set<string>();
  const initial = new Set<string>();
  const seen = new Map<string, Edge>();
  for (const trace of traces) {
    let before: string | undefined;
    for (const step of trace.steps) {
      const after = label(step.state);
      labels.add(after);
      if (before === undefined) initial.add(after);
      else if (before !== after && !options.hide?.(step.action, step.picks)) {
        seen.set(`${before}\n${step.action}\n${after}`, { from: before, to: after, action: step.action });
      }
      before = after;
    }
  }
  // A fixed order, so the same model gives the same text whatever order the traces came in.
  const order = (a: Edge, b: Edge): number => compare(a.from, b.from) || compare(a.action, b.action) || compare(a.to, b.to);
  const first = [...initial].sort(compare);
  const rest = [...labels].filter((label) => !initial.has(label)).sort(compare);
  return { initial: first, labels: [...first, ...rest], edges: [...seen.values()].sort(order) };
}

/**
 * Text for a Mermaid label. A line break becomes a space, and each character Mermaid would read as syntax becomes
 * Mermaid's entity code for it: `#35;` for `#`, `#59;` for `;`, `#58;` for `:`, `#60;` and `#62;` for `<` and `>`,
 * `#34;` and `#39;` for quotes, `#38;` for `&`. The reader sees the characters themselves.
 */
function mermaidText(value: string): string {
  return value.replace(/\r\n|\r|\n/g, " ").replace(/[#;:<>"'&]/g, (character) => `#${character.codePointAt(0)};`);
}

/**
 * A Mermaid state diagram of what the traces show: one box per label, one arrow per action between two labels.
 * Steps that stay within a label are not drawn. The chart is complete when the traces cover every transition of the model.
 */
export function stateChart(traces: Trace[], options: ChartOptions = {}): string {
  const graph = edges(traces, options);
  const ids = new Map(graph.labels.map((label, index) => [label, `s${index}`]));
  const arrows = new Map<string, string[]>();
  for (const edge of graph.edges) {
    const key = `${ids.get(edge.from)} --> ${ids.get(edge.to)}`;
    arrows.set(key, [...(arrows.get(key) ?? []), edge.action]);
  }
  return [
    "stateDiagram-v2",
    ...graph.labels.map((label) => `    ${ids.get(label)}: ${mermaidText(label)}`),
    ...graph.initial.map((label) => `    [*] --> ${ids.get(label)}`),
    ...[...arrows].map(([arrow, actions]) => `    ${arrow}: ${mermaidText(actions.join(", "))}`),
  ].join("\n");
}

/** The same transitions as a Markdown table, for readers and tools that do not draw diagrams. */
export function transitionTable(traces: Trace[], options: ChartOptions = {}): string {
  return [
    "| From | Action | To |",
    "| --- | --- | --- |",
    ...edges(traces, options).edges.map((edge) => `| ${tableCell(edge.from)} | ${tableCell(edge.action)} | ${tableCell(edge.to)} |`),
  ].join("\n");
}
