# Tools, versions and limits

## What runs where

| Step | Tool | Needs |
| --- | --- | --- |
| Type-check and simulate a model, produce traces | [Quint](https://quint.sh/) (`@informalsystems/quint`, 0.35) | Node.js only, with the default `typescript` simulator |
| Check every reachable state, and temporal properties | [TLC](https://github.com/tlaplus/tlaplus), run through `quint verify --backend tlc` | Java 21 or later. The first run downloads the Apalache distribution that carries TLC into `~/.quint` |
| The same without Java, with `--backend veil` ([Veil](#veil)) | [Veil](https://github.com/verse-lab/veil), a model checker written in Lean 4, run through `quint verify --backend veil` | Linux or macOS, with `git`, `curl`, `npm` and, on Linux, `unzip` on the `PATH`. The first run, or `npx quint veil install`, installs Lean and Veil into `~/.quint/veil`. On the machine measured below that took 12 minutes, 4.4 GiB of memory at the peak and 5.1 GB of disk |
| Replay traces against code, charts, document blocks | mves-check (`@reachhaven/mves-check`) | Node.js 22.18 or later, which runs TypeScript tests (`.mts`) without a build step. No other dependency |

`verify` runs the model checker once for the invariants and the module's own observations, once more per temporal property and per observation of a named instance (`a::name`), and, when one of several invariants is violated, once per invariant (so that each gets its own counterexample, with TLC a shortest one) and once for the observations. Without invariants and without observations of the module's own, as for a temporal property alone or `--expect-violation` of a temporal property, the first run would check nothing and is left out: the run of the temporal property explores the same states and gives their numbers. Where TLC stops at a violation before it has explored every state, the result has no numbers; it does so for a property of the form `always(p)`, which it checks like an invariant. Each run starts a Java service to translate the model, which costs most of the time: on a machine with 10 cores and a load average below 1.3, a command of one run took 16.5 to 21.4 seconds whether the model had 8 states or 224, with a peak of 460 MiB of memory. Measured with `mves-check verify`, one command at a time:

| Module | Runs | Time |
| --- | --- | --- |
| `airlockDesign`, every property holds | 1 | 16.5 s |
| `leaseDesign`, every property holds | 1 | 17.0 s |
| `leaseDesign` with one temporal property | 2 | 28.2 s |
| `leaseDesign`, `--expect-violation leaseIsFreedAgain` | 1 | 21.4 s |
| the gift card of [conformance testing](conformance.md), one of three invariants violated | 5 | 65.0 s |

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

### Veil

With `backend: "veil"`, or `--backend veil` on the command line, `verify` makes the same runs with Veil's model checker. Veil compiles a checker for the model and the properties of each run, and Quint keeps the four checkers it used last. A run whose checker is still kept skips the compilation. `mves-check verify` of `airlockDesign`, measured on the machine above with the two backends alternating, one command at a time, at a load average of 1.8 to 3.1:

| Backend | Time | Peak memory |
| --- | --- | --- |
| TLC | 16.5 and 18.7 s | 430 MiB |
| Veil, compiling its checkers | 65.5 s | 1.5 GiB |
| Veil, with its checkers kept | 10.3 and 10.7 s | 120 to 280 MiB |

Each run of `quint verify` by itself, on `airlockDesign` and `leaseDesign`, took 6.0 to 7.1 s and 96 to 132 MiB with a kept checker (14 runs), and 55 to 61 s and 1.3 to 2.2 GiB while compiling (4 runs). So Veil is faster and lighter where the model and its properties have not changed since their last check and their checkers are still kept, and slower and heavier for the first check after each change. A search for observations takes further checkers: one per round, and each round looks for the observations that no earlier round reached. So a test suite that checks several modules soon needs more than four checkers, and then compiles them again every time it runs. The fork's release below reads the number of checkers to keep from the environment variable `QUINT_VEIL_CHECKERS`, such as `QUINT_VEIL_CHECKERS=12`. Veil searches for violated invariants on every core, so its counterexample is not always a shortest one.

What Veil reports depends on the Quint release. Quint 0.35.0 leaves out:

- The transitions and the depth. The table reads "8 reachable states, all explored", and a coverage test has no transition count from `verify` to compare with.
- The action names. Each step of a counterexample after `init` is `step`, with the values as `readable` writes them, such as `setter = SetBy(bob)`.

The release [0.35.0-haven.4](https://github.com/reachhaven/quint/releases/tag/v0.35.0-haven.4) of the fork reachhaven/quint reports both, and this repository's own tests use it. `verify` asks for the action names with `quint verify --mbt` where `quint verify --help` lists that option, which Quint 0.35.0 does not.

- The transitions and the depth, as TLC with one worker counts them: `airlockDesign` gives 8 states, 48 transitions and a depth of 4 with either backend. TLC counts a step once more for each further disjunct of its guard that holds, so it counts more transitions than Veil on a model with such a guard. A step `all { or { x < 2, x >= 0 }, x' = (x + 1) % 3 }` from `x' = 0` gives TLC 5 transitions and Veil 3, one for each of the 3 states.
- The action of each step as `quint run --mbt` records it, which is how `simulate` names the steps of its traces, with the values that the step's `nondet`s picked: `openOuter`, `openInner`, or `step(s = Fast, who = bob)` for a `step` that picks `s` and `who` and then calls `setSpeed(who, s)`. TLC names such a step after the action it calls, with its arguments: `setSpeed("ann", Fast)`.

The release refuses `--mbt` for a model whose `init` or `step` reaches a `nondet` of a polymorphic type, such as `nondet picked = choices.oneOf()` in an action `tick(choices)` whose parameter has no type. `verify` then checks the model without `--mbt`, and each step of a counterexample after `init` is `step`, as with Quint 0.35.0. A signature with concrete types, such as `action tick(choices: Set[int]): bool`, keeps the action names. A type parameter, as in `Set[a]`, does not.

With either release, a run of a temporal property by itself gives no numbers, and its counterexample names no action: each step after `init` is `step`, and it ends with `back to state N`, the state the behaviour returns to for ever.

To use the fork's release in a project, install its tarball in place of `@informalsystems/quint`. npm 12 installs a tarball from a URL only when the project's `.npmrc` allows it, with the line `allow-remote=root`:

```sh
echo "allow-remote=root" >> .npmrc
npm install --save-dev https://github.com/reachhaven/quint/releases/download/v0.35.0-haven.4/informalsystems-quint-0.35.0-haven.4.tgz
```

Veil came to Quint in version 0.35 and has open issues. In one, [quint#2096](https://github.com/quint-co/quint/issues/2096), Veil misses a violation because two states of an `int` variable whose values differ by a multiple of 2^62 count as one. TLC stays the default.

## The result of `verify`

```ts
verify(spec: string, options?: {
  main?: string;          // the module; defaults to the one named like the file
  invariants?: string[];  // defaults to every invariant of the module
  temporal?: string[];    // defaults to none, because each takes a run of its own
  observations?: boolean; // search for a state that shows each observation; defaults to true
  backend?: "tlc" | "veil"; // the model checker; defaults to "tlc"
}): Promise<{
  spec: string;
  main: string;
  ok: boolean;            // every property holds and every observation is reached
  states?: number;        // distinct reachable states, when the whole state space was explored
  transitions?: number;   // steps out of reachable states, one per enabled action instance, likewise; with Veil, from the fork's release only
  depth?: number;         // the longest of the shortest paths from the initial state, in states; likewise
  verdicts: {             // the invariants, then the observations, then the temporal properties
    name: string;
    kind: "invariant" | "observation" | "temporal";
    holds: boolean;       // for an observation: reached
    doc?: string;         // the property's `///` comment
    counterexample?: {    // for a violated invariant or temporal property
      action: string;     // "init", the action with its arguments such as "reserve(1)", "stuttering" or "back to state N";
                          // with Veil, the action and its picks such as "step(s = Fast, who = bob)" (see Veil), or "step"
      state: Record<string, string>; // each variable's value as TLC prints it, with variants as Quint writes them: Held(1);
                                     // with Veil, as readable writes it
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
| 2 | An error: a mistake in the arguments, a missing file, a failure of Quint, Java or Veil, or, with `--check`, a document that is out of date. The code then says nothing about the properties. After a stale document, the printed table still shows them. |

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
