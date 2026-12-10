# Modelling and verification of embedded systems

This repository holds two things: a course for learning the methods, and a tool for applying them.

- **An open course** for students and engineers who want to learn how to model embedded systems and verify them: transition systems, time and continuous dynamics, linear-time properties, automata, temporal logic and model checking. It has nine chapters of lecture notes with worked examples and exercises with solutions, a slide deck and a self-test for each chapter, and an overview of where the field stands, dated. Read it at <https://reachhaven.github.io/modelling-verification-embedded-systems/>. The course is an independent work: its choice of topics was inspired by the lecture *Modeling and Verification of Embedded Systems* of Prof. Dr. Majid Zamani at the Technical University of Munich, and it reproduces none of that lecture's material ([credits](#credits-and-licence)).
- **`mves-check`**, an npm package and an [agent skill](#agent-skill) for developers and their coding agents who want to apply these methods to a real TypeScript project: model a stateful feature in [Quint](https://quint.sh/), check it exhaustively with the [TLC](https://github.com/tlaplus/tlaplus) model checker, replay the model's walks against the code, and generate the state chart for the documentation.

The [lab](https://reachhaven.github.io/modelling-verification-embedded-systems/lab/01-verify-typescript/) connects the two. It takes the airlock of Chapter 2 and checks a TypeScript controller for it with the package, step by step.

## Verify a TypeScript workflow

```sh
npm install --save-dev @reachhaven/mves-check @informalsystems/quint@0.35
npx mves-check init models/airlock
node --test models/airlock/airlock.test.mts
```

`init` copies a complete example: a model, the class it specifies, and a test that holds them together. Its files end in `.mts`, so Node.js runs them as ES modules whatever the `type` of your `package.json`. Code that already exists as `.ts` keeps its name: a test imports it with the ending written out (`../src/giftCard.ts`), and in a project with `"type": "commonjs"`, which `npm init -y` writes, after a load hook that [conformance testing](skills/model-workflows/references/conformance.md#importing-the-code-under-test) shows. Node.js 22.18 or later runs everything except the exhaustive check, which needs Java 21 or later and downloads the model checker on first use. Two of the starter's tests run that check. On Linux and macOS, `--backend veil` runs the check with [Veil](https://github.com/verse-lab/veil) instead of TLC, without Java. With Quint 0.35.0, Veil reports no transitions and no action names, which the starter's tests check, so they keep TLC ([Veil](skills/model-workflows/references/tools.md#veil)).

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

A violated invariant comes with a shortest sequence of steps that breaks it, and a violated temporal property with a behaviour that breaks it. Each step names the action with the arguments it was called with, such as `reserve(1)`, and the state it led to, with variants written as in Quint, such as `hold = Held(1)`. With `--file docs/airlock.md`, `verify` also writes the table into the lines between `<!-- mves:begin properties -->` and `<!-- mves:end properties -->` of that file, and with `--check` it changes nothing and fails while they are out of date. The exit code is 0 when every property holds and every observation is reached, 1 when a property is violated or an observation is never reached, and 2 on any error, a document that is out of date under `--check` among them. `npx mves-check --help` lists the commands, `chart` among them. In a test, the package's functions do the rest:

- `verify` runs the same check and returns `{ spec, main, ok, states, transitions, depth, verdicts }`, with one verdict `{ name, kind, holds, doc, counterexample }` per property ([the types](skills/model-workflows/references/tools.md#the-result-of-verify)). `evidenceTable` turns the result into the table above.
- `simulate` walks the model at random, whether its invariants hold or not. `replay` drives your code through the walks and reports the first step at which code and model disagree. `coverage` counts the states and steps the walks took, to compare with the numbers of `verify`.
- `reduce` keeps a small set of the walks, each cut after its last new step, with the same coverage. For the lease example, 2,000 walks of 60,000 steps become 293 walks of 6,393 steps.
- `storedWalks` keeps the reduced walks in a file of your repository and reads them from there while the model, the files it imports and the options stay the same, so a test run needs no simulator. With `check`, the test fails once one of them changed, until the file is generated again. An edit to the walks in the file, another Quint version or another version of this package goes unnoticed: generate the file again after raising either version. A file name ending in `.gz` keeps the walks compressed with gzip: those 293 walks take 3.1 MB as JSON and 43 KB compressed.
- `stateChart`, `transitionTable` and `updateDocument` keep a Mermaid chart and a transition table in your Markdown documentation and fail a test when they are out of date. A state's label shows its variables with their values as a reader writes them, such as `hold = Held(1), seen = {1, 2}`, unless you pass a label of your own. `mves-check chart --vars hold,seen` shows only the listed variables, and `variablesLabel(["hold", "seen"])` gives a test the same label.

The lab walks through the workflow. [Conformance testing](skills/model-workflows/references/conformance.md) covers `reduce` and `storedWalks`. The two examples are complete and tested:

| Example | Shows |
| --- | --- |
| [`examples/airlock`](examples/airlock) | Commands that are accepted or refused, invariants, reachability, a broken variant, full transition coverage, a generated property table and chart. |
| [`examples/lease`](examples/lease) | Several actors, a failure the actors cannot see, fencing tokens, a liveness property and the fairness assumption it needs, a chart through a projection. |

### What it checks and what it does not

The package checks models of stateful features: the order of steps, the guards that accept or refuse them, lifecycles, and steps of several actors that interleave. TLC checks the model's invariants in every reachable state and its temporal properties on every behaviour, and the replay test holds the TypeScript code to the model on every step the walks take.

The course teaches more than the package checks. Real time, continuous dynamics and hybrid systems (Chapter 3), branching-time logic (CTL) and controller synthesis (Chapter 9) have no counterpart in it.

A check that holds is a statement about the model, within the bounds the model was checked with. The replay test carries it over to the code for every step the walks took. Behaviour the model has no action for is not covered, and neither are larger bounds. Reports should say so.

## Agent skill

The package ships the workflow as an [Agent Skill](https://agentskills.io/): when to model, how to write the model, how to read a counterexample, how to tie the model to the code, and what to report.

```sh
npx @reachhaven/mves-check install-skill claude   # into .claude/skills/model-workflows
npx @reachhaven/mves-check install-skill agents   # into .agents/skills/model-workflows
```

Other agents can read [`skills/model-workflows/SKILL.md`](skills/model-workflows/SKILL.md) directly. To make agents reach for it, add a line like this to the project's `AGENTS.md`:

```markdown
When a change touches a lifecycle, a multi-step flow, retries, expiry or the order of steps between actors,
use the model-workflows skill: model the rule, check it, and keep the replay test and the generated chart up to date.
```

## Develop

```sh
npm ci
npx playwright install chromium   # the site build draws its diagrams in Chromium
npm run check                     # types, unit tests, both examples, site build
npx playwright test               # browser tests of the built site
npm run dev                       # the course at http://localhost:4321/modelling-verification-embedded-systems/
```

The course lives in `src/content/docs`: `script/` holds one Markdown file per chapter, whose `<section class="slide">` blocks are also its slide deck, `tests/` holds the self-tests and `lab/` the lab. The package source is `lib/`, compiled to `dist/`. The site is built into `site/`. [`AGENTS.md`](AGENTS.md) has the rules for contributions and how a release is made.

## Credits and licence

The [credits page](https://reachhaven.github.io/modelling-verification-embedded-systems/credits/) names what the course draws on, the lecture of Prof. Dr. Majid Zamani and the textbook *Principles of Model Checking* by C. Baier and J.-P. Katoen, and what it does not contain. The course is not affiliated with or endorsed by either. Everything in this repository is released under the [MIT License](LICENSE).
