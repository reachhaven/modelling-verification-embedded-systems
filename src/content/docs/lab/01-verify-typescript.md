---
title: Verify a TypeScript workflow
description: Model a feature in Quint, check it exhaustively with TLC, replay the model's traces against the real code, and generate the state chart for the documentation.
---

The script explains what a transition system, an invariant and a counterexample are. This lab applies them to code. The running example is the airlock of [Chapter 2](../../script/02-transition-systems/), this time with a controller written in TypeScript, and the question every project asks sooner or later: does the code do what the design says?

The lab uses three tools.

- [Quint](https://quint.sh/), a specification language with a syntax close to TypeScript, to write the model.
- [TLC](https://github.com/tlaplus/tlaplus), the model checker of the TLA+ tools, to explore every reachable state. Quint drives it.
- `mves-check`, the small package in this repository, to read the results, replay model traces against code and generate documentation.

```sh
npm install --save-dev @reachhaven/mves-check @informalsystems/quint@0.35
npx mves-check init models/airlock
```

The second command copies the complete example into a new directory: the model, the controller and the test. Run the test with `node --test models/airlock/airlock.test.mts`. Its files end in `.mts`, so Node.js runs them as ES modules in any project. Node.js 22.18 or later runs everything except the exhaustive check, which needs Java 21 or later.

## 1. Write the model

A model declares state variables, the actions that change them, and the properties to check. This is the part of `airlock.qnt` that matters.

```quint
module airlock {
  type Door = Closed | Open
  type Chamber = Cabin | Vacuum
  type Outcome = Accepted | Refused

  const Interlock: bool

  var inner: Door
  var outer: Door
  var chamber: Chamber
  var last: Outcome

  action init = all { inner' = Closed, outer' = Closed, chamber' = Cabin, last' = Accepted }

  action refuse = all { inner' = inner, outer' = outer, chamber' = chamber, last' = Refused }

  /// The crew asks for the outer door to open.
  action openOuter =
    if (outer == Closed and (not(Interlock) or (inner == Closed and chamber == Vacuum)))
      all { outer' = Open, inner' = inner, chamber' = chamber, last' = Accepted }
    else refuse

  // openInner, closeInner, closeOuter, vent and fill follow the same pattern

  action step = any { openInner, closeInner, openOuter, closeOuter, vent, fill }

  /// The two doors are never open together.
  invariant neverBothOpen = not(inner == Open and outer == Open)

  /// The crew can get outside.
  observation outerDoorOpens = outer == Open
}

module airlockDesign { import airlock(Interlock = true).* }
module airlockNoInterlock { import airlock(Interlock = false).* }
```

Three choices in it carry over to any model.

**Every command is possible in every state.** The crew can press any button at any time, so each action is either carried out or refused, and the answer is part of the state. A model that only lists the allowed steps cannot say what happens to the others, and the others are where the bugs are.

**A property that can be reached stands next to each property that must never be broken.** A controller that never opens a door satisfies `neverBothOpen`. The `observation` rules that out.

**The model has a broken twin.** `airlockNoInterlock` is the same model with the interlock switched off. It exists to show that the check can fail.

## 2. Check every state

```sh
npx mves-check verify models/airlock/airlock.qnt --main airlockDesign
```

```text
Module `airlockDesign`: 8 reachable states and 48 transitions, all explored.

| Property | Kind | Result | Meaning |
| --- | --- | --- | --- |
| `neverBothOpen` | invariant | holds | The two doors are never open together. |
| `outerOpenOnlyInVacuum` | invariant | holds | The outer door is open only while the chamber is evacuated. |
| `innerOpenOnlyAtCabinPressure` | invariant | holds | The inner door is open only while the chamber is pressurised. |
| `outerDoorOpens` | observation | reached | The crew can get outside: the rules do not hold merely because nothing ever opens. |
| `aCommandIsRefused` | observation | reached | The controller does refuse commands. |
```

Eight states, not four as in Chapter 2: each of the four situations occurs once after an accepted and once after a refused command. Forty-eight transitions are the six commands in each of the eight states. The meanings in the last column are the `///` comments of the model.

Now the twin, which must fail:

```sh
npx mves-check verify models/airlock/airlock.qnt --main airlockNoInterlock --expect-violation neverBothOpen
```

```text
Counterexample for neverBothOpen:
1. init: inner = Closed, outer = Closed, last = Accepted, chamber = Cabin
2. openInner: inner = Open, outer = Closed, last = Accepted, chamber = Cabin
3. openOuter: inner = Open, outer = Open, last = Accepted, chamber = Cabin
```

TLC searches breadth-first, so this is a shortest way to break the rule. It is the counterexample of Chapter 2's reachability algorithm, produced by a tool.

## 3. Hold the code to the model

A proof about a model says nothing about code until something connects the two. The connection is a test. Quint's simulator walks the model at random and writes down each walk as a trace: the action taken at every step and the state it led to. A **driver** tells the test how to perform each model action on the real code and how to read the code's state back.

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { coverage, replay, simulate } from "@reachhaven/mves-check";
import type { Driver } from "@reachhaven/mves-check";
import { AirlockController } from "./airlock.mts";

// The model next to this test, whatever folder the test runs from.
const spec = fileURLToPath(new URL("./airlock.qnt", import.meta.url));

function driver(controller = new AirlockController()): Driver {
  let last = true;
  const command = (run: () => boolean) => () => void (last = run());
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

test("the controller does what the model does, in every state and for every command", async () => {
  const traces = await simulate(spec, { main: "airlockDesign", traces: 300, maxSteps: 15, seed: 42 });
  const covered = coverage(traces);
  assert.deepEqual([covered.states, covered.transitions], [8, 48]);
  assert.deepEqual(await replay(traces, () => driver()), { traces: 300, steps: 4500 });
});
```

The assertion on `coverage` is what makes the test more than a random walk. The model checker counted 8 states and 48 transitions. The traces contain 8 distinct states and 48 distinct steps. So the 4,500 replayed steps include every command in every state of the model, and the controller answered each as the model does.

A test that cannot fail proves nothing, so the example also runs a faulty controller through the same traces. One whose `openOuter` forgets the pressure check is stopped at the third step of the first trace:

```text
airlock.qnt (airlockDesign), seed 42, trace 0: the implementation differs from the model at step 3.
Steps: fill, closeOuter, openOuter
Model:          {"chamber":"Cabin","inner":"Closed","last":"Refused","outer":"Closed"}
Implementation: {"chamber":"Cabin","inner":"Closed","last":"Accepted","outer":"Open"}
```

## 4. Generate the documentation

The model already defines the states and the transitions formally. A chart drawn by hand would be a second definition that drifts. Generate it instead, through the words a reader should see:

```ts
import { fileURLToPath } from "node:url";
import { stateChart, updateDocument } from "@reachhaven/mves-check";

const readme = fileURLToPath(new URL("./README.md", import.meta.url));
const chart = stateChart(traces, {
  label: (state) =>
    state.inner === "Open" ? "Inner door open"
    : state.outer === "Open" ? "Outer door open"
    : `Sealed, ${state.chamber === "Cabin" ? "pressurised" : "evacuated"}`,
});
await updateDocument(readme, { chart: "```mermaid\n" + chart + "\n```" }, { check: true });
```

```mermaid
stateDiagram-v2
    s0: Sealed, pressurised
    s1: Inner door open
    s2: Outer door open
    s3: Sealed, evacuated
    [*] --> s0
    s1 --> s0: closeInner
    s2 --> s3: closeOuter
    s3 --> s0: fill
    s3 --> s2: openOuter
    s0 --> s1: openInner
    s0 --> s3: vent
```

The label function is a projection in the sense of Chapter 2: several model states share one box, and steps that stay within a box are not drawn. `updateDocument` writes the chart between two marker lines of a Markdown file. With `check: true` it changes nothing and fails when the file is out of date, which turns "the documentation matches the model" into a test.

## 5. Liveness, and the assumption it needs

The second example in the package, a lease with fencing tokens, has a property about the future: a held lease is eventually free again. Checked as written, it fails, and the counterexample ends in `stuttering`: a worker takes the lease and then nothing happens for ever. That is the situation of [Chapter 4](../../script/04-linear-time-properties/): a liveness property refuted by an infinite behaviour. Stated under the assumption that the service lets leases time out, `weakFair(expire, vars) implies always(eventually(holder == Nobody))`, it holds in all 224 states.

```sh
npx mves-check verify node_modules/@reachhaven/mves-check/examples/lease/lease.qnt --main leaseDesign --temporal leaseIsFreedAgainIfLeasesExpire
```

## What a pass means

A pass of step 2 is a statement about the model, for the constants it was checked with. A pass of step 3 says the code agrees with the model on every step the traces took. Neither covers behaviour the model has no action for. Say so when you report a result: name the property, the bounds, the numbers and what the model leaves out.

For agents, the same workflow is packaged as a skill:

```sh
npx mves-check install-skill claude   # or: agents
```
