// Reads traces in the Informal Trace Format (https://apalache-mc.org/docs/adr/015adr-trace.html), which
// `quint run --mbt` writes, into JavaScript values that a test can compare with what an implementation reports.

import { canonical } from "./canonical.ts";

/** One step of a model trace: the action taken, the values it picked, and the state it led to. */
export interface Step {
  index: number;
  /** `init` for the first state. */
  action: string;
  /** The values of the `nondet` choices of this step, by name. */
  picks: Record<string, unknown>;
  state: Record<string, unknown>;
}

/** A trace as an ITF document, the JSON that `quint run --mbt` writes: one entry of `states` per step. */
export interface ItfDocument {
  states: Record<string, unknown>[];
  [field: string]: unknown;
}

export interface Trace {
  /** Where the trace came from, for error messages. */
  source: string;
  steps: Step[];
  /**
   * The ITF document the trace was parsed from, with one state per step: `parseTrace(trace.itf, source)` gives the
   * same steps again. Traces built by hand have none.
   */
  itf?: ItfDocument;
}

/** The fields of an ITF state in which `quint run --mbt` writes the action of the step and the values it picked. */
export const ACTION_TAKEN = "mbt::actionTaken";
export const NONDET_PICKS = "mbt::nondetPicks";

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Whether an ITF value is the unit tuple `()`, the payload of a variant that carries no value. */
function isUnit(value: unknown): boolean {
  return isRecord(value) && Array.isArray(value["#tup"]) && value["#tup"].length === 0 && Object.keys(value).length === 1;
}

/**
 * Converts an ITF value into a JavaScript value. The shape depends only on the kind of the Quint value, never on
 * its content:
 * - an integer is a number, or a bigint beyond the safe range;
 * - a list and a tuple are arrays;
 * - a record is a plain object;
 * - a set is a `Set`;
 * - a map is a `Map`, whatever its keys, also when it is empty;
 * - a variant whose payload is the unit tuple is its tag as a string (`"Open"`), any other variant is
 *   `{ tag, value }` (`{ tag: "Some", value: new Set() }`).
 */
export function fromItf(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(fromItf);
  if (!isRecord(value)) return value;
  if (typeof value["#bigint"] === "string") {
    const big = BigInt(value["#bigint"]);
    return big >= BigInt(Number.MIN_SAFE_INTEGER) && big <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(big) : big;
  }
  if (Array.isArray(value["#tup"])) return value["#tup"].map(fromItf);
  if (Array.isArray(value["#set"])) return new Set(value["#set"].map(fromItf));
  if (Array.isArray(value["#map"])) {
    return new Map((value["#map"] as [unknown, unknown][]).map(([key, inner]) => [fromItf(key), fromItf(inner)]));
  }
  if ("#unserializable" in value) throw new Error(`The model state holds a value ITF cannot express: ${String(value["#unserializable"])}`);
  if (typeof value.tag === "string" && "value" in value && Object.keys(value).length === 2) {
    return isUnit(value.value) ? value.tag : { tag: value.tag, value: fromItf(value.value) };
  }
  return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, fromItf(inner)]));
}

/**
 * The name a reader of a test uses for each model variable: the last part of its qualified name, `holder` for
 * `leaseDesign::lease::holder`. Where that part is not unique, as for two instances of one module, a variable keeps as
 * many parts as it takes to tell it apart: `a::count` and `b::count`. A variable whose last part is unique keeps the
 * short name, whatever the other variables are called.
 */
export function variableNames(names: string[]): Map<string, string> {
  const parts = names.map((name) => name.split("::"));
  const suffix = (of: string[], length: number): string => of.slice(-length).join("::");
  const result = new Map<string, string>();
  names.forEach((name, index) => {
    const own = parts[index] ?? [name];
    for (let length = 1; ; length++) {
      const candidate = suffix(own, length);
      const shared = parts.some((other, at) => at !== index && suffix(other, length) === candidate);
      if (!shared || length >= own.length) {
        result.set(name, candidate);
        break;
      }
    }
  });
  return result;
}

