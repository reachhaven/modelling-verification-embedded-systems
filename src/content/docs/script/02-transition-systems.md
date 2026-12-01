---
title: "2 · Transition systems"
description: How to describe a reactive system as a graph of states and steps, where its states come from, and what happens when components run side by side.
---

A model checker cannot read a datasheet or a pull request. It needs a mathematical object that says which situations a system can be in and which steps take it from one situation to the next. This chapter introduces that object, the transition system, and shows how programs, circuits and concurrent components are turned into one.

[Open the slides](../../slides/02-transition-systems/) · [Test yourself](../../tests/02-transition-systems/)

## A running example: the airlock

An airlock connects a pressurised cabin to the vacuum outside. It has an inner door, an outer door and a chamber between them that is either at cabin pressure or evacuated. The crew can open and close each door, vent the chamber and fill it again.

Everyone knows the rule such a device must obey: the two doors are never open at the same time. Before we can ask whether a controller design obeys it, we have to write the design down precisely. We record three facts about each moment: whether the inner door is open, whether the outer door is open, and the pressure in the chamber. One assignment of values to these three facts is a **state**. A change from one state to another is a **transition**, and we label it with the **action** that causes it.

## The definition

<section class="slide">

### Transition system

A transition system is a tuple $T = (S, \mathit{Act}, \to, I, \mathit{AP}, L)$ with

- a set of **states** $S$,
- a set of **actions** $\mathit{Act}$,
- a **transition relation** ${\to} \subseteq S \times \mathit{Act} \times S$,
- a set of **initial states** $I \subseteq S$,
- a set of **atomic propositions** $\mathit{AP}$,
- a **labelling function** $L : S \to 2^{\mathit{AP}}$.

We write $s \xrightarrow{a} s'$ for $(s, a, s') \in {\to}$.

</section>

The first four components describe behaviour: where the system can start and how it can move. The last two describe observation. An atomic proposition is a yes-or-no fact we care about, such as "the inner door is open", and $L(s)$ is the set of propositions that hold in state $s$. Properties will later be written in terms of $\mathit{AP}$ only, so the choice of propositions decides what can be said about the system at all.

A transition system is **finite** when $S$, $\mathit{Act}$ and $\mathit{AP}$ are finite. Everything a model checker explores exhaustively is finite, but the definition does not require it, and Chapter 3 uses infinite state sets for time and physical quantities.

<section class="slide">

### The airlock as a transition system

```mermaid
flowchart LR
  start(( )) --> s0
  s0(("s0<br/>sealed, cabin"))
  s1(("s1<br/>inner open"))
  s2(("s2<br/>sealed, vacuum"))
  s3(("s3<br/>outer open"))
  s0 -- openInner --> s1
  s1 -- closeInner --> s0
  s0 -- vent --> s2
  s2 -- fill --> s0
  s2 -- openOuter --> s3
  s3 -- closeOuter --> s2
```

$\mathit{AP} = \{\mathit{innerOpen}, \mathit{outerOpen}, \mathit{vacuum}\}$, for example $L(s_3) = \{\mathit{outerOpen}, \mathit{vacuum}\}$.

</section>

Three two-valued facts give $2^3 = 8$ combinations, yet the diagram has four states. The other four, such as "both doors open", are states of the system in the sense of the definition if we choose $S$ to be all combinations. They are simply not reachable from the initial state. The distinction matters: a requirement is violated only by behaviour that can actually occur.

## Successors, determinism and why models branch

<section class="slide">

### Successors and predecessors

$$
\mathit{Post}(s, a) = \{\, s' \mid s \xrightarrow{a} s' \,\}, \qquad \mathit{Post}(s) = \bigcup_{a \in \mathit{Act}} \mathit{Post}(s, a)
$$

$$
\mathit{Pre}(s, a) = \{\, s' \mid s' \xrightarrow{a} s \,\}, \qquad \mathit{Pre}(s) = \bigcup_{a \in \mathit{Act}} \mathit{Pre}(s, a)
$$

- $s$ is **terminal** when $\mathit{Post}(s) = \emptyset$.
- $T$ is **action-deterministic** when $|I| \le 1$ and $|\mathit{Post}(s, a)| \le 1$ for all $s$ and $a$.

</section>

In the airlock, $\mathit{Post}(s_0) = \{s_1, s_2\}$: from the sealed, pressurised state the crew may open the inner door or vent the chamber. The model does not say which. This is **nondeterminism**, and it is a feature of models, not a defect. It appears for three different reasons.

