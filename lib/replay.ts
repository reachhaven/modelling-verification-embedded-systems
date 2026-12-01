import { isDeepStrictEqual } from "node:util";
import { canonical } from "./canonical.ts";
import type { Step, Trace } from "./itf.ts";

/** Connects a model to the code under test. One driver instance replays one trace. */
export interface Driver {
  /**
   * One handler per model action. It receives the values the model picked, by name, and performs that step on the
   * real code. The picks are typed `any`, so that a handler may declare the ones it expects:
   * `({ w }: { w: "a" | "b" }) => ...`.
   */
  actions: Record<string, (picks: any) => void | Promise<void>>;
  /** What the real code shows after a step, in the shape of the model state it is compared with. */
  observe(): unknown | Promise<unknown>;
  /** Releases what the driver holds. Called after the trace, also when it failed. */
  close?(): void | Promise<void>;
}

export interface ReplayOptions {
  /**
   * The part of a model state that the implementation can show. Defaults to the whole state.
   * Use it to leave out model variables that exist only to state a property.
   */
  expected?: (state: Record<string, any>) => unknown;
}

export interface ReplayResult {
  traces: number;
  steps: number;
}

function history(steps: Step[]): string {
  return steps
    .slice(1)
    .map((step) => (Object.keys(step.picks).length ? `${step.action}(${canonical(step.picks)})` : step.action))
    .join(", ");
}

/** The value with every -0 replaced by 0, so that a deep comparison does not tell them apart. */
function withoutNegativeZero(value: unknown): unknown {
  if (Object.is(value, -0)) return 0;
  if (Array.isArray(value)) return value.map(withoutNegativeZero);
  if (value instanceof Set) return new Set([...value].map(withoutNegativeZero));
  if (value instanceof Map) return new Map([...value].map(([key, inner]) => [withoutNegativeZero(key), withoutNegativeZero(inner)]));
  if (typeof value === "object" && value !== null) {
    const prototype: unknown = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return value;
    const copy = Object.create(prototype) as Record<string, unknown>;
    for (const [key, inner] of Object.entries(value)) copy[key] = withoutNegativeZero(inner);
    return copy;
  }
  return value;
}

/** Deep equality as `isDeepStrictEqual` decides it, except that -0 equals 0. */
function same(a: unknown, b: unknown): boolean {
  return isDeepStrictEqual(withoutNegativeZero(a), withoutNegativeZero(b));
}

/** Replays one trace through a driver and returns the number of steps taken. */
async function replayTrace(trace: Trace, driver: Driver, expected: (state: Record<string, any>) => unknown): Promise<number> {
  let steps = 0;
  for (const step of trace.steps) {
    const taken = history(trace.steps.slice(0, step.index + 1)) || "(initial state)";
    if (step.index > 0) {
      // Only the driver's own handlers count, not what every object inherits, such as `toString`.
      const handler = Object.hasOwn(driver.actions, step.action) ? driver.actions[step.action] : undefined;
      if (!handler) throw new Error(`The driver has no handler for the model action "${step.action}".`);
      try {
        await handler(step.picks);
      } catch (error) {
        throw new Error(`${trace.source}: the implementation threw after: ${taken}`, { cause: error });
      }
      steps++;
    }
    const observed = await driver.observe();
    const wanted = expected(step.state);
    if (!same(observed, wanted)) {
      throw new Error(
        [
          `${trace.source}: the implementation differs from the model at step ${step.index}.`,
          `Steps: ${taken}`,
          `Model:          ${canonical(wanted)}`,
          `Implementation: ${canonical(observed)}`,
        ].join("\n"),
      );
    }
  }
  return steps;
}

/**
 * Replays model traces against an implementation. After the initial state and after every step, what the
 * implementation shows must equal what the model says: deeply, with sets and maps compared by content and -0 equal
 * to 0. The first difference ends the replay with an error that names the trace, the steps taken so far, and both
 * values. When `close` fails after such an error, the first error is the one reported.
 */
export async function replay(
  traces: Trace[],
  fresh: () => Driver | Promise<Driver>,
  options: ReplayOptions = {},
): Promise<ReplayResult> {
  const expected = options.expected ?? ((state: Record<string, any>) => state);
  let steps = 0;
  for (const trace of traces) {
    const driver = await fresh();
    let failure: { error: unknown } | undefined;
    try {
      steps += await replayTrace(trace, driver, expected);
    } catch (error) {
      failure = { error };
    }
    try {
      await driver.close?.();
    } catch (error) {
      failure ??= { error };
    }
    if (failure) throw failure.error;
  }
  return { traces: traces.length, steps };
}
