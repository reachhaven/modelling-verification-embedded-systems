import { readdir, readFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { parseTrace } from "./itf.ts";
import type { Trace } from "./itf.ts";
import { failure, runQuint, withTempDir } from "./quint.ts";

export interface SimulateOptions {
  /** The module to simulate. Defaults to the module named like the file. */
  main?: string;
  /**
   * The action that takes one step. Defaults to `step`. A model in which some action ends the flow early can
   * declare a second action with the same steps and other odds, so that random walks get deep.
   */
  step?: string;
  /** How many traces to produce. Defaults to 100. */
  traces?: number;
  /** The most steps a trace takes. Defaults to 20. */
  maxSteps?: number;
  /** A seed makes the traces reproducible for one Quint version. Defaults to 1. */
  seed?: number;
  /** Quint's simulator. `typescript` needs nothing beyond the npm package; `rust` is faster and is downloaded on first use. */
  backend?: "typescript" | "rust";
}

/**
 * Lets Quint's simulator walk the model at random and returns the walks as traces.
 * Each step names the action taken, so a test can replay the walk against an implementation.
 * The walks are walks of the model whatever its invariants say: `quint run` checks the invariants of the module and
 * stops at the first violation unless told not to, so it is told not to. `verify` checks the invariants.
 */
export async function simulate(spec: string, options: SimulateOptions = {}): Promise<Trace[]> {
  const count = options.traces ?? 100;
  return withTempDir(async (dir) => {
    const run = await runQuint([
      "run",
      resolve(spec),
      ...(options.main ? ["--main", options.main] : []),
      ...(options.step ? ["--step", options.step] : []),
      "--no-invariant",
      "--mbt",
      `--n-traces=${count}`,
      `--max-samples=${count}`,
      `--max-steps=${options.maxSteps ?? 20}`,
      `--seed=0x${(options.seed ?? 1).toString(16)}`,
      `--backend=${options.backend ?? "typescript"}`,
      `--out-itf=${join(dir, "trace_{seq}.itf.json")}`,
    ]);
    if (run.code !== 0) throw failure(`Cannot simulate ${spec}`, run);
    const number = (file: string): number => Number(/(\d+)\.itf\.json$/.exec(file)?.[1] ?? 0);
    const files = (await readdir(dir)).filter((file) => file.endsWith(".itf.json")).sort((a, b) => number(a) - number(b));
    const label = `${basename(spec)}${options.main ? ` (${options.main})` : ""}, seed ${options.seed ?? 1}`;
    return Promise.all(
      files.map(async (file) => parseTrace(JSON.parse(await readFile(join(dir, file), "utf8")), `${label}, trace ${number(file)}`)),
    );
  });
}