export function parseTrace(json: unknown, source: string): Trace {
  if (!isRecord(json) || !Array.isArray(json.states)) throw new Error(`${source} is not an ITF trace`);
  const itf = json as ItfDocument;
  const states = itf.states;
  const variables = Object.keys(states[0] ?? {}).filter((key) => key !== "#meta" && key !== ACTION_TAKEN && key !== NONDET_PICKS);
  const names = variableNames(variables);
  const steps = states.map((raw, index): Step => {
    if (typeof raw[ACTION_TAKEN] !== "string") {
      throw new Error(`${source} has no action names. Generate traces with \`quint run --mbt\`.`);
    }
    // Each pick is an option: `Some(value)` for a choice this step made, `None` for one it did not.
    const picks: Record<string, unknown> = {};
    for (const [name, option] of Object.entries(isRecord(raw[NONDET_PICKS]) ? raw[NONDET_PICKS] : {})) {
      if (isRecord(option) && option.tag === "Some") picks[name] = fromItf(option.value);
    }
    const state = Object.fromEntries(variables.map((name) => [names.get(name) ?? name, fromItf(raw[name])]));
    return { index, action: raw[ACTION_TAKEN], picks, state };
  });
  return { source, steps, itf };
}

function transitionKeys(trace: Trace): string[] {
  const states = trace.steps.map((step) => canonical(step.state));
  return trace.steps.slice(1).map((step, index) => `${states[index]} ${step.action} ${canonical(step.picks)} ${states[index + 1]}`);
}

/**
 * What each trace covers, as numbers that stand for distinct keys: first its initial state, then each transition it
 * takes. Equal states and equal steps get equal numbers, whatever trace they are in. The numbers follow the order of
 * the traces, so they are the same on every run.
 */
function coverageIds(traces: Trace[]): { keys: Int32Array[]; size: number } {
  const number = (ids: Map<string, number>, key: string): number => {
    let found = ids.get(key);
    if (found === undefined) ids.set(key, (found = ids.size));
    return found;
  };
  // A state's number stands for the state in a transition's key, which keeps the keys short.
  const states = new Map<string, number>();
  const ids = new Map<string, number>();
  const keys = traces.map((trace) => {
    const own = trace.steps.map((step) => number(states, canonical(step.state)));
    if (own.length === 0) return new Int32Array(0);
    const steps = trace.steps.slice(1).map((step, at) => `${own[at]} ${step.action} ${canonical(step.picks)} ${own[at + 1]}`);
    return Int32Array.from([`init ${own[0]}`, ...steps], (key) => number(ids, key));
  });
  return { keys, size: ids.size };
}

/** What keeping a trace up to `end` adds: `gain` new keys for `cost` more states to replay. */
interface Choice {
  trace: number;
  gain: number;
  cost: number;
  end: number;
}

/** Whether `a` is the better choice: more new keys per state replayed, then more new keys, then the earlier trace. */
function before(a: Choice, b: Choice): boolean {
  const ratio = a.gain * b.cost - b.gain * a.cost;
  if (ratio !== 0) return ratio > 0;
  if (a.gain !== b.gain) return a.gain > b.gain;
  return a.trace < b.trace;
}

/** A binary heap of choices, the best on top. Node.js has no priority queue of its own. */
class Choices {
  private readonly items: Choice[] = [];

  get size(): number {
    return this.items.length;
  }

  peek(): Choice | undefined {
    return this.items[0];
  }

  push(choice: Choice): void {
    const items = this.items;
    let at = items.push(choice) - 1;
    while (at > 0) {
      const parent = (at - 1) >> 1;
      if (!before(choice, items[parent]!)) break;
      items[at] = items[parent]!;
      at = parent;
    }
    items[at] = choice;
  }

  pop(): Choice | undefined {
    const items = this.items;
    const top = items[0];
    const last = items.pop();
    if (top === undefined || last === undefined || items.length === 0) return top;
    let at = 0;
    for (;;) {
      let child = 2 * at + 1;
      if (child >= items.length) break;
      if (child + 1 < items.length && before(items[child + 1]!, items[child]!)) child++;
      if (!before(items[child]!, last)) break;
      items[at] = items[child]!;
      at = child;
    }
    items[at] = last;
    return top;
  }
}

/** The trace cut to its first `length` steps, its ITF document with it. */
function cut(trace: Trace, length: number): Trace {
  const kept: Trace = { source: trace.source, steps: trace.steps.slice(0, length) };
  if (trace.itf) {
    // A loop index describes the whole trace and has no meaning for a part of it.
    const { loop, ...document } = trace.itf;
    const whole = length >= trace.itf.states.length;
    kept.itf = { ...document, ...(whole && loop !== undefined ? { loop } : {}), states: trace.itf.states.slice(0, length) };
  }
  return kept;
}

/**
 * A small set of the given traces, each cut short where the rest adds nothing, that still reaches every state and takes
 * every transition the given traces do. It is built greedily: it keeps the trace, and the point to cut it at, that
 * adds the most new states and transitions per state a replay visits, and repeats until nothing new is left. A kept
 * trace may later be kept further, when its next steps are the best choice. Then each kept trace is cut after the last
 * step that no other kept trace takes, or dropped. The result is small but not always the smallest, and the same for
 * the same traces in the same order. Each kept trace carries its ITF document, cut to the same steps.
 * Simulate many walks, reduce them, and replay the rest: the code is exercised as widely in a fraction of the time.
 */
