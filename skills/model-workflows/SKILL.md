---
name: model-workflows
description: Model a stateful TypeScript feature as a transition system in Quint, check its rules exhaustively with the TLC model checker, replay the model's traces against the real code, and generate the state chart for the docs. Use when a change touches a lifecycle, a multi-step user flow, retries, expiry, or the order of steps between several actors, or when asked to "model this", "verify this flow", "prove this invariant", "can these steps happen in a bad order", or to document states and transitions.
license: MIT
compatibility: Needs Node.js 22.18 or later and the npm packages @reachhaven/mves-check and @informalsystems/quint 0.35. Exhaustive checks need Java 21 or later and download the model checker on first use, or, with --backend veil, Linux or macOS, where Quint installs Veil on first use.
---

# Model a workflow, check it, and tie it to the code

A test checks the cases someone thought of. A model checker checks every order of steps within a stated bound. This skill applies it where order matters: a rule that must hold in every state of a flow, such as "the two doors of an airlock are never open together" or "a worker whose lease expired never overwrites a newer worker's write".

Do not use it for a pure function of its inputs (write a property-based test), for cryptography, or for parsing.

## Setup

```sh
npm install --save-dev @reachhaven/mves-check @informalsystems/quint@0.35
npx mves-check init models/airlock   # a complete, runnable starter to copy from
node --test models/airlock/airlock.test.mts
```

Name TypeScript files that tests run `.mts` (and `.test.mts`), as the starter does: Node.js then runs them as ES modules whatever the `type` in `package.json`. Code that already exists as `.ts` keeps its name; [conformance testing](references/conformance.md#importing-the-code-under-test) shows how a test imports it, also under `"type": "commonjs"`.

## The workflow

1. **Find the promise in the code.** Read the handlers, the stored state and the existing tests. Write the rule as one plain sentence, and the harm if it breaks as another. Take the smallest part of the system that can break the rule. Note every place where a step ends and another actor can act: a transaction boundary, an awaited call, a message in flight.

2. **Write the model** in Quint, next to the code or its docs. Read [the Quint notes](references/quint.md) first, and [the modelling principles](references/principles.md) when a choice is unclear.
   - State variables hold what the rule talks about and what the next step depends on. Nothing else.
   - Every input is an action that is possible in every state: it is either carried out or refused, and the answer is part of the state. This is what lets a replay test refusals too.
   - What another actor or the environment may do (time out, retry, answer late, lose a message) is an action of its own.
   - A step that the code performs in two transactions is two actions.
   - Bounds (two workers, three grants of a lease) are constants. Say why they suffice.
   - Give every variable, action and property a `///` comment in the reader's words. The comments become the documentation.

3. **State the properties.**
   - `invariant`: what never happens.
   - `observation`: something good that must be reachable. Without one, a model in which nothing ever happens passes every invariant.
   - `temporal`: what eventually happens. State the fairness assumption it needs in the property itself.

4. **Check the model.**

   ```sh
   npx mves-check verify models/lease.qnt --main leaseDesign
   npx mves-check verify models/lease.qnt --main leaseDesign --temporal leaseIsFreedAgainIfLeasesExpire
   ```

   A violated property comes with the shortest sequence of steps that breaks it. Decide whether the code can take each of those steps. If one cannot happen, the model is wrong: fix the model. If all can, it is a finding: report it in the code's terms and do not change product code unless asked. Never weaken a property or a model to make a check pass. A module that describes the code as it is keeps its violated invariant: replay it against the code and chart it as it stands, since walks and charts do not check invariants. `verify` takes from under a minute to several minutes per module: run it in the background or with a timeout of ten minutes or more ([tools](references/tools.md#what-runs-where)).

5. **Show that each check can fail.** Add a variant module that removes one guard the rule depends on, and confirm the check breaks.

   ```sh
   npx mves-check verify models/lease.qnt --main leaseNoFencing --expect-violation noStaleOverwrite
   ```

   A check that was never seen failing proves nothing.

6. **Tie the model to the code** with a test in the project's own test runner. Read [conformance testing](references/conformance.md). In short: `simulate` produces traces of the model, a driver maps each model action to a call of the real code, and `replay` compares what the code shows with what the model says after every step. Assert that the traces cover the states and transitions that `verify` counted with TLC (Veil in Quint 0.35.0 counts no transitions). When generating the walks is slow, keep the reduced walks in the repository with `storedWalks`. Then break the code on purpose once and confirm the test catches it.

7. **Generate the documentation.** Put the property table, a state chart and a transition table into the docs between `<!-- mves:begin NAME -->` and `<!-- mves:end NAME -->` lines (the blocks `properties`, `chart` and `transitions`), from the test (`evidenceTable`, `stateChart`, `transitionTable`) or with

   ```sh
   npx mves-check verify models/lease.qnt --main leaseDesign --file docs/lease.md
   npx mves-check chart models/lease.qnt --main leaseDesign --vars holder --file docs/lease.md
   ```

   Add `--check` to run either in CI: it changes nothing and fails while the docs are out of date, so they cannot drift from the model. `verify` also fails while a property is violated.

8. **Report and record.** Tell the user the rule, the bounds, the numbers (states, transitions, traces replayed), what was found, how to run it again, and what the model leaves out. Next to the model, record which files and functions it describes and the version of them that was last confirmed: the commit, or in a project without version control, the SHA-256 hash of each file. A model that passes while describing code that no longer exists is worse than no model.

## Reading results

- "holds" is a statement about the model within its bounds. It carries over to the code as far as the replay test covers the model.
- A counterexample step names the action with the arguments it was called with, such as `reserve(1)`, and the state it led to.
- A counterexample that ends in `stuttering` or `back to state N` is a behaviour that goes on for ever without the promised event. It usually means a missing fairness assumption or a real starvation.
- A replay failure names the trace, the steps taken, and both values. It is reported at the first step where code and model differ in some walk, which need not be the scenario you had in mind: read its steps. Replaying the same seed reproduces it.

## Further references

- [Tools, versions and limits](references/tools.md): what runs where, what to use when this approach does not fit.
