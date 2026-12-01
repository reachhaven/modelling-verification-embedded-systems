---
title: "Test 7 · Model checking with automata"
description: Eight questions on bad behaviours, the product with a Büchi automaton, accepting cycles, nested depth-first search and lassos.
---

Each question has one correct answer. Pick an answer to see whether it is right, and open the explanation when you want the reasoning. The questions refer to [Chapter 7](../../script/07-automata-based-model-checking/).

<quiz-score></quiz-score>

<quiz-question answer="3">

By mistake, an engineer builds the product of $T$ with an NBA for the property $P$ itself, not for its complement, and finds a reachable accepting state on a cycle. What follows?

1. $T \models P$
2. $T \not\models P$
3. Only that some trace of $T$ lies in $P$

<details>
<summary>Explanation</summary>

A reachable accepting cycle shows that the system and the automaton have a word in common. With an automaton for $P$ this means that one trace satisfies $P$. Whether all traces do remains open. The method needs an automaton for the bad behaviours, so that a common word is a violation and the absence of one is a proof.

</details>

</quiz-question>

<quiz-question answer="1">

$T$ has the single initial state $s_0$ with $L(s_0) = \{a\}$. The NBA has the single initial state $q_0$ with $\delta(q_0, \{a\}) = \{q_1\}$ and $\delta(q_0, \emptyset) = \{q_0\}$. What are the initial states of $T \otimes \mathcal{A}$?

1. Only $\langle s_0, q_1 \rangle$
2. Only $\langle s_0, q_0 \rangle$
3. $\langle s_0, q_0 \rangle$ and $\langle s_0, q_1 \rangle$

<details>
<summary>Explanation</summary>

The automaton reads the label of the initial system state before the first step, so the initial product states pair $s_0$ with $\delta(q_0, L(s_0)) = \{q_1\}$. Starting in $\langle s_0, q_0 \rangle$ would make the automaton lag one letter behind the trace.

</details>

</quiz-question>

<quiz-question answer="3">

The product of a system with an NBA for the bad behaviours contains a reachable state $\langle s, q \rangle$ with $q \in F$. What follows for the property?

1. It is violated, and the path to $\langle s, q \rangle$ is the counterexample
2. It holds, because the automaton accepts
3. Nothing yet. The property is violated only if such a state lies on a cycle

<details>
<summary>Explanation</summary>

A Büchi automaton accepts by visiting accepting states infinitely often, and in a finite product this requires a cycle through one of them. Reaching an accepting state once settles the matter only in the safety case, where the automaton is an NFA for bad prefixes.

</details>

</quiz-question>

<quiz-question answer="2">

The reachable part of a product consists of two strongly connected components. $C_1 = \{x\}$ contains an accepting state $x$ without a self-loop. $C_2 = \{y, z\}$ has the transitions $y \to z$ and $z \to y$, and neither state is accepting. What is the verdict?

1. The property is violated, because the accepting state $x$ is reachable
2. The property holds, because no accepting state lies in a nontrivial component
3. The property is violated, because a nontrivial component is reachable

<details>
<summary>Explanation</summary>

A violation needs an accepting state on a cycle. The state $x$ is alone in a component without a transition, so no cycle passes through it. The cycle between $y$ and $z$ contains no accepting state. Every path of the product therefore visits accepting states only finitely often.

</details>

</quiz-question>

<quiz-question answer="1">

Why does nested depth-first search start an inner search when the outer search backtracks from an accepting state, and not when it first reaches that state?

1. Inner searches keep their flags. Started too early, one of them can flag states of a cycle that belongs to another accepting state, and the later search for that cycle is cut short
2. The outer stack would otherwise not contain a path to the seed
3. Post-order makes the algorithm find the shortest cycle

<details>
<summary>Explanation</summary>

The flags are what keeps the running time linear, and they are safe only in post-order. The outer stack holds a path to the current state in either order, so the stem is not the issue. Depth-first search gives no guarantee about the length of the cycle.

</details>

</quiz-question>

<quiz-question answer="3">

Nested depth-first search reports a cycle. The outer stack holds $\langle s_0, q_0 \rangle \langle s_4, q_1 \rangle \langle s_2, q_1 \rangle$, the inner stack holds $\langle s_2, q_1 \rangle \langle s_5, q_1 \rangle$, and the seed $\langle s_2, q_1 \rangle$ is a successor of $\langle s_5, q_1 \rangle$. Which behaviour of the system is the counterexample?

1. $s_0 \, s_4 \, s_2 \, s_5$, after which the system stops
2. $(s_0 \, s_4 \, s_2 \, s_5)^\omega$
3. $s_0 \, s_4 \, (s_2 \, s_5)^\omega$

<details>
<summary>Explanation</summary>

The outer stack is the stem: it leads from the initial state to the seed. The inner stack, closed by the step back to the seed, is the cycle. Only the cycle repeats. Dropping the automaton components gives the path of the system.

</details>

</quiz-question>

<quiz-question answer="2">

What does building the product on the fly achieve?

1. It lowers the worst-case running time below the size of the product
2. If the property is violated, the search can stop after it has generated only a part of the product
3. It guarantees the shortest counterexample

<details>
<summary>Explanation</summary>

On-the-fly construction generates product states only when the search reaches them and stops at the first accepting cycle. If the property holds, all reachable product states are generated all the same, so the worst case is unchanged. The length of the counterexample depends on the search order.

</details>

</quiz-question>

<quiz-question answer="1">

For which requirement on the tap changer of the chapter does a single reachability search in the product suffice?

1. The drive never runs while the voltage is in the band
2. The drive eventually comes to rest
3. The voltage is in the band infinitely often

<details>
<summary>Explanation</summary>

The first requirement is a safety property: a prefix that ends with the drive running while the voltage is in the band refutes it, and reaching the corresponding product state is enough. The other two are liveness properties. A violation of either is an infinite behaviour, and the search has to find an accepting cycle.

</details>

</quiz-question>
