---
title: "Test 2 · Transition systems"
description: Eight questions on states, steps, traces, program graphs and composition.
---

Each question has one correct answer. Pick an answer to see whether it is right, and open the explanation when you want the reasoning. The questions refer to [Chapter 2](../../script/02-transition-systems/).

<quiz-score></quiz-score>

<quiz-question answer="2">

A transition system has the states $\{s_0, s_1, s_2\}$, the initial state $s_0$ and the transitions $s_0 \xrightarrow{a} s_1$ and $s_2 \xrightarrow{b} s_0$. Which states are reachable?

1. $s_0$, $s_1$ and $s_2$
2. $s_0$ and $s_1$
3. Only $s_0$

<details>
<summary>Explanation</summary>

Reachability follows transitions forwards from the initial states. From $s_0$ the system reaches $s_1$ and stops. The transition out of $s_2$ does not help, because nothing leads into $s_2$.

</details>

</quiz-question>

<quiz-question answer="3">

What does the trace of a path consist of?

1. The actions taken along the path
2. The states visited along the path
3. The sets of atomic propositions that hold in the states visited

<details>
<summary>Explanation</summary>

$\mathit{trace}(s_0 \, s_1 \ldots) = L(s_0) \, L(s_1) \ldots$ A trace keeps only what the labelling function makes observable. Two different paths have the same trace when their states carry the same labels.

</details>

</quiz-question>

<quiz-question answer="1">

In a state $s$ the actions $a$ and $b$ are both possible, with $\mathit{Post}(s, a) = \{t\}$ and $\mathit{Post}(s, b) = \{u\}$. Is this compatible with an action-deterministic system?

1. Yes, because each action has at most one result
2. No, because $s$ has two successors
3. Only if $t = u$

<details>
<summary>Explanation</summary>

Action-determinism bounds $|\mathit{Post}(s, a)|$ for each action separately. The choice between different actions is still open, which is why a deterministic controller can face a nondeterministic environment.

</details>

</quiz-question>

<quiz-question answer="2">

A program graph has 4 locations and two variables, one Boolean and one with the domain $\{0, \ldots, 9\}$. How many states can its transition system have at most?

1. $4 + 2 + 10 = 16$
2. $4 \cdot 2 \cdot 10 = 80$
3. $4 \cdot 2^{10} = 4096$

<details>
<summary>Explanation</summary>

A state is a pair of a location and a valuation, and a valuation picks one value for each variable. That gives $|\mathit{Loc}| \cdot |\mathit{Eval}(\mathit{Var})| = 4 \cdot (2 \cdot 10)$ combinations. How many of them are reachable depends on the guards and effects.

</details>

</quiz-question>

<quiz-question answer="3">

A model contains the state "both doors open". The search for reachable states never finds it. What follows for the rule "the doors are never open together"?

1. The rule is violated, because the state exists in $S$
2. Nothing, because reachability says nothing about rules
3. The rule holds for this model

<details>
<summary>Explanation</summary>

A rule about all behaviours is judged on the executions that start in an initial state. A state that no such execution visits cannot violate it. The verdict is about the model, and it carries over to the real device only as far as the model describes it faithfully.

</details>

</quiz-question>

<quiz-question answer="1">

Two components do not interact at all. Component A has 3 states and component B has 5. How many states does their interleaving have, and how does a joint step look?

1. 15 states. One component moves and the other keeps its state
2. 8 states. One component moves and the other keeps its state
3. 15 states. Both components move in every step

<details>
<summary>Explanation</summary>

The states of a composition are pairs, so there are $3 \cdot 5$ of them. In an interleaving exactly one side steps at a time. Both sides stepping together in every step describes the synchronous product.

</details>

</quiz-question>

<quiz-question answer="2">

Two processes are composed by handshaking on $H = \{\mathit{send}\}$. In the current pair of states the first process can do `send`, and the second can only do a local action `log`. Which steps can the composed system take?

1. `send` and `log`
2. Only `log`
3. Neither, the system is stuck

<details>
<summary>Explanation</summary>

An action in $H$ needs both partners. The second process is not ready for `send`, so that step is blocked. `log` is outside $H$ and interleaves freely.

</details>

</quiz-question>

<quiz-question answer="3">

Two threads each run `x := x + 1` once, starting from $x = 0$. A model that treats the statement as one atomic step finds only the final value 2. On the real machine the value 1 is observed. What went wrong?

1. The model checker missed a state
2. The property was written incorrectly
3. The model merged a read and a write that the machine executes as separate steps

<details>
<summary>Explanation</summary>

Both threads can read 0 before either writes, and then both write 1. The atomic model has no state between the read and the write, so that interleaving does not exist in it. A step may be modelled as atomic only where the implementation rules out interference.

</details>

</quiz-question>
