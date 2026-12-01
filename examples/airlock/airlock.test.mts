import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { coverage, evidenceTable, replay, simulate, stateChart, updateDocument, verify } from "@reachhaven/mves-check";
import type { Driver } from "@reachhaven/mves-check";
import { AirlockController } from "./airlock.mts";

const spec = fileURLToPath(new URL("./airlock.qnt", import.meta.url));
const readme = fileURLToPath(new URL("./README.md", import.meta.url));

// The numbers the exhaustive check establishes. The conformance test compares its traces with them.
const STATES = 8;
const TRANSITIONS = 48;

function driver(controller = new AirlockController()): Driver {
  let last = true;
  const command = (run: () => boolean) => () => {
    last = run();
  };
  return {
    actions: {
      openInner: command(() => controller.openInner()),
      closeInner: command(() => controller.closeInner()),
      openOuter: command(() => controller.openOuter()),
      closeOuter: command(() => controller.closeOuter()),
      vent: command(() => controller.vent()),
      fill: command(() => controller.fill()),
    },
    observe: () => ({
      inner: controller.inner,
      outer: controller.outer,
      chamber: controller.chamber,
      last: last ? "Accepted" : "Refused",
    }),
  };
}

const traces = () => simulate(spec, { main: "airlockDesign", traces: 300, maxSteps: 15, seed: 42 });

test("the design keeps its rules in every reachable state, and the README's table says so", { timeout: 300_000 }, async () => {
  const result = await verify(spec, { main: "airlockDesign" });
  assert.equal(result.ok, true, JSON.stringify(result.verdicts));
  assert.deepEqual([result.states, result.transitions], [STATES, TRANSITIONS]);
  assert.deepEqual(
    result.verdicts.map((verdict) => verdict.name),
    ["neverBothOpen", "outerOpenOnlyInVacuum", "innerOpenOnlyAtCabinPressure", "outerDoorOpens", "aCommandIsRefused"],
  );
  // Set MVES_UPDATE=1 to rewrite the table after a change to the model.
  await updateDocument(readme, { properties: evidenceTable(result) }, { check: !process.env.MVES_UPDATE });
});

test("without the interlock the model checker finds both doors open in two steps", { timeout: 300_000 }, async () => {
  const result = await verify(spec, { main: "airlockNoInterlock", invariants: ["neverBothOpen"], observations: false });
  const [verdict] = result.verdicts;
  assert.equal(verdict?.holds, false);
  assert.deepEqual(
    verdict?.counterexample?.map((step) => step.action),
    ["init", "openInner", "openOuter"],
  );
  assert.deepEqual(verdict?.counterexample?.at(-1)?.state, { inner: "Open", outer: "Open", last: "Accepted", chamber: "Cabin" });
});

test("the controller does what the model does, in every state and for every command", { timeout: 120_000 }, async () => {
  const walks = await traces();
  const covered = coverage(walks);
  assert.deepEqual([covered.states, covered.transitions], [STATES, TRANSITIONS], "the traces must take every step of the model");
  assert.deepEqual(await replay(walks, () => driver()), { traces: 300, steps: 4500 });
});

test("a controller that forgets the pressure check is caught, with the steps that expose it", { timeout: 120_000 }, async () => {
  class Careless extends AirlockController {
    override openOuter(): boolean {
      if (this.outerDoor === "Open" || this.innerDoor === "Open") return false;
      this.outerDoor = "Open";
      return true;
    }
  }
  await assert.rejects(replay(await traces(), () => driver(new Careless())), (error: Error) => {
    assert.match(error.message, /differs from the model at step \d+/);
    assert.match(error.message, /^Steps: .*openOuter$/m);
    assert.match(error.message, /^Model: .*"last":"Refused","outer":"Closed"/m);
    assert.match(error.message, /^Implementation: .*"last":"Accepted","outer":"Open"/m);
    return true;
  });
});

test("the chart in the README is the one the model produces", { timeout: 120_000 }, async () => {
  const chart = stateChart(await traces(), {
    label: (state) =>
      state.inner === "Open"
        ? "Inner door open"
        : state.outer === "Open"
          ? "Outer door open"
          : `Sealed, ${state.chamber === "Cabin" ? "pressurised" : "evacuated"}`,
  });
  // Set MVES_UPDATE=1 to rewrite the block after a change to the model.
  await updateDocument(readme, { chart: "```mermaid\n" + chart + "\n```" }, { check: !process.env.MVES_UPDATE });
});
