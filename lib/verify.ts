import { writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { readable } from "./chart.ts";
import { ACTION_TAKEN, NONDET_PICKS, fromItf, isRecord, parseTrace } from "./itf.ts";
import { describe, failure, freePort, parseErrorText, readJson, runQuint, withTempDir } from "./quint.ts";
import type { Declared, ParseError, SpecInfo } from "./quint.ts";

/**
 * One state of a counterexample, for reading, not for parsing. TLC's values are written as TLC prints them, with the
 * model's variants written as Quint writes them: `Busy("a")` and `Idle`, not `[Busy |-> "a"]` and
 * `[Idle |-> [tag |-> "UNIT"]]`. Veil's values are written as `readable` writes them: `Busy(a)` and `Idle`.
 */
export interface CounterexampleStep {
  /**
   * The action that led here, or `init`, or `stuttering` for a state that repeats for ever, or `back to state N` where
   * the behaviour returns to an earlier state for ever. TLC names the action that made the step, with its arguments:
   * `setSpeed("ann", Fast)`. Veil names the action as `quint run --mbt` records it, the first action entered after
   * the step's last choice among the alternatives of an `any`, or `step` where it makes no such choice, and adds what
   * the step's `nondet`s picked, by name, as `readable` writes it: `openInner`, or `step(s = Fast, who = bob)` for a
   * `step` that picks `s` and `who` and then calls `setSpeed(who, s)`. Where Veil names no action, in a counterexample
   * to a temporal property, with a Quint without `quint verify --mbt`, or for a model that Quint checks without it
   * (see `VerifyOptions.backend`), each step after the first is `step`, the action of the module that every step takes.
   */
  action: string;
  /** Each variable's value. */
  state: Record<string, string>;
}

/** The model checker that `verify` runs through Quint. */
export type Backend = "tlc" | "veil";

export interface Verdict {
  name: string;
  kind: "invariant" | "temporal" | "observation";
  /** An invariant or temporal property holds in every behaviour. An observation holds when some reachable state shows it. */
  holds: boolean;
  doc?: string;
  /** For a violated invariant or temporal property: the behaviour that breaks it. */
  counterexample?: CounterexampleStep[];
}

export interface Verification {
  spec: string;
  main: string;
  /** True when every checked property holds and every observation was reached. */
  ok: boolean;
  /** Distinct reachable states. Present when the whole state space was explored. */
  states?: number;
  /**
   * Steps out of reachable states, one per enabled action instance. TLC counts a step once more for each further
   * disjunct of its guard that holds, so it can count more than Veil. Present when the whole state space was explored.
   */
  transitions?: number;
  /** Length of the longest shortest path from the initial state, counted in states as TLC with one worker counts it. */
  depth?: number;
  verdicts: Verdict[];
}

export interface VerifyOptions {
  /** The module to check. Defaults to the module named like the file. */
  main?: string;
  /** Invariants to check. Defaults to every `invariant` the module declares. */
  invariants?: string[];
  /** Temporal properties to check. Defaults to none, because each needs its own run of the model checker. */
  temporal?: string[];
  /**
   * Whether to search for a state that shows each declared `observation`. Defaults to true. Quint searches the
   * observations of the module itself in one run; an observation of a named instance (`a::name`) takes a run of its own.
   */
  observations?: boolean;
  /**
   * The model checker. Defaults to `tlc`, which needs Java 21 or later. `veil` runs Veil's model checker, which Quint
   * installs in `~/.quint/veil` at its first use, on Linux and macOS only. Veil reports no numbers for a run of a
   * temporal property alone, and names no action in a counterexample to one. Quint 0.35.0 also leaves out the
   * transitions, the depth and the action names of the other runs. The release 0.35.0-haven.4 of the fork
   * reachhaven/quint reports them, except the action names of a model whose `init` or `step` reaches a `nondet` of a
   * polymorphic type, such as `nondet picked = choices.oneOf()` in an action `tick(choices)` whose parameter has no type.
   */
  backend?: Backend;
}

/** What one run of the model checker found. */
export interface Report {
  violated: boolean;
  states?: number;
  transitions?: number;
  depth?: number;
  counterexample: CounterexampleStep[];
}

/** A run of the model checker: what it found, and which of the module's own observations it reached. */
type Run = Report & { reached: string[] };

/**
 * Walks a value as TLC prints it and calls `visit` with the index and the nesting depth of each character outside a
 * string. Strings, records, tuples, sets and functions nest; finding where one ends takes only the brackets and the
 * strings, not a parser for TLC's values. A `visit` that returns true ends the walk.
 */
function scan(text: string, from: number, visit: (index: number, depth: number) => boolean | void): void {
  let depth = 0;
  let quoted = false;
  for (let index = from; index < text.length; index++) {
    const char = text.charAt(index);
    if (quoted) {
      if (char === "\\") index++;
      else if (char === '"') quoted = false;
    } else if (char === '"') {
      quoted = true;
    } else if (text.startsWith("<<", index) || text.startsWith(">>", index)) {
      depth += char === "<" ? 1 : -1;
      index++;
      if (visit(index, depth)) return;
    } else {
      if ("[({".includes(char)) depth++;
      else if ("])}".includes(char)) depth--;
      if (visit(index, depth)) return;
    }
  }
}

/** Splits the arguments of an action, as TLC prints them, at the commas between them, not at those nested inside one. */
function splitArguments(text: string): string[] {
  const parts: string[] = [];
  let start = 0;
  scan(text, 0, (index, depth) => {
    if (depth === 0 && text.charAt(index) === ",") {
      parts.push(text.slice(start, index));
      start = index + 1;
    }
  });
  return [...parts, text.slice(start)];
}

/** The index of the bracket that closes the one at `start`, or -1 when the text ends first. */
function closing(text: string, start: number): number {
  let end = -1;
  scan(text, start, (index, depth) => {
    if (depth === 0) end = index;
    return depth === 0;
  });
  return end;
}

/**
 * A value as TLC prints it, with each variant of the model as Quint writes it. Quint's sum types arrive in TLC as
 * records of one field: `[Busy |-> "a"]` is the variant `Busy("a")`, and `[Idle |-> [tag |-> "UNIT"]]`, whose value is
 * the unit, is `Idle`. A record of one field counts as a variant when its field is named like a variant of the model,
 * or when its value is the unit. Variants nest, and strings stay as they are.
 */
function simplify(value: string, variants: ReadonlySet<string>): string {
  // TLC writes `[ a |-> 1 ]`, with spaces inside the brackets, where it breaks a value over several lines.
  const opening = /\[\s*(\w+)\s*\|->\s*/y;
  let out = "";
  let copied = 0;
  for (let index = 0; index < value.length; index++) {
    if (value.charAt(index) === '"') {
      // Skip to the closing quote. TLC writes a quote inside a string as \".
      for (index++; index < value.length && value.charAt(index) !== '"'; index++) if (value.charAt(index) === "\\") index++;
      continue;
    }
    opening.lastIndex = index;
    const field = opening.exec(value);
    const end = field ? closing(value, index) : -1;
    if (!field || end === -1) continue;
    const inner = value.slice(index + field[0].length, end).trim();
    const tag = field[1] ?? "";
    const unit = /^\[\s*tag\s*\|->\s*"UNIT"\s*\]$/.test(inner);
    if (!unit && (!variants.has(tag) || splitArguments(inner).length > 1)) continue;
    out += value.slice(copied, index) + (unit ? tag : `${tag}(${simplify(inner, variants)})`);
    copied = end + 1;
    index = end;
  }
  return (out + value.slice(copied)).trim();
}

/** The arguments of an action, each simplified like a state value, with a space after each comma between them. */
function formatArguments(text: string, variants: ReadonlySet<string>): string {
  return splitArguments(text)
    .map((argument) => simplify(argument, variants))
    .join(", ");
}

/**
 * The name the module gives a variable or an action that the model checker calls `native`: `holder` for TLC's
 * `leaseDesign_lease_holder` and for Veil's `leaseDesign::lease::holder`, whose parts TLC joins with `_`.
 */
function shortName(native: string, known: string[], separator = "_"): string {
  const spelled = (name: string): string => name.replaceAll("::", separator);
  const hit = known
    .filter((name) => native === spelled(name) || native.endsWith(separator + spelled(name)))
    .sort((a, b) => b.length - a.length)[0];
  return hit ?? native;
}

/**
 * Reads the parts of TLC's report that this package relies on. Without `variants`, only variants without a value are
 * written as Quint writes them. Exported for its tests.
 */
export function parseTlc(output: string, info: Pick<SpecInfo, "variables" | "actions"> & Partial<Pick<SpecInfo, "variants">>): Report {
  const lines = output.split(/\r?\n/);
  const variables = info.variables.map((entry) => entry.name);
  const actions = info.actions.map((entry) => entry.name);
  const variants = new Set(info.variants ?? []);
  const number = (text: string): number => Number(text.replaceAll(",", ""));

  // TLC prints one summary per run. With observations there are several runs: the first one is the property check.
  const first = lines.findIndex((line) => /states generated, [\d,]+ distinct states found/.test(line) && !line.startsWith("Progress"));
  const head = first === -1 ? lines : lines.slice(0, first + 3);
  const summary = /([\d,]+) states generated, ([\d,]+) distinct states found, ([\d,]+) states left on queue/.exec(lines[first] ?? "");
  // "1 distinct state generated", or "3 states generated, with 2 of them distinct" when initial states coincide.
  // The states generated count every initial state, so the steps are the states generated after them.
  const initial = /Finished computing initial states: ([\d,]+) (?:distinct )?states? generated/.exec(head.join("\n"));
  const depth = /The depth of the complete state graph search is ([\d,]+)/.exec(head.join("\n"));
  const violated = head.some((line) => /^Error: (Invariant .* is violated|Temporal property .* was violated|Temporal properties were violated)/.test(line));
  const complete = summary !== null && number(summary[3] ?? "1") === 0 && !head.some((line) => /^Error: Invariant .* is violated/.test(line));

  const counterexample: CounterexampleStep[] = [];
  // Whether the lines being read are those of a state, and which variable's value is being read.
  // TLC writes `/\ x = 1` for each variable, or `x = 1` when the model has a single variable,
  // and breaks a long value over several indented lines.
  let reading = false;
  let open: string | undefined;
  for (const line of head) {
    const header = /^State \d+: (?:<(.+?)(?:\((.*)\))? line \d+.*>|<Initial predicate>|(Stuttering))\s*$/.exec(line);
    // An invariant that is false at the start: TLC prints that state without a header.
    const initialState = /^Error: Invariant .* is violated by the initial state:/.test(line);
    const back = /^Back to state (\d+)/.exec(line);
    const assignment = /^(?:\/\\ )?(\w+) = (.*)$/.exec(line);
    const current = counterexample.at(-1);
    if (header || initialState) {
      const [, action, args, stuttering] = header ?? [];
      const name = stuttering ? "stuttering" : action ? shortName(action, actions) + (args ? `(${formatArguments(args, variants)})` : "") : "init";
      counterexample.push({ action: name, state: {} });
      [reading, open] = [true, undefined];
    } else if (back) {
      counterexample.push({ action: `back to state ${back[1]}`, state: {} });
      [reading, open] = [false, undefined];
    } else if (reading && assignment && current) {
      open = shortName(assignment[1] ?? "", variables);
      current.state[open] = simplify(assignment[2] ?? "", variants);
    } else if (reading && open && current && /^\s+\S/.test(line)) {
      current.state[open] = simplify(`${current.state[open]} ${line.trim()}`, variants);
    } else {
      [reading, open] = [false, undefined];
    }
  }

  return {
    violated,
    ...(complete && summary ? { states: number(summary[2] ?? "0") } : {}),
    ...(complete && summary && initial ? { transitions: number(summary[1] ?? "0") - number(initial[1] ?? "0") } : {}),
    ...(complete && depth ? { depth: number(depth[1] ?? "0") } : {}),
    counterexample: violated ? counterexample : [],
  };
}

/** Quint's words for why a run gave no verdict: its message, and each error with the place it refers to. */
function reason(result: Record<string, unknown>): string {
  const errors = Array.isArray(result.errors) ? result.errors : [];
  const words = [
    result.message,
    ...errors.map((error) =>
      isRecord(error) && typeof error.explanation === "string"
        ? parseErrorText({ explanation: error.explanation, locs: error.locs as ParseError["locs"] })
        : error,
    ),
  ].filter((word): word is string => typeof word === "string" && word !== "");
  return words.length ? words.join("\n") : `Quint reports the status ${JSON.stringify(result.status)}`;
}

/**
 * The steps of Veil's counterexample, an ITF trace. With `quint verify --mbt`, each state names the action that led
 * to it and the values that its `nondet` choices picked, as `quint run --mbt` writes them. Its `loop`, when it has
 * one, is the index of the state that its last state steps back to, for ever.
 */
function veilCounterexample(trace: unknown, info: Pick<SpecInfo, "variables" | "actions">, spec: string): CounterexampleStep[] {
  if (!isRecord(trace) || !Array.isArray(trace.states)) throw new Error(`Veil found a violation in ${spec}, but Quint wrote no counterexample.`);
  const variables = info.variables.map((entry) => entry.name);
  const actions = info.actions.map((entry) => entry.name);
  const named = trace.states.every((state) => isRecord(state) && typeof state[ACTION_TAKEN] === "string") ? parseTrace(trace, spec).steps : [];
  const action = (index: number): string => {
    const step = named[index];
    if (index === 0 || step === undefined) return index === 0 ? "init" : "step";
    const picks = Object.entries(step.picks).map(([name, value]) => `${name} = ${readable(value)}`);
    return shortName(step.action, actions, "::") + (picks.length ? `(${picks.join(", ")})` : "");
  };
  const steps = trace.states.map(
    (state: unknown, index): CounterexampleStep => ({
      action: action(index),
      state: Object.fromEntries(
        Object.entries(isRecord(state) ? state : {})
          .filter(([name]) => name !== "#meta" && name !== ACTION_TAKEN && name !== NONDET_PICKS)
          .map(([name, value]) => [shortName(name, variables, "::"), readable(fromItf(value))]),
      ),
    }),
  );
  return typeof trace.loop === "number" ? [...steps, { action: `back to state ${trace.loop + 1}`, state: {} }] : steps;
}

/** What a run of `quint verify --backend veil` left: its exit code, and the JSON of the files `--out` and `--out-itf` name. */
export interface VeilOutput {
  code: number;
  result: unknown;
  trace: unknown;
}

/**
 * Reads what `quint verify --backend veil` writes: the result that `--out` names and, after a violation, the
 * counterexample that `--out-itf` names. Veil counts the states only where it explored all of them, after a run of
 * invariants and observations without a violation, and a Quint that reports the transitions and the diameter there
 * too. Exported for its tests.
 */
export function parseVeil({ code, result, trace }: VeilOutput, info: Pick<SpecInfo, "variables" | "actions">, spec: string): Run {
  if (!isRecord(result)) throw new Error(`Cannot check ${spec} with Veil: Quint wrote no result.`);
  const violated = result.status === "violation";
  // Quint exits with 1 after a violation, and after a failure. A search for observations that fails after a run
  // without a violation keeps that run's status, "ok", and adds a message.
  if (!violated && (result.status !== "ok" || code !== 0)) throw new Error(`Cannot check ${spec} with Veil: ${reason(result)}`);
  return {
    violated,
    ...(typeof result.exploredStates === "number" ? { states: result.exploredStates } : {}),
    ...(typeof result.exploredTransitions === "number" ? { transitions: result.exploredTransitions } : {}),
    // Veil's diameter counts the steps of the longest shortest path from an initial state, TLC's depth its states.
    ...(typeof result.diameter === "number" ? { depth: result.diameter + 1 } : {}),
    counterexample: violated ? veilCounterexample(trace, info, spec) : [],
    reached: Array.isArray(result.reached) ? result.reached.filter((name): name is string => typeof name === "string") : [],
  };
}

function doc(entries: Declared[], name: string): { doc?: string } {
  const text = entries.find((entry) => entry.name === name)?.doc;
  return text ? { doc: text } : {};
}

/**
 * What a run of `quint verify --observation NAME` says about that observation: reached, not reached, or nothing,
 * when the run failed for another reason.
 */
function observed(name: string, output: string): boolean | undefined {
  for (const line of output.split(/\r?\n/)) {
    if (/^\[observed\] Observed ([\w:]+)[,\s]/.exec(line)?.[1] === name) return true;
    if (/^\[not observed\] No reachable state satisfies ([\w:]+)[\s.]/.exec(line)?.[1] === name) return false;
  }
  return undefined;
}

/** The module's own observations that a run of `quint verify --search-observations` reached, in TLC's output. */
function observedNames(output: string): string[] {
  return output.split(/\r?\n/).flatMap((line) => /^([\w:]+) was observed$/.exec(line)?.[1] ?? []);
}

/** What `verify` needs of one file it checks. */
interface Target {
  file: string;
  spec: string;
  info: SpecInfo;
  /** A temporary directory for the checker's files. */
  dir: string;
}

/** How `verify` runs one backend: the arguments every run of it takes, and one run with more arguments. */
interface Checker {
  args: string[];
  check: (extra: string[]) => Promise<Run>;
}

async function tlc({ file, spec, info, dir }: Target): Promise<Checker> {
  // One worker makes TLC search breadth-first, so a counterexample is a shortest one.
  const config = join(dir, "tlc.json");
  await writeFile(config, JSON.stringify({ workers: 1 }));
  // Quint translates the model through a helper service on a fixed port. A port of our own lets several
  // checks run at once, as test runners do, and running in `dir` keeps the service's files out of the project.
  const endpoint = `localhost:${await freePort()}`;
  const args = ["--main", info.main, "--backend", "tlc", "--tlc-config", config, "--server-endpoint", endpoint];
  return {
    args,
    check: async (extra) => {
      const run = await runQuint(["verify", file, ...args, ...extra], dir);
      const report = parseTlc(run.output, info);
      if (run.code !== 0 && !report.violated) throw failure(`Cannot check ${spec}`, run);
      return { ...report, reached: observedNames(run.output) };
    },
  };
}

async function veil({ file, spec, info, dir }: Target): Promise<Checker> {
  const args = ["--main", info.main, "--backend", "veil"];
  // `--mbt` names the action of each step of a counterexample. Quint 0.35.0 has no such option and refuses it, in the
  // words of the user's locale. Its help lists the options it has, by names that no locale translates.
  let mbt = /^\s*--mbt\b/m.test((await runQuint(["verify", "--help"])).output);
  let runs = 0;
  const check = async (extra: string[]): Promise<Run> => {
    // With `--out`, Quint prints nothing and writes its result into that file, and the counterexample into `--out-itf`.
    runs++;
    const result = join(dir, `result-${runs}.json`);
    const trace = join(dir, `trace-${runs}.itf.json`);
    const run = await runQuint(["verify", file, ...args, ...(mbt ? ["--mbt"] : []), ...extra, "--out", result, "--out-itf", trace], dir);
    const written = await readJson(result);
    if (written === undefined) throw failure(`Cannot check ${spec}`, run);
    // Quint refuses `--mbt`, before Veil starts, for a model whose `init` or `step` reaches a `nondet` of a polymorphic
    // type. That holds for every run of the model, so this run and the later ones check it without the option. Quint
    // writes this refusal itself, in English in every locale, unlike the refusal of an option it does not have.
    if (mbt && isRecord(written) && typeof written.message === "string" && written.message.startsWith("--mbt cannot write the picks of nondet ")) {
      mbt = false;
      return check(extra);
    }
    return parseVeil({ code: run.code, result: written, trace: await readJson(trace) }, info, spec);
  };
  return { args, check };
}

const backends: Record<Backend, (target: Target) => Promise<Checker>> = { tlc, veil };

/**
 * Checks a Quint model exhaustively, through `quint verify`, with TLC or with Veil (see `VerifyOptions.backend`).
 * The verdicts list every requested property: the invariants, then the observations, then the temporal properties.
 * TLC needs Java 21 or later, and its first run downloads the model checker.
 */
export async function verify(spec: string, options: VerifyOptions = {}): Promise<Verification> {
  const file = resolve(spec);
  const info = await describe(file, options.main);
  const invariants = options.invariants ?? info.invariants.map((entry) => entry.name);
  const temporal = options.temporal ?? [];
  const observations = options.observations === false ? [] : info.observations.map((entry) => entry.name);
  // `--search-observations` searches the module's own observations. Quint leaves out those of a named instance
  // (`a::name`), which it checks one per run with `--observation`.
  const qualified = new Set(observations.filter((name) => name.includes("::")));
  const own = observations.filter((name) => !qualified.has(name));

  return withTempDir(async (dir) => {
    const { args, check } = await backends[options.backend ?? "tlc"]({ file, spec, info, dir });
    const search = async (name: string): Promise<boolean> => {
      // Without `--out`, so that Quint prints whether it reached the observation.
      const run = await runQuint(["verify", file, ...args, "--no-invariant", "--observation", name], dir);
      const reached = observed(name, run.output);
      if (reached === undefined) throw failure(`Cannot search ${spec} for the observation ${name}`, run);
      return reached;
    };
    const invariantArgs = (names: string[]): string[] => (names.length ? ["--invariant", names.join(",")] : ["--no-invariant"]);

    const verdicts: Verdict[] = [];
    // The size of the state space, from the first run that explored all of it.
    let states: number | undefined;
    let transitions: number | undefined;
    let depth: number | undefined;
    const measure = (report: Report): void => {
      states ??= report.states;
      transitions ??= report.transitions;
      depth ??= report.depth;
    };
    // The module's own observations that Quint reached.
    let reached: string[] = [];

    // Without invariants and without observations of the module's own, this run would check nothing. It is left out
    // when a temporal property is checked, whose run explores the same states. TLC gives their numbers, unless it
    // stops at a violation first: it checks `always(p)` like an invariant. Veil does not give them. The numbers are
    // then missing, as they are after a violated invariant that no observation run follows.
    if (invariants.length || own.length || !temporal.length) {
      const main = await check([...invariantArgs(invariants), ...(own.length ? ["--search-observations"] : [])]);
      measure(main);
      reached = main.reached;

      if (!main.violated) {
        for (const name of invariants) verdicts.push({ name, kind: "invariant", holds: true, ...doc(info.invariants, name) });
      } else {
        // TLC checks the invariants as one conjunction and stops at the first state that breaks it.
        // Checking each alone names the broken ones and gives each its own counterexample, a shortest one with TLC.
        for (const name of invariants) {
          const report = invariants.length === 1 ? main : await check(invariantArgs([name]));
          verdicts.push({
            name,
            kind: "invariant",
            holds: !report.violated,
            ...doc(info.invariants, name),
            ...(report.violated ? { counterexample: report.counterexample } : {}),
          });
        }
        // Quint searches for observations only after a run without a violation, so they get a run of their own.
        if (own.length) {
          const run = await check(["--no-invariant", "--search-observations"]);
          measure(run);
          reached = run.reached;
        }
      }
    }

    for (const name of observations) {
      const holds = qualified.has(name) ? await search(name) : reached.includes(name);
      verdicts.push({ name, kind: "observation", holds, ...doc(info.observations, name) });
    }

    for (const name of temporal) {
      const report = await check(["--no-invariant", "--temporal", name]);
      measure(report);
      verdicts.push({
        name,
        kind: "temporal",
        holds: !report.violated,
        ...doc(info.temporal, name),
        ...(report.violated ? { counterexample: report.counterexample } : {}),
      });
    }

    return {
      spec,
      main: info.main,
      ok: verdicts.every((verdict) => verdict.holds),
      ...(states !== undefined ? { states } : {}),
      ...(transitions !== undefined ? { transitions } : {}),
      ...(depth !== undefined ? { depth } : {}),
      verdicts,
    };
  });
}

/** A counterexample as a numbered list of steps, in the words of the model. */
export function formatCounterexample(steps: CounterexampleStep[]): string {
  return steps
    .map((step, index) => {
      const state = Object.entries(step.state)
        .map(([name, value]) => `${name} = ${value}`)
        .join(", ");
      return `${index + 1}. ${step.action}${state ? `: ${state}` : ""}`;
    })
    .join("\n");
}
