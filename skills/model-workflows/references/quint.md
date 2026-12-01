# Quint in one page

[Quint](https://quint.sh/) is a specification language with the semantics of TLA+ and a syntax close to TypeScript. It has a type checker, a random simulator, and a link to the TLC model checker. This page shows the constructs a workflow model needs. For anything beyond it, read the language reference at <https://quint.sh/docs/lang> or install the Quint project's own agent skills (`quint-lang`, `quint-modeling`, `quint-verification`) from <https://github.com/quint-co/quint/tree/main/skills>.

## A complete model

A shared printer with a queue. It shows every construct listed below and passes `quint typecheck` as it stands.

```quint
/// A shared printer with a queue of jobs.
module printer {
  // A sum type names the values a variable can take. A variant can carry a value.
  type Status = New | Waiting | Printing | Done | Cancelled
  type Device = Idle | Busy(str)
  type Outcome = Accepted | Refused

  // Constants bound the model. The modules at the end give them values.
  const Jobs: Set[str]
  const CancelFreesPrinter: bool

  /// Where each job stands.
  var status: str -> Status
  /// What the printer is doing.
  var device: Device
  /// What the last command was answered with.
  var last: Outcome

  // A tuple of all variables, for fairness conditions.
  val vars = (status, device, last)

  // A pure definition depends on its arguments only.
  pure def isOpen(s: Status): bool = s == Waiting or s == Printing

  // A val reads the state.
  val printing = Jobs.filter(j => status.get(j) == Printing)

  action init = all {
    status' = Jobs.mapBy(_ => New),
    device' = Idle,
    last' = Accepted,
  }

  // What a refused command does, written once.
  action refuse = all { status' = status, device' = device, last' = Refused }

  /// A user submits a job.
  action submit(j: str): bool =
    if (status.get(j) == New)
      all { status' = status.set(j, Waiting), device' = device, last' = Accepted }
    else refuse

  /// The printer takes a waiting job.
  action start(j: str): bool =
    if (status.get(j) == Waiting and device == Idle)
      all { status' = status.set(j, Printing), device' = Busy(j), last' = Accepted }
    else refuse

  /// The printer finishes its job.
  action finish =
    match device {
      | Busy(j) => all { status' = status.set(j, Done), device' = Idle, last' = Accepted }
      | Idle => refuse
    }

  /// A user cancels a job that is not finished yet.
  action cancel(j: str): bool =
    if (isOpen(status.get(j)))
      all {
        status' = status.set(j, Cancelled),
        device' = if (device == Busy(j) and CancelFreesPrinter) Idle else device,
        last' = Accepted,
      }
    else refuse

  // One step: pick a job and a command for it, or let the printer finish.
  action step = any {
    nondet j = oneOf(Jobs)
    any { submit(j), start(j), cancel(j) },
    finish,
  }

  /// The printer works on at most one job.
  invariant oneJobAtATime = printing.size() <= 1

  /// The printer is busy with exactly the job that is printing.
  invariant deviceMatchesStatus = match device {
    | Idle => printing == Set()
    | Busy(j) => printing == Set(j)
  }

  /// A job can be printed to the end.
  observation aJobIsDone = Jobs.exists(j => status.get(j) == Done)

  /// The printer does not stay busy for ever, provided it finishes what it starts.
  temporal printerIsFreedAgain = weakFair(finish, vars) implies always(eventually(device == Idle))
}

/// The design: two jobs, and cancelling the job in the printer frees the printer.
module printerDesign {
  import printer(Jobs = Set("a", "b"), CancelFreesPrinter = true).*
}

/// A broken variant: cancelling leaves the printer busy with a job that is gone.
module printerStuck {
  import printer(Jobs = Set("a", "b"), CancelFreesPrinter = false).*
}
```

`printerDesign` has 48 reachable states and keeps both invariants. `printerStuck` breaks `deviceMatchesStatus` after submit, start and cancel of the same job.

## What to remember

| Construct | Meaning |
| --- | --- |
| `var x: T` | A state variable. `x' = e` gives its value after the step. |
| `action a = all { ... }` | A step. Every condition must hold and every variable must be assigned, in each branch. |
| `any { a, b }` | One of the actions, chosen by the checker. |
| `nondet v = oneOf(S)` | A value from the set `S`, chosen by the checker. It precedes the action that uses it. |
| `if (c) a else b` | Both branches must assign the same variables. |
| `match v { \| A => e \| B(w) => f }` | Case distinction over a sum type. |
| `pure def`, `val`, `def` | A function of its arguments, a value read from the state, and a function that reads the state. |
| `const C: T` and `import m(C = v).*` | A parameter of a module, and a module that fixes it. Check the importing module with `--main`. |
| `invariant p = e` | A condition on every reachable state. |
| `observation p = e` | A condition some reachable state must satisfy. |
| `temporal p = e` | A property of whole behaviours, built from `always`, `eventually`, `weakFair(a, vars)` and `strongFair(a, vars)`. |

Sets: `Set(1, 2)`, `S.map(f)`, `S.filter(f)`, `S.exists(f)`, `S.forall(f)`, `S.contains(x)`, `S.union(T)`, `S.size()`, `1.to(3)`.
Maps: `S.mapBy(k => v)`, `m.get(k)`, `m.set(k, v)`, `m.keys()`.
Records and tuples: `{ name: "a", count: 1 }`, `r.name`, `{ ...r, count: 2 }`, `(a, b)`, `t._1`.
Lists: `[1, 2]`, `l.append(x)`, `l.length()`, `l[0]`.

## Pitfalls

- `or`, `and` and `implies` bind more loosely than `=`. Write `x' = (a or b)`, not `x' = a or b`.
- An action that leaves a variable unassigned in one branch is rejected by the type checker with an "effect" error. Assign every variable in every branch, and write `x' = x` for "unchanged".
- Equality is `==`. A single `=` appears only in definitions and in `x' = e`.
- Integers are unbounded. A counter needs a guard such as `n < Max`, or the state space is infinite and the check does not end.
- The simulator checks invariants only. Temporal properties are checked by `verify` with TLC.
- `quint run` finds a violation at random, so its counterexample is not the shortest. `mves-check verify` uses TLC with one worker, which searches breadth-first and reports a shortest one.

## Commands

```sh
npx quint typecheck model.qnt                     # syntax and types, in a second
npx quint run model.qnt --main design             # random walks, checking the invariants
npx mves-check verify model.qnt --main design     # every state, with TLC
npx quint docs model.qnt                          # the doc comments as Markdown
```