- **Concurrency.** When independent components run side by side, the model allows their steps in any order, because no order is guaranteed.
- **An open environment.** A controller cannot know which button a person presses next. The model offers every input the environment may supply.
- **Abstraction.** A model that leaves out a detail, such as the exact sensor value, replaces the detail by a choice between the outcomes it could produce.

A system can be action-deterministic and still branch: from $s_0$ two different actions are possible. Determinism in the sense above only says that an action, once chosen, has one result. It is the kind of determinism a tester relies on when replaying a recorded sequence of inputs.

## Executions, paths and traces

A transition system describes behaviour by the walks one can take through it.

<section class="slide">

### From executions to traces

- An **execution fragment** alternates states and actions: $s_0 \, a_1 \, s_1 \, a_2 \, s_2 \ldots$ with $s_i \xrightarrow{a_{i+1}} s_{i+1}$.
- It is **initial** if $s_0 \in I$, and **maximal** if it is infinite or ends in a terminal state.
- An **execution** is an initial, maximal execution fragment.
- A **path** keeps only the states: $\pi = s_0 \, s_1 \, s_2 \ldots$
- The **trace** of a path keeps only what is observed: $\mathit{trace}(\pi) = L(s_0) \, L(s_1) \, L(s_2) \ldots$

$\mathit{Reach}(T)$ is the set of states that occur in some initial execution fragment.

</section>

The three notions discard information step by step. An execution records everything. A path forgets which action caused each step. A trace forgets the identity of the states and keeps only the propositions that hold along the way. Requirements are statements about traces, which is why two systems with entirely different state sets can be compared: they are equivalent for our purposes when they produce the same traces.

For the airlock, the execution $s_0 \; \mathit{vent} \; s_2 \; \mathit{openOuter} \; s_3 \; \mathit{closeOuter} \; s_2 \ldots$ has the path $s_0 \, s_2 \, s_3 \, s_2 \ldots$ and the trace

$$
\emptyset \;\; \{\mathit{vacuum}\} \;\; \{\mathit{outerOpen}, \mathit{vacuum}\} \;\; \{\mathit{vacuum}\} \;\ldots
$$

Reachability is the first analysis one runs on any model, and the simplest: start from $I$ and add successors until nothing new appears.

<section class="slide">

### Computing the reachable states

```text
reached  := I
frontier := I
while frontier is not empty:
    take some s from frontier
    for each s' in Post(s):
        if s' is not in reached:
            add s' to reached and to frontier
            remember that s' was found from s
```

- Terminates when $S$ is finite. Each state enters the frontier once.
- The remembered predecessors give a shortest path to every state when the frontier is a queue.

</section>

The last line of the algorithm is what turns a verdict into an explanation. When a search finds a state that breaks a rule, following the remembered predecessors back to an initial state yields a concrete sequence of steps that leads there. Such a sequence is a **counterexample**, and it is the most useful output of any verification tool.

## Where the states come from

Nobody draws the transition system of real software by hand. It is generated from a description that is closer to the code. Two such descriptions cover most of this course.

### Programs with data

A program is not only at a position in its text. It also holds values. A **program graph** separates the two.

<section class="slide">

### Program graph

A program graph over variables $\mathit{Var}$ consists of

- **locations** $\mathit{Loc}$ with initial locations $\mathit{Loc}_0$,
- actions $\mathit{Act}$ with an **effect** $\mathit{Effect}(a, \eta)$ on a variable valuation $\eta \in \mathit{Eval}(\mathit{Var})$,
- **conditional transitions** $\ell \xrightarrow{g \,:\, a} \ell'$ with a guard $g$ over $\mathit{Var}$,
- an initial condition $g_0$.

Its transition system has the states $\langle \ell, \eta \rangle \in \mathit{Loc} \times \mathit{Eval}(\mathit{Var})$ and the rule

$$
\frac{\ell \xrightarrow{g \,:\, a} \ell' \qquad \eta \models g}{\langle \ell, \eta \rangle \xrightarrow{a} \langle \ell', \mathit{Effect}(a, \eta) \rangle}
$$

</section>

Take an airlock that must be serviced after two cycles. Its controller has two locations, `ready` and `service`, and one variable $n \in \{0, 1, 2\}$, initially $0$, that counts completed cycles.

```mermaid
flowchart LR
  start(( )) --> ready
  ready(("ready"))
  service(("service"))
  ready -- "n < 2 : cycle" --> ready
  ready -- "n = 2 : lock" --> service
  service -- "true : reset" --> ready
```

