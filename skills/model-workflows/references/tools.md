# Tools, versions and limits

## What runs where

| Step | Tool | Needs |
| --- | --- | --- |
| Type-check and simulate a model, produce traces | [Quint](https://quint.sh/) (`@informalsystems/quint`, 0.35) | Node.js only, with the default `typescript` simulator |
| Check every reachable state, and temporal properties | [TLC](https://github.com/tlaplus/tlaplus), run through `quint verify --backend tlc` | Java 21 or later. The first run downloads the Apalache distribution that carries TLC into `~/.quint` |
| Replay traces against code, charts, document blocks | mves-check (`@reachhaven/mves-check`) | Node.js 22.18 or later, which runs TypeScript tests (`.mts`) without a build step. No other dependency |

`verify` runs the model checker once for the invariants and the module's own observations, once more per temporal property and per observation of a named instance (`a::name`), and, when one of several invariants is violated, once per invariant (so that each gets its own shortest counterexample) and once for the observations. Without invariants and without observations of the module's own, as for a temporal property alone or `--expect-violation` of a temporal property, the first run would check nothing and is left out: the run of the temporal property explores the same states and gives their numbers. Where TLC stops at a violation before it has explored every state, the result has no numbers; it does so for a property of the form `always(p)`, which it checks like an invariant. Each run starts a Java service to translate the model, which costs most of the time: on a machine with 10 cores and a load average below 1.2, one run took 41 to 47 seconds whether the model had 8 states or 224. Measured with `mves-check verify`:

| Module | Runs | Time |
| --- | --- | --- |
| `airlockDesign`, every property holds | 1 | 45 s |
| `leaseDesign`, every property holds | 1 | 43 s |
| `leaseDesign` with one temporal property | 2 | 90 s |
| `leaseDesign`, `--expect-violation leaseIsFreedAgain` | 1 | 41 to 47 s |
| the gift card of [conformance testing](conformance.md), one of three invariants violated | 5 | 228 s |

The time grows with the load of the machine and with the state space. Run `verify` in the background, or give the shell call a timeout of ten minutes or more, and check each module once rather than once per question. Simulation and replay take seconds. This is why the model check and the conformance test are separate tests: the conformance test can run on every change without Java, the model check where Java is available.

Traces use the [Informal Trace Format](https://apalache-mc.org/docs/adr/015adr-trace.html), a documented JSON format. Quint's option that adds action names to traces (`--mbt`) is marked experimental, so pin the Quint minor version and rerun the examples when you raise it.

`simulate`, `storedWalks` and `mves-check chart` run `quint run --no-invariant`. By itself, `quint run` checks the invariants of the module and stops at the first state that breaks one. A walk is a walk of the model whatever its invariants say, so a module that describes code with a known violation can still be replayed and charted. `verify` is what checks the invariants.

A `Trace` keeps its ITF document as `itf`. `storedWalks` keeps reduced walks in a file of the project, one ITF document per line (see [conformance testing](conformance.md)):

```ts
storedWalks(spec: string, file: string, options?: {
  main?: string; step?: string; traces?: number; maxSteps?: number; backend?: "typescript" | "rust"; // as for simulate
  seeds?: number[];   // one simulation per seed, defaults to [1]
  sources?: string[]; // further files whose text goes into the key, besides the model and the files it imports
  check?: boolean;    // fail on a missing or stale file instead of generating it again
}): Promise<Trace[]>
```

The walks are read from `file` without starting Quint while the key matches. The key is SHA-256 over the options and the texts, with LF line endings, of the model, of every file it imports, and of the `sources`. The imported files are found as Quint finds them, without running Quint: each `from "…"` clause outside comments and strings names a file relative to the folder of the importing file, with `.qnt` appended, and the files found are read for their own clauses in turn. The key does not cover the walks inside the file, so an edit to them goes unnoticed, nor the Quint version, nor how `mves-check` generates walks: regenerate the file after raising either version. A `file` whose name ends in `.gz` holds the same JSON compressed with gzip, written with the same bytes for the same walks and Node.js build.

## The result of `verify`

```ts
verify(spec: string, options?: {
  main?: string;          // the module; defaults to the one named like the file
  invariants?: string[];  // defaults to every invariant of the module
  temporal?: string[];    // defaults to none, because each takes a run of its own
  observations?: boolean; // search for a state that shows each observation; defaults to true
}): Promise<{
  spec: string;
  main: string;
  ok: boolean;            // every property holds and every observation is reached
  states?: number;        // distinct reachable states, when the whole state space was explored
  transitions?: number;   // steps out of reachable states, one per enabled action instance, likewise
  depth?: number;         // the longest of the shortest paths from the initial state
  verdicts: {             // the invariants, then the observations, then the temporal properties
    name: string;
    kind: "invariant" | "observation" | "temporal";
    holds: boolean;       // for an observation: reached
    doc?: string;         // the property's `///` comment
    counterexample?: {    // for a violated invariant or temporal property
      action: string;     // "init", the action with its arguments such as "reserve(1)", "stuttering" or "back to state N"
      state: Record<string, string>; // each variable's value as TLC prints it, with variants as Quint writes them: Held(1)
    }[];
  }[];
}>
```

`evidenceTable(result)` returns the table that `mves-check verify` prints: a line with the module and the numbers, then one row per verdict with its name, kind, result and `///` comment. `formatCounterexample(verdict.counterexample)` returns the numbered steps the command prints below it. To keep the table in the docs from a test, write it into a block as the airlock starter does:

```ts
import { fileURLToPath } from "node:url";
import { evidenceTable, updateDocument, verify } from "@reachhaven/mves-check";

// The files next to this test, whatever folder the test runs from.
const spec = fileURLToPath(new URL("./airlock.qnt", import.meta.url));
const readme = fileURLToPath(new URL("./README.md", import.meta.url));

const result = await verify(spec, { main: "airlockDesign" });
await updateDocument(readme, { properties: evidenceTable(result) }, { check: !process.env.MVES_UPDATE });
```

From the command line, `mves-check verify ... --file docs/lease.md` writes the same block, `properties`, and `--check` fails while it is out of date.

The exit codes of `mves-check`:

| Code | Meaning |
| --- | --- |
| 0 | The command did its work. For `verify`, every property holds and every observation is reached, or, with `--expect-violation`, the named property is violated. |
| 1 | For `verify`, a property is violated or an observation is never reached, or, with `--expect-violation`, the named property holds. |
| 2 | An error: a mistake in the arguments, a missing file, a failure of Quint or Java, or, with `--check`, a document that is out of date. The code then says nothing about the properties. After a stale document, the printed table still shows them. |

## Labels for charts

`stateChart` and `transitionTable` draw one box per label of a state. The default label, `variablesLabel()`, shows every variable as `name = value`, with the value as `readable` writes it: a variant as `Held(1)`, a set as `{1, 2}`, a map as `{a: 1}`, a record as `{balance: 1, frozen: true}`. `variablesLabel(["hold", "seen"])` shows only those variables, the label of `mves-check chart --vars hold,seen`, so a test draws the chart the command draws:

```ts
import { stateChart, transitionTable, variablesLabel } from "@reachhaven/mves-check";

const label = variablesLabel(["holder"]);
const blocks = { chart: "```mermaid\n" + stateChart(walks, { label }) + "\n```", transitions: transitionTable(walks, { label }) };
```

A variable is named as in a trace: by the last part of its qualified name, such as `holder`, or, where two instances of one module both have it, by as many parts as tell them apart, such as `a::count` and `b::count`.

## What a result means

- An invariant that holds was checked in every reachable state of the model, for the constants of the module you named. Nothing is implied for larger constants.
- TLC is asked not to report deadlocks. A state without a successor is not an error by itself. If the flow must never get stuck, give every final state an explicit action that changes nothing, and state an invariant or an observation about the others.
- A temporal property is checked over infinite behaviours, including ones that stop moving. Without a fairness assumption almost every "eventually" is false.
- Coverage numbers compare traces with the model, not with the code. Code paths the model has no action for are not exercised.

## When to use something else

| Situation | Better fit |
| --- | --- |
| The project already has TLA+ specifications | Keep them and check them with TLC directly. Use this package for new models, or port a model when you want traces for a replay test. |
| A property must hold for every size, not up to a bound | An inductive invariant with `quint verify --inductive-invariant`, or a proof assistant. |
| The property is about amounts of time (deadlines, timeouts racing each other) | A timed-automata checker such as UPPAAL. See the modelling principles for when plain ordering is enough. |
| The question is whether a cryptographic protocol leaks or can be forged | A protocol verifier such as Tamarin or ProVerif. A workflow model treats cryptography as given. |
| A pure function must be right for all inputs | Property-based testing with [fast-check](https://fast-check.dev/). |
| The implementation already is a state machine library object | Its own test tooling may generate paths directly, for example `xstate/graph` for XState machines. |

## Where the states and transitions are defined

The Quint model is the single definition. Its sum types are the vocabulary of states, its actions are the transitions, and its `///` comments are their meaning. The chart, the transition table and the property table in the documentation are generated from it and checked in CI, and the replay test holds the code to it. Do not maintain a second list of states by hand.

If the project keeps a data model in another language (JSON Schema, LinkML, a database schema), let it own the shape of stored records and the names of status values, and let the model own how those values change. A replay test then catches a status value that one side has and the other lacks.
