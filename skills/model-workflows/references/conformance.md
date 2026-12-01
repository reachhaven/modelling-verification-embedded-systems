# Conformance testing: the code against the model

A verified model says nothing about the code until something ties them together. The tie is a test in the project's own test runner that replays walks through the model against the real code and compares the two after every step.

## The shape of the test

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { coverage, replay, simulate } from "@reachhaven/mves-check";
import type { Driver } from "@reachhaven/mves-check";
import { AirlockController } from "./airlock.mts";

// The model next to this test, whatever folder the test runs from.
const spec = fileURLToPath(new URL("./airlock.qnt", import.meta.url));

function driver(): Driver {
  const controller = new AirlockController();
  let last = true;
  return {
    // One handler per model action. It gets the values the model picked for this step.
    actions: {
      openInner: () => void (last = controller.openInner()),
      vent: () => void (last = controller.vent()),
      // ...
    },
    // What the code shows, in the shape of the model state.
    observe: () => ({
      inner: controller.inner,
      outer: controller.outer,
      chamber: controller.chamber,
      last: last ? "Accepted" : "Refused",
    }),
  };
}

test("the controller does what the model does", async () => {
  const traces = await simulate(spec, { main: "airlockDesign", traces: 300, maxSteps: 15, seed: 42 });
  assert.deepEqual([coverage(traces).states, coverage(traces).transitions], [8, 48]);
  await replay(traces, driver);
});
```

The full version is `examples/airlock/airlock.test.mts` in the package. `examples/lease/lease.test.mts` shows picks, a projection, a map and several objects under test.

## Importing the code under test

Name the test `.test.mts`: Node.js runs a `.mts` file as an ES module whatever the `type` in `package.json`. The code under test is another file, and Node.js loads it by its own ending and the `type` of the nearest `package.json`, not by the test's ending.

| The code is | The test imports it with |
| --- | --- |
| a `.mts` file, as in the starter | `import { AirlockController } from "./airlock.mts";` |
| a `.ts` file, in a project with `"type": "module"` or no `type` | `import { GiftCard } from "../../src/giftCard.ts";`, the ending written out. Without a `type`, Node.js warns `MODULE_TYPELESS_PACKAGE_JSON` and loads it. |
| a `.ts` file, in a project with `"type": "commonjs"`, as `npm init -y` writes it | the load hook below |

Under `"type": "commonjs"`, Node.js loads a `.ts` file as CommonJS, and a file written with `export` does not load, whatever the form of the import: a named import fails with "does not provide an export named", and a default import, `import * as`, `await import()` and `require` fail with "Unexpected token 'export'". A load hook at the top of the test makes Node.js load `.ts` files as the ES modules they are written as. The hook must be in place before the code is loaded, so the code is imported with `await import()`. It works under every `type`:

```ts
import { registerHooks } from "node:module";

