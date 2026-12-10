#!/usr/bin/env node
import { cp, mkdir, readFile, rm, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { stateChart, transitionTable, variablesLabel } from "./chart.ts";
import { evidenceTable, replaceBlock, updateDocument } from "./docs.ts";
import { coverage, variableNames } from "./itf.ts";
import { describe } from "./quint.ts";
import type { SpecInfo } from "./quint.ts";
import { simulate } from "./simulate.ts";
import { formatCounterexample, verify } from "./verify.ts";
import type { Backend, VerifyOptions } from "./verify.ts";

const help = `mves-check <command>

  verify <spec.qnt> [--main M] [--temporal a,b] [--expect-violation NAME] [--backend tlc|veil]
                    [--file doc.md] [--check]
      Check every invariant and observation of the model exhaustively, and print the property table and a
      counterexample for each violated property. The model checker is TLC (needs Java 21 or later), or with
      --backend veil, Veil's (Linux and macOS; Quint installs it at the first use, which takes minutes).
      With Quint 0.35.0, Veil reports no transitions and no action names.
      With --expect-violation, check only that invariant or temporal property, and succeed only if it is violated.
      With --file, also write the property table into the block "properties" of that Markdown file.
      With --check, change nothing and fail if the file is out of date.

  chart <spec.qnt> [--main M] [--vars a,b] [--traces N] [--max-steps N] [--seed N]
                   [--file doc.md] [--check]
      Print a Mermaid state diagram and a transition table of the model's random walks, seen through the listed
      variables (all of them by default). The walks ignore the model's invariants, violated or not.
      With --file, write them into the blocks "chart" and "transitions" of that Markdown file.
      With --check, change nothing and fail if the file is out of date.

  init <directory>
      Copy the airlock starter (model, code, test) into a new directory.

  install-skill <agents|claude> [--force]
      Copy the model-workflows skill into .agents/skills or .claude/skills of the current project.

Exit codes:
  0   The command did its work. For verify: every property holds and every observation is reached,
      or, with --expect-violation, the named property is violated.
  1   For verify: a property is violated or an observation is never reached,
      or, with --expect-violation, the named property holds.
  2   An error: a mistake in the arguments, a missing file, a failure of Quint, Java or Veil, or, with --check,
      a document that is out of date. Then the exit code says nothing about the properties.
`;

/** Each command, with what its argument is. */
const commands = new Map([
  ["verify", "a model file"],
  ["chart", "a model file"],
  ["init", "a directory"],
  ["install-skill", "agents or claude"],
]);

const packaged = (path: string): string => fileURLToPath(new URL(`../${path}`, import.meta.url));
const exists = (path: string): Promise<boolean> => stat(path).then(() => true, () => false);
const list = (value: string | undefined): string[] => (value ? value.split(",").map((item) => item.trim()).filter(Boolean) : []);

/** The value of a numeric option, which must be a positive integer when given. */
function positiveInteger(option: string, value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new Error(`--${option} must be a positive integer, not "${value}".`);
  }
  return Number(value);
}

/** The model checker that `--backend` names, if given. */
function backend(value: string | undefined): { backend?: Backend } {
  if (value === undefined) return {};
  if (value !== "tlc" && value !== "veil") throw new Error(`--backend must be tlc or veil, not "${value}".`);
  return { backend: value };
}

/** Fails unless each name is a variable of the module, by the name a trace gives it. */
function checkVariables(info: SpecInfo, names: string[]): void {
  const known = [...variableNames(info.variables.map((entry) => entry.name)).values()];
  const unknown = names.filter((name) => !known.includes(name));
  if (unknown.length) {
    const what = unknown.length === 1 ? "is not a variable" : "are not variables";
    throw new Error(`--vars: ${unknown.join(", ")} ${what} of ${info.main}. Its variables are: ${known.join(", ")}.`);
  }
}

/**
 * The file named by `--file`, after making sure it holds the blocks, so that a mistake ends the command before the
 * model checker or the simulator runs. Nothing without `--file`, where `--check` is a mistake.
 */