The action `cycle` has the effect $n := n + 1$, `reset` has the effect $n := 0$, and `lock` leaves $n$ unchanged. Unfolding gives the states $\langle \mathit{ready}, 0 \rangle$, $\langle \mathit{ready}, 1 \rangle$, $\langle \mathit{ready}, 2 \rangle$ and $\langle \mathit{service}, 2 \rangle$. A graph with two locations became a system with four reachable states, out of $|\mathit{Loc}| \cdot |\mathit{Eval}(\mathit{Var})| = 6$ possible ones. With a 32-bit counter in place of $n$ the same picture would have billions. Data, far more than control flow, is what makes state spaces large.

### Clocked hardware

A synchronous circuit has input bits, output bits and registers. On every clock edge all registers take their next values at once, each computed from the current inputs and the current register contents. Its transition system has one state per valuation of the inputs and registers. The registers evolve deterministically. The inputs are supplied by the environment, so the model lets them take any value in the next state.

As a small case, consider a detector that raises its output for one clock tick whenever its input goes from low to high. It has one input $x$, one register $r$ that stores the previous input, and the output $y = x \wedge \neg r$. The next register value is $r' = x$. Its transition system has the four states $(x, r) \in \{0, 1\}^2$, and from each state two successors, one for each possible next input. The output is high only in the state $(1, 0)$, and both successors of that state have $r = 1$. So "the output is never high in two consecutive ticks" is a statement about the labels along every path, and it holds by construction.

## Systems made of parts

Real designs consist of several components. Their joint behaviour is again a transition system, obtained from the components by a composition operator. Which operator applies depends on how the components interact.

<section class="slide">

### Three ways to compose

| Interaction | Operator | A joint step |
| --- | --- | --- |
| None | Interleaving $T_1 \mathbin{\vert\vert\vert} T_2$ | One component moves, the other stays |
| Shared actions | Handshaking $T_1 \parallel_H T_2$ | Both move together on $a \in H$, alone otherwise |
| Common clock | Synchronous product $T_1 \otimes T_2$ | Both move in every step |

In all three the states are pairs $\langle s_1, s_2 \rangle \in S_1 \times S_2$.

</section>

**Interleaving** models components that do not interact. Its rules say that either side may step while the other keeps its state:

$$
\frac{s_1 \xrightarrow{a} s_1'}{\langle s_1, s_2 \rangle \xrightarrow{a} \langle s_1', s_2 \rangle}
\qquad
\frac{s_2 \xrightarrow{a} s_2'}{\langle s_1, s_2 \rangle \xrightarrow{a} \langle s_1, s_2' \rangle}
$$

The two doors of the airlock, taken as free-standing components with the states `closed` and `open`, interleave to four door states, including "both open". Interleaving does not fit components that share variables. For those, one first combines the program graphs and then unfolds, so that each component sees the values the other has written. The order of the two operations matters: unfolded separately, each component would keep its own copy of the variable. Exercise 2.3 treats two threads that share one.

**Handshaking** adds joint steps. For every action in the handshake set $H$ both components must be ready, and they move together:

$$
\frac{s_1 \xrightarrow{a} s_1' \qquad s_2 \xrightarrow{a} s_2' \qquad a \in H}{\langle s_1, s_2 \rangle \xrightarrow{a} \langle s_1', s_2' \rangle}
$$

Actions outside $H$ interleave as before. Handshaking is how a controller restricts the components it supervises. An interlock component that takes part in every `open` action, and offers `openInner` only while the outer door is closed and the chamber is pressurised, removes the forbidden combinations from the composed system. The four-state airlock at the start of this chapter is exactly such a composition, with the unreachable states left out.

The **synchronous product** is the composition of clocked hardware: every component takes a step on every tick, and the joint action is the pair of the two individual ones.

<section class="slide">

### State-space explosion

For $n$ components with $k$ local states each:

$$
|S_1 \times \cdots \times S_n| = k^n
$$

- Ten components with ten states each: $10^{10}$ combinations.
- Adding one Boolean variable doubles the bound.
- Only the reachable part has to be explored, and interaction usually keeps it far smaller.

</section>

This growth is the central practical obstacle of model checking and the reason the choice of model matters so much. A model should contain what the property needs and nothing else. The art lies in leaving out detail without leaving out the behaviour that breaks the rule.

## Exercises

### Exercise 2.1

A coffee grinder has a lid switch and a motor. Its controller is modelled with the states `idle`, `armed` and `grinding`, and it starts in `idle`. Closing the lid takes `idle` to `armed`. Pressing the button takes `armed` to `grinding`. Releasing the button takes `grinding` to `armed`. Opening the lid takes `armed` to `idle`, and through a wiring fault also `grinding` to a fourth state `exposed`, in which the motor runs with the lid open.

