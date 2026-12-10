// Tests that run Veil's model checker on models in fixtures/ and examples/, through `quint verify --backend veil`.
// The live-Veil tests run only where Veil is set up, which `npx quint veil install` does on Linux and macOS. A run
// whose checker Quint does not keep compiles one for the model and its properties, which takes up to about a minute
// and 2.2 GiB of memory. The `QUINT_VEIL_CHECKERS` test runs everywhere because Quint rejects an invalid value before
// Veil starts.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { verify } from "@reachhaven/mves-check";
import { runQuint } from "../lib/quint.ts";

const spec = fileURLToPath(new URL("./fixtures/counters.qnt", import.meta.url));
const fan = fileURLToPath(new URL("./fixtures/fan.qnt", import.meta.url));
const airlock = fileURLToPath(new URL("../examples/airlock/airlock.qnt", import.meta.url));
const polymorphic = fileURLToPath(new URL("./fixtures/polymorphic.qnt", import.meta.url));
const cli = fileURLToPath(new URL("../dist/cli.js", import.meta.url));
const ready = (await runQuint(["veil", "status"])).code === 0;
const liveVeil = { skip: !ready && "Veil is not set up: `npx quint veil install` sets it up", timeout: 900_000 };
const summary = (verdicts: { name: string; kind: string; holds: boolean }[]) => verdicts.map(({ name, kind, holds }) => [name, kind, holds]);

const command = (args: string[], env: NodeJS.ProcessEnv): Promise<{ status: number; stdout: string; stderr: string }> =>
  new Promise((resolve) => {
    execFile(process.execPath, [cli, ...args], { env }, (error, stdout, stderr) =>
      resolve({ status: error ? Number(error.code) : 0, stdout, stderr }),
    );
  });

test("verify with Veil checks invariants, observations and temporal properties, and counts what TLC counts", liveVeil, async () => {
  const result = await verify(spec, { main: "ticker", temporal: ["alwaysBelowTwo"], backend: "veil" });
  assert.deepEqual(summary(result.verdicts), [
    ["belowTwo", "invariant", false],
    ["reachesTwo", "observation", true],
    ["alwaysBelowTwo", "temporal", false],
  ]);
  assert.deepEqual(result.verdicts[0]?.counterexample, [
    { action: "init", state: { n: "0" } },
    { action: "step", state: { n: "1" } },
    { action: "step", state: { n: "2" } },
  ]);
  assert.match(result.verdicts[2]?.counterexample?.at(-1)?.action ?? "", /^back to state \d+$/, "Veil shows a temporal violation as a loop");
  // TLC gives the same numbers. Quint 0.35.0 gives the states only: this repository uses the fork's release 0.35.0-haven.4.
  assert.deepEqual([result.states, result.transitions, result.depth], [3, 3, 3], "the observation run explores the whole model");
});

test("verify with Veil checks each instance of a module under its own name, observations included", liveVeil, async () => {
  const result = await verify(spec, { main: "pair", backend: "veil" });
  assert.deepEqual(summary(result.verdicts), [
    ["a::withinLimit", "invariant", true],
    ["b::withinLimit", "invariant", true],
    ["a::reachesLimit", "observation", true],
    ["a::passesLimit", "observation", false],
    ["b::reachesLimit", "observation", true],
    ["b::passesLimit", "observation", false],
    ["equal", "observation", true],
  ]);
  assert.deepEqual([result.states, result.transitions, result.depth], [4, 4, 4]);
});

test("verify with Veil names counterexample actions and nondet picks with --mbt", liveVeil, async () => {
  const fanResult = await verify(fan, { main: "fanUnlimited", backend: "veil" });
  assert.deepEqual(summary(fanResult.verdicts), [["neverFast", "invariant", false]]);
  const fanSteps = fanResult.verdicts[0]?.counterexample ?? [];
  assert.equal(fanSteps.length, 2);
  assert.deepEqual(fanSteps[0], { action: "init", state: { speed: "Off", setter: "Nobody" } });
  const pick = /^step\(s = Fast, who = (ann|bob)\)$/.exec(fanSteps[1]?.action ?? "");
  assert.ok(pick, `expected step(s = Fast, who = ann|bob), got ${fanSteps[1]?.action}`);
  assert.deepEqual(fanSteps[1]?.state, { speed: "Fast", setter: `SetBy(${pick[1]})` });

  const airlockResult = await verify(airlock, {
    main: "airlockNoInterlock",
    invariants: ["neverBothOpen"],
    observations: false,
    backend: "veil",
  });
  assert.deepEqual(summary(airlockResult.verdicts), [["neverBothOpen", "invariant", false]]);
  const airlockSteps = airlockResult.verdicts[0]?.counterexample ?? [];
  assert.ok(airlockSteps.length >= 3, `expected at least 3 steps, got ${airlockSteps.length}`);
  assert.equal(airlockSteps[0]?.action, "init");
  const airlockActions = new Set(["openInner", "closeInner", "openOuter", "closeOuter", "vent", "fill"]);
  for (const step of airlockSteps.slice(1)) {
    assert.ok(airlockActions.has(step.action), `expected an action of step's any, got ${step.action}`);
  }
  const last = airlockSteps.at(-1)?.state;
  assert.deepEqual([last?.inner, last?.outer], ["Open", "Open"]);
});

test("verify with Veil retries without --mbt where Quint refuses a polymorphic nondet", liveVeil, async () => {
  const result = await verify(polymorphic, { backend: "veil" });
  assert.deepEqual(summary(result.verdicts), [["belowTwo", "invariant", false]]);
  assert.deepEqual(result.verdicts[0]?.counterexample, [
    { action: "init", state: { n: "0" } },
    { action: "step", state: { n: "1" } },
    { action: "step", state: { n: "2" } },
  ]);
});

test("verify with Veil fails fast when QUINT_VEIL_CHECKERS is invalid", { timeout: 60_000 }, async () => {
  const result = await command(["verify", spec, "--main", "ticker", "--backend", "veil"], {
    ...process.env,
    QUINT_VEIL_CHECKERS: "0",
  });
  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /QUINT_VEIL_CHECKERS must be a positive integer, found: 0/);
});