// Load .ts files as ES modules, also where package.json says "type": "commonjs".
registerHooks({
  load(url, context, nextLoad) {
    const loaded = nextLoad(url, context);
    return url.endsWith(".ts") && loaded.format === "commonjs-typescript" ? { ...loaded, format: "module-typescript" } : loaded;
  },
});
const { GiftCard } = await import("../../src/giftCard.ts");
```

In every case Node.js runs the code as it is, with its types stripped. It refuses an `enum`, and an import inside the code must name the file with its ending (`./other.ts`, not `./other`). For code beyond that, import the JavaScript that the project's build compiles it to, such as `import { GiftCard } from "../../dist/giftCard.js";`.

## Writing the driver

- **A fresh instance per trace.** `replay` calls the factory once per trace. Nothing may leak from one trace into the next: a new object, a new in-memory store, or a new transaction that is rolled back in `close`.
- **Drive the real entry points.** Call the handler, service function or route that production calls, with real collaborators where they are cheap and the project's own fakes where they are not. A driver that reimplements the logic tests the driver.
- **Observe independently.** `observe` reads what the code exposes: return values, getters, stored rows. It must not compute the expected value from the model.
- **Handlers may be async**, and so may `observe` and `close`. Await everything the step causes before returning, including jobs it enqueues.
- **Picks.** A model action with a parameter, as in `nondet w = oneOf(Workers); acquire(w)`, reaches its handler as `({ w }) => ...`. A handler may declare the picks it expects: `({ w }: { w: "a" | "b" }) => ...`.
- **Model values in TypeScript.** The shape of a value depends only on its kind in the model, never on its content:

  | Quint | TypeScript |
  | --- | --- |
  | `int` | a number, or a bigint beyond `Number.MAX_SAFE_INTEGER` |
  | `List[T]`, a tuple | an array |
  | a record | a plain object |
  | `Set[T]` | a `Set` |
  | `a -> b` | a `Map`, whatever its keys, also when it is empty |
  | a variant without a value, such as `Open` | its name as a string: `"Open"` |
  | any other variant, such as `HeldBy("a")` or `Some(Set())` | `{ tag: "HeldBy", value: "a" }`, `{ tag: "Some", value: new Set() }` |

  So `observe` returns a `Map` for a model variable of type `str -> int`, and a `Set` for one of type `Set[str]`. A variable is named by the last part of its qualified name, `holder` for `leaseDesign::lease::holder`. Where two instances of one module have the same variable, each keeps as many parts as tell them apart, such as `a::count` and `b::count`. `replay` compares sets and maps by content, not by the order they were built in, and treats `-0` and `0` as the same number.

## When the code cannot show everything

Some model variables exist only to state a rule, such as a flag that records that something bad happened. Leave them out of the comparison:

```ts
await replay(traces, driver, { expected: ({ overwritten, ...shown }) => shown });
```

The same option adapts shapes: return from `expected` whatever `observe` returns for that state.

## How much the traces cover

`verify` reports the number of reachable states and of transitions. `coverage(traces)` reports how many of each the traces contain. Assert the comparison in the test.

- Equal numbers mean the replay exercised every step of the model.
- Random walks reach every state long before every transition, and how many walks it takes depends on how deep the rarest steps lie, not on the number of states alone. Start with the numbers of `verify` in the test, raise `traces` and `maxSteps` until `coverage` equals them or stops growing, assert what you reach, and state the ratio in the report when it falls short.
- A fixed `seed` makes the traces reproducible for one Quint version. Pin the Quint version in `package.json`.

What `simulate` reached with the plain `step` action, seed 42 for the airlock and the gift card and seed 7 for the lease. The gift card is a model of a card with a balance of 2, one reservation of 1 or 2 at a time, and a freeze switch, in which a reservation of 2 empties the card early. Its model and its class are in the repository of this package, under `test/fixtures/`:

| Model | Reachable states and transitions (`verify`) | Walks × steps | States and transitions reached |
| --- | --- | --- | --- |
| airlock | 8 and 48 | 100 × 15 | 8 and 48 |
| gift card | 45 and 270 | 300 × 15 | 44 and 227 |
| gift card | 45 and 270 | 1,000 × 30 | 45 and 267 |
| gift card | 45 and 270 | 3,000 × 30 | 45 and 270 |
| lease | 224 and 1,568 | 300 × 30 | 210 and 1,010 |
| lease | 224 and 1,568 | 2,000 × 30 | 224 and 1,436 |
| lease | 224 and 1,568 | 4,000 × 60 | 224 and 1,536 |

Each of these runs took 5 to 29 seconds, so raising the numbers is cheap; the replay against the code is what grows, and `reduce` below keeps it short.

### When walks stay shallow

If some action ends the flow (a print job is cancelled, an account is closed), many random walks end it in their first steps and never reach the deep states. The same happens when a likely step makes the rest refuse: once a reservation of 2 has emptied the gift card, every further reservation is refused for the same reason, and the walk spends its steps on that refusal. Give the model a second step action with the same steps at other odds, and walk with that one. For the gift card, whose `step` is `any { nondet amount = oneOf(Amounts) reserve(amount), capture, release, freeze, unfreeze }`, this second action reserves 1 three times as often as 2:

```quint
  /// The steps of `step` at other odds, for random walks: a reservation of 1 is three times as likely as one of 2.
  action walk = any {
    nondet amount = oneOf(Amounts)
    reserve(amount),
    { nondet amount = oneOf(Set(1)) reserve(amount) },
    capture,
    release,
    freeze,
    unfreeze,
  }
```

Every walk of `walk` is a behaviour of `step`, so the numbers of `verify` still are the yardstick. Keep the picks: give each branch its `nondet`, as `step` does, so that its steps reach the driver with the same picks. A branch that calls an action with a fixed value, such as `reserve(1)`, takes no pick: its steps reach the handler without `amount`, and `coverage` counts them as other transitions than those of `step`.

`walk` raised 300 walks of 15 steps from 227 to 253 of the 270 transitions with seed 42, and from 229 to 247 with seed 1. Longer runs gained little: with seed 42, 1,000 walks of 30 steps reached 267 with `step` and 269 with `walk`, and 3,000 walks of 30 steps reached all 270 with either. Compare both with `coverage` before keeping a second action: here, more and longer walks did the same work.

Then simulate thousands of walks, which costs seconds, and keep only those that add coverage, so that the slow part, the replay against real code, stays short:

```ts
let walks: Trace[] = [];
for (const seed of [1, 2]) {
  const pool = await simulate(spec, { main: "design", step: "walk", traces: 4000, maxSteps: 26, seed });
  walks = reduce([...walks, ...pool]);
}
```

`reduce` returns a small set of traces, each cut after its last new step, that reach every state and take every transition the pool does. It picks greedily the traces and cut points that add the most new transitions per replayed step, then drops what later picks cover as well, so the replay is short but not always the shortest.

## Keeping walks in the repository

Simulating thousands of walks takes time on every test run (8000 walks of 40 steps of the lease example take most of a minute), although the walks change only when the model does. `storedWalks` keeps the reduced walks in a file next to the test and reads them from there:

```ts
import { fileURLToPath } from "node:url";
import { replay, storedWalks } from "@reachhaven/mves-check";

