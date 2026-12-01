---
title: "Test 5 · Regular safety properties"
description: Eight questions on regular expressions, finite automata, the subset construction and the product of a system with an automaton.
---

Each question has one correct answer. Pick an answer to see whether it is right, and open the explanation when you want the reasoning. The questions refer to [Chapter 5](../../script/05-regular-safety-properties/).

<quiz-score></quiz-score>

<quiz-question answer="2">

Write $n$ for a tick without a dose and $d$ for a tick with a dose. Which word belongs to the language of $(n + dnn)^* \, (\varepsilon + d)$?

1. $dnd$
2. $ndnnd$
3. $ddnn$

<details>
<summary>Explanation</summary>

The word $ndnnd$ splits into the blocks $n$, $dnn$ and the final $d$. In $dnd$ and in $ddnn$ the first $d$ is not followed by two $n$, so the block $dnn$ does not match it, and the optional single $d$ may only be the last letter of the word.

</details>

</quiz-question>

<quiz-question answer="1">

An NFA has exactly two runs for a word $w$. One ends in an accepting state and the other does not. Does the NFA accept $w$?

1. Yes. One accepting run is enough
2. No. Every run has to be accepting
3. That depends on which run the automaton chooses

<details>
<summary>Explanation</summary>

Acceptance is existential: $w \in \mathcal{L}(\mathcal{A})$ if some run for $w$ ends in $F$. The automaton does not choose at random. The definition considers all runs. This differs from a transition system, which satisfies a property only if all of its traces are permitted.

</details>

</quiz-question>

<quiz-question answer="3">

An NFA has 5 states. What does the subset construction produce?

1. A DFA with at most $2 \cdot 5 = 10$ states
2. A DFA with $2^5 = 32$ states, all of which are needed
3. A DFA with at most $2^5 = 32$ states, of which only those reachable from $Q_0$ have to be built

<details>
<summary>Explanation</summary>

A state of the DFA is a set of NFA states, and 5 states have $2^5$ subsets. The construction starts from $Q_0$ and adds a subset only when some word leads to it. Often few subsets are reachable, but there are automata for which all of them are.

</details>

</quiz-question>

<quiz-question answer="2">

Someone swaps the accepting and the non-accepting states of an automaton $\mathcal{A}$ to obtain an automaton for $\Sigma^* \setminus \mathcal{L}(\mathcal{A})$. When is the result guaranteed to be correct?

1. Always
2. When $\mathcal{A}$ is deterministic and total
3. When $\mathcal{A}$ has exactly one accepting state

<details>
<summary>Explanation</summary>

In a total DFA every word has exactly one run, and the swap reverses the verdict of that run. In an NFA a word can have an accepting and a non-accepting run and is then accepted before and after the swap. In a DFA that is not total a word without a run is rejected before and after the swap.

</details>

</quiz-question>

<quiz-question answer="1">

Let $\mathit{AP} = \{\mathit{req}, \mathit{stir}, \mathit{feed}\}$. For how many letters of $2^{\mathit{AP}}$ does an edge with the label $\mathit{req} \wedge \neg\mathit{feed}$ stand?

1. Two
2. One
3. Four

<details>
<summary>Explanation</summary>

The formula fixes $\mathit{req}$ and $\mathit{feed}$ and leaves $\mathit{stir}$ open, so the letters are $\{\mathit{req}\}$ and $\{\mathit{req}, \mathit{stir}\}$. A proposition that the formula does not mention may be true or false. It is not assumed to be false.

</details>

</quiz-question>

<quiz-question answer="3">

Which of these safety properties is not regular?

1. No two doses are delivered in consecutive ticks
2. At most three packets are sent between two acknowledgements
3. At no time have more acknowledgements arrived than packets were sent

<details>
<summary>Explanation</summary>

For the third property a monitor has to know how many packets are still unacknowledged, and that number is unbounded. A finite automaton has only finitely many states to remember with. The first property needs to remember only the previous tick, the second a counter that stops at four.

</details>

</quiz-question>

<quiz-question answer="1">

In $T \otimes \mathcal{A}$ the system steps from $s$ to $s'$ while the automaton is in state $q$. Which letter does the automaton read in this step?

1. $L(s')$, the label of the state that the system enters
2. $L(s)$, the label of the state that the system leaves
3. The action that labels the step

<details>
<summary>Explanation</summary>

The automaton component of a product state has read the labels of all system states up to and including the current one. The label $L(s)$ was read when the system entered $s$, or in the definition of the initial states if $s$ is initial. Actions do not occur in traces, so the automaton never sees them.

</details>

</quiz-question>

<quiz-question answer="2">

The search in $T \otimes \mathcal{A}$ reaches $\langle s_2, q_3 \rangle$ with $q_3 \in F$ along the path fragment $\langle s_0, q_1 \rangle \; \langle s_1, q_2 \rangle \; \langle s_2, q_3 \rangle$. What has been found?

1. A state $s_2$ that violates an invariant of $T$
2. The path fragment $s_0 \, s_1 \, s_2$ of $T$, whose trace is a bad prefix of the property
3. A proof that $T$ satisfies the property, because the automaton accepts

<details>
<summary>Explanation</summary>

The automaton accepts bad prefixes, so acceptance signals a violation. The state $s_2$ on its own need not be wrong: the same state may be reached along other paths with a harmless history. What is bad is the trace $L(s_0) \, L(s_1) \, L(s_2)$, and the invariant that fails belongs to the product, not to $T$.

</details>

</quiz-question>