1. Give $\mathit{Post}(\mathit{grinding})$ and $\mathit{Pre}(\mathit{armed})$.
2. Is the system action-deterministic?
3. With $\mathit{AP} = \{\mathit{motorOn}, \mathit{lidOpen}\}$, give a shortest initial execution fragment that reaches a state labelled with both propositions, and its trace.

<details>
<summary>Solution</summary>

1. $\mathit{Post}(\mathit{grinding}) = \{\mathit{armed}, \mathit{exposed}\}$ and $\mathit{Pre}(\mathit{armed}) = \{\mathit{idle}, \mathit{grinding}\}$.
2. Yes. There is one initial state, and each action has at most one result in each state. The two successors of `grinding` belong to two different actions.
3. $\mathit{idle} \; \mathit{closeLid} \; \mathit{armed} \; \mathit{press} \; \mathit{grinding} \; \mathit{openLid} \; \mathit{exposed}$. The lid is open in `idle` and closed in `armed` and `grinding`, so the trace is $\{\mathit{lidOpen}\} \; \emptyset \; \{\mathit{motorOn}\} \; \{\mathit{motorOn}, \mathit{lidOpen}\}$. Three steps are needed, because `exposed` has `grinding` as its only predecessor.

</details>

### Exercise 2.2

A program graph has the initial location `wait` and a second location `done`, one variable $t \in \{0, 1, 2, 3\}$ with initial value $0$, and the conditional transitions $\mathit{wait} \xrightarrow{t < 3 \,:\, \mathit{tick}} \mathit{wait}$ and $\mathit{wait} \xrightarrow{t \ge 2 \,:\, \mathit{fire}} \mathit{done}$, where `tick` has the effect $t := t + 1$ and `fire` leaves $t$ unchanged.

1. List the reachable states of its transition system.
2. Which states are terminal?
3. Where is the system nondeterministic, and what does that choice model?

<details>
<summary>Solution</summary>

1. $\langle \mathit{wait}, 0 \rangle$, $\langle \mathit{wait}, 1 \rangle$, $\langle \mathit{wait}, 2 \rangle$, $\langle \mathit{wait}, 3 \rangle$, $\langle \mathit{done}, 2 \rangle$ and $\langle \mathit{done}, 3 \rangle$.
2. $\langle \mathit{done}, 2 \rangle$ and $\langle \mathit{done}, 3 \rangle$. The state $\langle \mathit{wait}, 3 \rangle$ is not terminal, because `fire` is enabled there.
3. In $\langle \mathit{wait}, 2 \rangle$ both `tick` and `fire` are enabled. The model does not fix whether the program fires as soon as it may or one tick later. It describes a timer with a tolerance of one tick.

</details>

### Exercise 2.3

Two threads each execute `x := x + 1` once on a shared variable with the initial value $0$. On the machine, the statement is two steps: read $x$ into a local register, then write the register plus one back to $x$.

1. How many states does the interleaving of the two threads have at most, counting the position of each thread (before the read, between read and write, finished) and ignoring data?
2. Which final values of $x$ are possible? Give an execution for each.
3. What changes if `x := x + 1` is modelled as a single atomic action?

<details>
<summary>Solution</summary>

1. Each thread has three positions, so there are at most $3 \cdot 3 = 9$ combinations of positions.
2. The values $2$ and $1$. If the first thread reads and writes before the second reads, the result is $2$. If both threads read $0$ before either writes, both write $1$, and one update is lost.
3. Only the value $2$ remains. The coarser model hides the interleaving that loses an update. A model may treat a statement as one step only when the implementation truly executes it without interference, for example under a lock or in a database transaction.

</details>

## Summary

- A transition system fixes states, actions, steps, starting points and observable facts. Requirements refer only to the observable facts.
- Nondeterminism expresses concurrency, an unknown environment and abstraction.
- Executions, paths and traces are three views of behaviour that keep less and less detail. Verification compares traces.
- Reachability by a simple graph search already answers "can this bad state occur" and yields a shortest counterexample.
- Transition systems are generated from program graphs, circuits and compositions of components. Data and concurrency make them grow exponentially.

## Further reading

- C. Baier and J.-P. Katoen, *Principles of Model Checking*, MIT Press, 2008, Chapter 2, treats every notion of this chapter in full, including channel systems, which are omitted here.
- E. A. Lee and S. A. Seshia, *Introduction to Embedded Systems: A Cyber-Physical Systems Approach*, second edition, MIT Press, 2017, Chapters 3 and 5, approaches the same models from the side of embedded design.