export function reduce(traces: Trace[]): Trace[] {
  const { keys, size } = coverageIds(traces);
  const covered = new Uint8Array(size);
  // Marks the keys already counted while one trace is weighed, so that a key a trace takes twice counts once.
  const counted = new Uint32Array(size);
  let weighing = 0;
  // How many keys of each trace are kept, counted from its start. Zero for a trace not kept.
  const kept = new Int32Array(traces.length);

  /** The best point to keep the trace to, beyond what is kept of it, or nothing when the rest adds nothing. */
  const weigh = (trace: number): Choice | undefined => {
    const own = keys[trace]!;
    const start = kept[trace]!;
    weighing++;
    let gain = 0;
    let best: Choice | undefined;
    for (let end = start; end < own.length; end++) {
      const key = own[end]!;
      if (covered[key] || counted[key] === weighing) continue;
      counted[key] = weighing;
      gain++;
      // A key is one state to replay: the initial state for the first key, the state after the step for the others.
      const choice = { trace, gain, cost: end + 1 - start, end: end + 1 };
      if (!best || before(choice, best)) best = choice;
    }
    return best;
  };

  // Lazy greedy choice: covering more keys only lowers what a trace adds per step, so a value computed earlier is an
  // upper bound, and a trace whose value is still current and beats every bound is the best choice.
  const queue = new Choices();
  for (let trace = 0; trace < traces.length; trace++) {
    const choice = weigh(trace);
    if (choice) queue.push(choice);
  }
  const order: number[] = [];
  for (let top = queue.pop(); top; top = queue.pop()) {
    const current = weigh(top.trace);
    if (!current) continue;
    const next = queue.peek();
    if (next && before(next, current)) {
      queue.push(current);
      continue;
    }
    const own = keys[current.trace]!;
    for (let at = kept[current.trace]!; at < current.end; at++) covered[own[at]!] = 1;
    if (kept[current.trace] === 0) order.push(current.trace);
    kept[current.trace] = current.end;
    const further = weigh(current.trace);
    if (further) queue.push(further);
  }

  // A trace kept early may take nothing that the traces kept after it do not take as well. Going back through the
  // kept traces, cut each after the last key that no other kept trace takes, and drop it when there is none.
  const takers = new Uint32Array(size);
  const marked = new Uint32Array(size);
  let marking = 0;
  /**
   * Calls `visit` with each key among `own[from]` to `own[to - 1]` that `own[0]` to `own[from - 1]` lack, once, at
   * the position where the trace first takes it.
   */
  const distinct = (own: Int32Array, from: number, to: number, visit: (key: number, at: number) => void): void => {
    marking++;
    for (let at = 0; at < to; at++) {
      const key = own[at]!;
      if (marked[key] === marking) continue;
      marked[key] = marking;
      if (at >= from) visit(key, at);
    }
  };
  for (const trace of order) distinct(keys[trace]!, 0, kept[trace]!, (key) => takers[key]!++);
  for (const trace of [...order].reverse()) {
    const own = keys[trace]!;
    let last = -1;
    distinct(own, 0, kept[trace]!, (key, at) => {
      if (takers[key] === 1) last = at;
    });
    distinct(own, last + 1, kept[trace]!, (key) => takers[key]!--);
    kept[trace] = last + 1;
  }
  return order.filter((trace) => kept[trace]! > 0).map((trace) => cut(traces[trace]!, kept[trace]!));
}

export interface Coverage {
  /** Distinct model states the traces visit. */
  states: number;
  /** Distinct steps: a state, an action with its picks, and the state it leads to. */
  transitions: number;
  /** How often each action was taken. */
  actions: Record<string, number>;
}

/**
 * What a set of traces exercises. Compare `states` and `transitions` with the numbers of an exhaustive check
 * (`verify`) to see whether the traces reach every state and take every step of the model.
 */
export function coverage(traces: Trace[]): Coverage {
  const states = new Set<string>();
  const transitions = new Set<string>();
  const actions: Record<string, number> = {};
  for (const trace of traces) {
    for (const step of trace.steps) states.add(canonical(step.state));
    for (const key of transitionKeys(trace)) transitions.add(key);
    for (const step of trace.steps.slice(1)) actions[step.action] = (actions[step.action] ?? 0) + 1;
  }
  return { states: states.size, transitions: transitions.size, actions };
}
