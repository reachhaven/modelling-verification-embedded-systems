import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { coverage, replay, simulate, stateChart, transitionTable, updateDocument, verify } from "@reachhaven/mves-check";
import type { Driver } from "@reachhaven/mves-check";
import { LeaseService, Store, Worker } from "./lease.mts";

const spec = fileURLToPath(new URL("./lease.qnt", import.meta.url));
const readme = fileURLToPath(new URL("./README.md", import.meta.url));

// The numbers the exhaustive check establishes for two workers and three grants.
const STATES = 224;
const TRANSITIONS = 1568;

function driver(store = new Store()): Driver {
  const service = new LeaseService(3);
  const workers: Record<string, Worker> = { a: new Worker("a", service, store), b: new Worker("b", service, store) };
  const worker = (name: string): Worker => workers[name] ?? assert.fail(`unknown worker ${name}`);
  let last = true;
  return {
    actions: {
      acquire: ({ w }) => void (last = worker(w).acquire()),
      release: ({ w }) => void (last = worker(w).release()),
      write: ({ w }) => void (last = worker(w).write()),
      expire: () => void (last = service.expire()),
    },
    observe: () => ({
      holder: service.holder === null ? "Nobody" : { tag: "HeldBy", value: service.holder },
      grants: service.grants,
      // The model's `token` is a map, so the code's tokens are shown as a Map.
      token: new Map([
        ["a", worker("a").token],
        ["b", worker("b").token],
      ]),
      stored: store.token,
      last: last ? "Accepted" : "Refused",
    }),
  };
}

// `overwritten` exists in the model only to state the rule. The implementation has nothing to show for it.
const expected = ({ overwritten: _, ...shown }: Record<string, unknown>) => shown;
const traces = () => simulate(spec, { main: "leaseDesign", traces: 2000, maxSteps: 30, seed: 7 });

test("the design never lets an old holder overwrite a newer one, and a held lease is freed again if leases expire", { timeout: 600_000 }, async () => {
  const result = await verify(spec, { main: "leaseDesign", temporal: ["leaseIsFreedAgainIfLeasesExpire"] });
  assert.equal(result.ok, true, JSON.stringify(result.verdicts));
  assert.deepEqual([result.states, result.transitions], [STATES, TRANSITIONS]);
});

test("without fencing, the shortest overwrite takes five steps and ends with the old holder's write", { timeout: 300_000 }, async () => {
  const result = await verify(spec, { main: "leaseNoFencing", invariants: ["noStaleOverwrite"], observations: false });
  const steps = result.verdicts[0]?.counterexample?.map((step) => step.action) ?? [];
  assert.equal(result.verdicts[0]?.holds, false);
  assert.equal(steps.length, 6);
  assert.match(steps.join(" "), /^init acquire\("(a|b)"\) expire acquire\("(a|b)"\) write\("(a|b)"\) write\("(a|b)"\)$/);
});

test("without the assumption that leases expire, the lease can stay taken for ever", { timeout: 300_000 }, async () => {
  const result = await verify(spec, { main: "leaseDesign", invariants: [], observations: false, temporal: ["leaseIsFreedAgain"] });
  assert.equal(result.verdicts[0]?.holds, false);
  assert.equal(result.verdicts[0]?.counterexample?.at(-1)?.action, "stuttering");
  // The temporal property is the only run, and TLC explores every state before it looks for such a behaviour.
  assert.deepEqual([result.states, result.transitions], [STATES, TRANSITIONS]);
});

test("service, store and workers do what the model does", { timeout: 300_000 }, async () => {
  const walks = await traces();
  const covered = coverage(walks);
  assert.equal(covered.states, STATES, "the traces must reach every state of the model");
  // Random walks do not take every one of the 1568 steps. Nine in ten is what this seed and length give.
  assert.ok(covered.transitions >= 0.9 * TRANSITIONS, `only ${covered.transitions} of ${TRANSITIONS} transitions covered`);
  assert.deepEqual(await replay(walks, () => driver(), { expected }), { traces: 2000, steps: 60_000 });
});

test("a store that ignores the token is caught", { timeout: 300_000 }, async () => {
  class Forgetful extends Store {
    override write(token: number): boolean {
      this.newest = token;
      return true;
    }
  }
  await assert.rejects(replay(await traces(), () => driver(new Forgetful()), { expected }), (error: Error) => {
    assert.match(error.message, /^Steps: .*write\(\{"w":"(a|b)"\}\)$/m);
    assert.match(error.message, /^Model: .*"last":"Refused"/m);
    assert.match(error.message, /^Implementation: .*"last":"Accepted"/m);
    return true;
  });
});

test("the chart and table in the README are the ones the model produces", { timeout: 300_000 }, async () => {
  const options = {
    label: (state: Record<string, any>) => {
      const holder = state.holder === "Nobody" ? null : (state.holder.value as string);
      const stale = [...(state.token as Map<string, number>)].some(([name, token]) => token > 0 && name !== holder);
      return `${holder === null ? "Lease free" : `Held by ${holder}`}${stale ? ", a stale token is out" : ""}`;
    },
  };
  const walks = await traces();
  const blocks = { chart: "```mermaid\n" + stateChart(walks, options) + "\n```", transitions: transitionTable(walks, options) };
  // Set MVES_UPDATE=1 to rewrite the blocks after a change to the model.
  await updateDocument(readme, blocks, { check: !process.env.MVES_UPDATE });
});