// The files next to this test, whatever folder the test runs from.
const spec = fileURLToPath(new URL("./design.qnt", import.meta.url));
const stored = fileURLToPath(new URL("./design.walks.json", import.meta.url));

const walks = await storedWalks(spec, stored, {
  main: "design",
  step: "walk",
  traces: 4000,
  maxSteps: 26,
  seeds: [1, 2],
  // Set MVES_UPDATE=1 to generate the walks again after a change to the model.
  check: !process.env.MVES_UPDATE,
});
await replay(walks, driver);
```

- **When it pays.** Generating the walks takes long, or CI should run the replay test without the simulator. For a small model that simulates in a few seconds, call `simulate` in the test and keep nothing.
- **What to commit.** The walks file, as the test wrote it. It is JSON with one ITF document per line, so a diff shows which walks changed. Beside the walks it holds a SHA-256 key over the options and the texts of the model, of the files it imports and of the files listed under `sources`, with line endings that do not count.
- **When the file grows large.** End its name in `.gz`, such as `models/design.walks.json.gz`, and `storedWalks` reads and writes the same JSON compressed with gzip. ITF repeats every variable in every state, so it compresses well: the walks of the lease example from `traces: 2000, maxSteps: 30, seeds: [7]` are 293 walks in 3,122,055 bytes of JSON, with lines up to 14 KB long, and 42,920 bytes compressed. A compressed file stays out of text searches of the repository, but its diff no longer shows which walks changed. Mark it as generated for the hosting platform, so that reviews and language statistics leave it out; for GitHub, add a line such as `*.walks.json.gz linguist-generated` to `.gitattributes`.
- **Identical bytes.** The compressed file holds no modification time and a fixed operating system byte, so the same walks give the same bytes with the same Node.js build, and generating them again without a change leaves git clean. A Node.js build with another zlib, such as a newer release or a Linux distribution's build against its own zlib, can compress the same JSON to other bytes. The JSON inside and its key stay the same, and `check` compares only the key.
- **When the model changes.** With `check`, the test fails and names the file once the key no longer matches. The key notices a change to the options, to the model, to a file the model imports, and to a file listed under `sources`. It follows each `from "…"` clause as Quint does, relative to the importing file and with `.qnt` appended, through the files it finds, so an imported file needs no entry under `sources`. List there only a file that shapes the walks and that no model file imports.
- **What the key does not notice.** An edit to the walks inside the file, another Quint version, and a change in how `mves-check` generates walks. After raising either version, run the test once with `MVES_UPDATE=1` and look at the diff.
- **How to regenerate.** Run the test once with `MVES_UPDATE=1`. Without `check`, `storedWalks` simulates each seed, reduces the walks, and writes the file. Commit the new file with the model change.
- **What the walks prove.** They are walks of the model they came from, whether its invariants hold or not, nothing more. `verify` still checks that model, and the coverage assertion still compares the walks with the numbers `verify` reports.

## Reading a failure

```text
airlock.qnt (airlockDesign), seed 42, trace 0: the implementation differs from the model at step 3.
Steps: fill, closeOuter, openOuter
Model:          {"chamber":"Cabin","inner":"Closed","last":"Refused","outer":"Closed"}
Implementation: {"chamber":"Cabin","inner":"Closed","last":"Accepted","outer":"Open"}
```

`replay` stops at the first walk, and the first step in it, at which code and model differ. That is the first difference the walks happen to reach, which need not be the scenario you had in mind: a fault in one command can show first after other steps, or as a different answer to another command. Read the steps before concluding anything, and in a test that expects a failure, match the part that must differ rather than a whole path.

The steps are a reproduction. Decide which side is right by reading the requirement, not by which is easier to change. If the code is wrong, keep the steps as a regression test. If the model is wrong, fix it and run `verify` again, because the properties were proved for the old model.

## Showing the test can fail

A conformance test that has never failed is unproven. Break the code once on purpose, by removing a guard in a subclass or a test double, and assert that `replay` rejects it. Both examples in the package do this. For a broader measure, run a mutation-testing tool such as [Stryker](https://stryker-mutator.io/) over the files the model describes and look at which mutants survive.

## Code that needs a database

Handlers that write through a transaction can be driven the same way: open what the project's integration tests open, run each trace in its own schema, tenant or rolled-back transaction, and read the rows back in `observe`. Keep such a test with the integration tests, and use fewer and shorter traces. The model check itself needs none of this and stays fast.