async function documentFile(file: string | undefined, check: boolean | undefined, names: string[]): Promise<string | undefined> {
  if (file === undefined) {
    if (check) throw new Error("--check needs --file: it checks the blocks of that file.");
    return undefined;
  }
  const text = await readFile(file, "utf8");
  for (const name of names) {
    try {
      replaceBlock(text, name, "");
    } catch (error) {
      throw new Error(`${file}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return file;
}

/** Writes generated blocks into a Markdown file, or with `check` fails if they are out of date, and says which. */
async function writeBlocks(file: string, blocks: Record<string, string>, check: boolean): Promise<void> {
  const changed = await updateDocument(file, blocks, { check });
  console.error(changed ? `Updated ${file}.` : `${file} is up to date.`);
}

/** The options of `verify` for `--expect-violation NAME`: that property alone, checked as the kind the module declares. */
function expectViolation(info: SpecInfo, name: string, temporal: string[]): VerifyOptions {
  const declares = (entries: { name: string }[]): boolean => entries.some((entry) => entry.name === name);
  if (declares(info.invariants)) return { invariants: [name], temporal, observations: false };
  if (declares(info.temporal)) {
    return { invariants: [], temporal: temporal.includes(name) ? temporal : [...temporal, name], observations: false };
  }
  if (declares(info.observations)) {
    throw new Error(`--expect-violation: ${name} is an observation, which is reached or not but never violated. Name an invariant or a temporal property.`);
  }
  throw new Error(`--expect-violation: ${info.main} has no invariant or temporal property ${name}.`);
}

async function main(argv: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      main: { type: "string" },
      temporal: { type: "string" },
      "expect-violation": { type: "string" },
      backend: { type: "string" },
      vars: { type: "string" },
      traces: { type: "string" },
      "max-steps": { type: "string" },
      seed: { type: "string" },
      file: { type: "string" },
      check: { type: "boolean" },
      force: { type: "boolean" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help) {
    console.log(help);
    return 0;
  }
  const [command, target] = positionals;
  if (!command) throw new Error(`mves-check needs a command: ${[...commands.keys()].join(", ")}. Run mves-check --help for details.`);
  const argument = commands.get(command);
  if (!argument) throw new Error(`Unknown command "${command}". Run mves-check --help for the commands.`);
  if (!target) throw new Error(`${command} needs ${argument}. Run mves-check --help for its usage.`);
  const main = values.main ? { main: values.main } : {};

  if (command === "verify") {
    const checker = backend(values.backend);
    const temporal = list(values.temporal);
    const expected = values["expect-violation"];
    const options = expected === undefined ? { temporal } : expectViolation(await describe(target, values.main), expected, temporal);
    const file = await documentFile(values.file, values.check, ["properties"]);
    const result = await verify(target, { ...main, ...options, ...checker });
    const table = evidenceTable(result);
    console.log(table);
    for (const verdict of result.verdicts) {
      if (verdict.counterexample) console.log(`\nCounterexample for ${verdict.name}:\n${formatCounterexample(verdict.counterexample)}`);
    }
    if (file) await writeBlocks(file, { properties: table }, values.check ?? false);
    if (expected !== undefined) return result.verdicts.some((verdict) => verdict.name === expected && !verdict.holds) ? 0 : 1;
    return result.ok ? 0 : 1;
  }

  if (command === "chart") {
    const traces = positiveInteger("traces", values.traces);
    const maxSteps = positiveInteger("max-steps", values["max-steps"]);
    const seed = positiveInteger("seed", values.seed);
    const shown = list(values.vars);
    if (shown.length) checkVariables(await describe(target, values.main), shown);
    const file = await documentFile(values.file, values.check, ["chart", "transitions"]);
    const walks = await simulate(target, { ...main, traces, maxSteps, seed });
    const options = { label: variablesLabel(shown.length ? shown : undefined) };
    const chart = "```mermaid\n" + stateChart(walks, options) + "\n```";
    const table = transitionTable(walks, options);
    const covered = coverage(walks);
    console.error(`${walks.length} traces visit ${covered.states} states and take ${covered.transitions} distinct steps.`);
    if (file) {
      await writeBlocks(file, { chart, transitions: table }, values.check ?? false);
    } else {
      console.log(`${chart}\n\n${table}`);
    }
    return 0;
  }

  if (command === "init") {
    const directory = resolve(target);
    if (await exists(directory)) throw new Error(`${target} already exists. Choose a new directory.`);
    await cp(packaged("examples/airlock"), directory, { recursive: true });
    console.log(`Created ${target} with the airlock model, its code and its test. Run: node --test ${join(target, "airlock.test.mts")}`);
    return 0;
  }

  // The one command left: install-skill.
  if (target !== "agents" && target !== "claude") throw new Error(`install-skill needs ${argument}, not "${target}".`);
  const destination = resolve(`.${target}`, "skills", "model-workflows");
  if (await exists(destination)) {
    if (!values.force) throw new Error(`${destination} already exists. Pass --force to replace it with this package's version.`);
    await rm(destination, { recursive: true });
  }
  await mkdir(resolve(`.${target}`, "skills"), { recursive: true });
  await cp(packaged("skills/model-workflows"), destination, { recursive: true });
  console.log(`Installed the model-workflows skill into ${destination}.`);
  return 0;
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 2;
  },
);
