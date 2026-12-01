// The gift card of the skill's conformance notes (skills/model-workflows/references/conformance.md). These tests
// reproduce every number the notes give for it. The first two run the TLC model checker and need Java 21 or later.
import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { coverage, replay, simulate, verify } from "@reachhaven/mves-check";
import type { Driver, Trace } from "@reachhaven/mves-check";
import { GiftCard } from "./fixtures/giftCard.ts";

const spec = fileURLToPath(new URL("./fixtures/giftCard.qnt", import.meta.url));
const main = "giftCardDesign";

// The numbers the exhaustive check establishes. The notes compare the walks with them.
const STATES = 45;
const TRANSITIONS = 270;

test("the gift card has 45 reachable states and 270 transitions, and keeps the balance and reservation rules", { timeout: 600_000 }, async () => {
  const result = await verify(spec, { main, invariants: ["balanceNeverNegative", "reservationWithinBalance"] });
  assert.equal(result.ok, true, JSON.stringify(result.verdicts));
  assert.deepEqual([result.states, result.transitions], [STATES, TRANSITIONS]);
});

test("a capture changes the balance of a frozen card, shown with the reservation as Quint writes it", { timeout: 600_000 }, async () => {
  const result = await verify(spec, { main, invariants: ["frozenCardKeepsItsBalance"], observations: false });
  const steps = result.verdicts[0]?.counterexample ?? [];
  assert.equal(result.verdicts[0]?.holds, false);
  assert.deepEqual(
    steps.map((step) => [step.action, step.state.reserved, step.state.balance, step.state.frozen]),
    [
      ["init", "Free", "2", "FALSE"],
      ["reserve(1)", "Held(1)", "2", "FALSE"],
      ["freeze", "Held(1)", "2", "TRUE"],
      ["capture", "Free", "1", "TRUE"],
    ],
  );
});

/** States and transitions the walks reach, as the notes give them. */
const reached = (walks: Trace[]): [number, number] => [coverage(walks).states, coverage(walks).transitions];

test("the walks of step and walk reach what the notes say, and walk reaches more transitions in short runs", { timeout: 300_000 }, async () => {
  const runs = [
    ["step", 300, 15, 42],
    ["walk", 300, 15, 42],
    ["step", 300, 15, 1],
    ["walk", 300, 15, 1],
    ["step", 1000, 30, 42],
    ["walk", 1000, 30, 42],
    ["step", 3000, 30, 42],
    ["walk", 3000, 30, 42],
  ] as const;
  const pools = await Promise.all(runs.map(([step, traces, maxSteps, seed]) => simulate(spec, { main, step, traces, maxSteps, seed })));
  assert.deepEqual(
    pools.map(reached),
    [
      [44, 227],
      [STATES, 253],
      [44, 229],
      [44, 247],
      [STATES, 267],
      [STATES, 269],
      [STATES, TRANSITIONS],
      [STATES, TRANSITIONS],
    ],
  );
  const amounts = (pools[7] ?? []).flatMap((trace) => trace.steps.filter((step) => step.action === "reserve").map((step) => step.picks.amount));
  const ratio = amounts.filter((amount) => amount === 1).length / amounts.filter((amount) => amount === 2).length;
  assert.ok(ratio > 2.7 && ratio < 3.3, `walk reserves 1 about three times as often as 2, not ${ratio} times`);

  // A branch with a fixed amount makes no pick: its reservations reach a driver without `amount`, and coverage counts
  // them as other transitions than those of `step`.
  const fixed = await simulate(spec, { main, step: "walkWithFixedAmounts", traces: 300, maxSteps: 15, seed: 42 });
  const reservations = fixed.flatMap((trace) => trace.steps.filter((step) => step.action === "reserve"));
  assert.ok(reservations.length > 0 && reservations.every((step) => Object.keys(step.picks).length === 0));
  assert.ok(coverage([...(pools[6] ?? []), ...fixed]).transitions > TRANSITIONS, "more transitions than the model has");
});

/** A driver for the class, which throws its reason when it refuses a command. */
function driver(card = new GiftCard(2)): Driver {
  let last = "ok";
  const command = (run: () => void) => {
    try {
      run();
      last = "ok";
    } catch (error) {
      last = (error as Error).message;
    }
  };
  return {
    actions: {
      reserve: ({ amount }: { amount: number }) => command(() => card.reserve(amount)),
      capture: () => command(() => card.capture()),
      release: () => command(() => card.release()),
      freeze: () => command(() => card.freeze()),
      unfreeze: () => command(() => card.unfreeze()),
    },
    observe: () => {
      const { balance, frozen, reserved } = card.state();
      return { balance, frozen, reserved: reserved === null ? "Free" : { tag: "Held", value: reserved }, last };
    },
  };
}

test("the class does what the model does on every transition, through the walks of walk", { timeout: 300_000 }, async () => {
  const walks = await simulate(spec, { main, step: "walk", traces: 3000, maxSteps: 30, seed: 42 });
  assert.deepEqual(reached(walks), [STATES, TRANSITIONS]);
  // `movedWhileFrozen` exists only to state a rule. The class has nothing to show for it.
  const result = await replay(walks, () => driver(), { expected: ({ movedWhileFrozen: _, ...shown }) => shown });
  assert.deepEqual(result, { traces: 3000, steps: 90_000 });
});
