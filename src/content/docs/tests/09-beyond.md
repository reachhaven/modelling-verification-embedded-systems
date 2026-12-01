---
title: "Test 9 · Beyond linear time"
description: Eight questions on CTL, the comparison with LTL, clock regions and controller synthesis.
---

Each question has one correct answer. Pick an answer to see whether it is right, and open the explanation when you want the reasoning. The questions refer to [Chapter 9](../../script/09-beyond/).

<quiz-score></quiz-score>

<quiz-question answer="2">

What does $s \models \exists\Box\, a$ say?

1. On every path from $s$, the proposition $a$ holds in every state
2. There is a path from $s$ on which $a$ holds in every state
3. On every path from $s$, the proposition $a$ holds in some state

<details>
<summary>Explanation</summary>

$\exists$ asks for one path and $\Box$ for all positions of that path. The first answer describes $\forall\Box\, a$ and the third $\forall\Diamond\, a$.

</details>

</quiz-question>

<quiz-question answer="1">

A system has the states $u$ with $L(u) = \emptyset$ and $v$ with $L(v) = \{a\}$, and the transitions $u \to u$, $u \to v$ and $v \to v$. Which formulas hold in $u$?

1. $\exists\Diamond\, a$ holds, $\forall\Diamond\, a$ does not
2. Both $\exists\Diamond\, a$ and $\forall\Diamond\, a$ hold
3. Neither holds

<details>
<summary>Explanation</summary>

The path $u \, v \, v \ldots$ reaches a state with $a$, so $\exists\Diamond\, a$ holds. The path $u \, u \, u \ldots$ never does, so not all paths reach $a$ and $\forall\Diamond\, a$ fails.

</details>

</quiz-question>

<quiz-question answer="3">

Why is there no LTL formula equivalent to $\forall\Box\,\exists\Diamond\, a$?

1. LTL has no operator for "always"
2. LTL formulas cannot nest temporal operators
3. Removing paths from a system can make the CTL formula false, but it can never make an LTL formula false

<details>
<summary>Explanation</summary>

A system with fewer paths has a subset of the traces, and an LTL formula that holds for all traces holds for every subset of them. The CTL formula speaks about the existence of paths, and removing the path that leads to $a$ falsifies it. LTL does have $\Box$ and does allow nesting, as in $\Box\Diamond\, a$.

</details>

</quiz-question>

<quiz-question answer="2">

How does the computation of $\mathit{Sat}(\exists\Box\Phi)$ proceed?

1. It starts with the empty set and adds states until nothing changes
2. It starts with $\mathit{Sat}(\Phi)$ and removes states that have no successor in the current set
3. It starts with $\mathit{Sat}(\Phi)$ and adds all predecessors of the current set

<details>
<summary>Explanation</summary>

A state satisfies $\exists\Box\Phi$ when it satisfies $\Phi$ and has a successor that satisfies $\exists\Box\Phi$ again. The largest set with this property is found by starting with all candidates and discarding those that cannot continue. Starting from the empty set would add nothing, since no state has a successor in the empty set.

</details>

</quiz-question>

<quiz-question answer="1">

A transition system $T$ and a CTL formula $\Phi$ are given. How does the running time of CTL model checking grow?

1. Linearly in the size of $T$ and linearly in the size of $\Phi$
2. Linearly in the size of $T$ and exponentially in the size of $\Phi$
3. Exponentially in the size of $T$ and linearly in the size of $\Phi$

<details>
<summary>Explanation</summary>

Each subformula is handled once, and each such step is a set computation that takes time linear in the states and transitions, so the total is $O(|T| \cdot |\Phi|)$. The second answer describes LTL model checking, where the automaton for the formula can be exponentially large.

</details>

</quiz-question>

<quiz-question answer="3">

A timed automaton has uncountably many states. Why can reachability still be decided?

1. Clocks only take integer values in every run
2. Every run lasts for a bounded time
3. Clock valuations fall into finitely many regions, and valuations in one region behave alike

<details>
<summary>Explanation</summary>

Guards compare clocks with integers, so the automaton cannot tell apart two valuations with the same integer parts, the same clocks at fractional part zero and the same order of the fractional parts. These classes are the regions, and the search runs on locations paired with regions. Clocks do take real values, and runs may last forever.

</details>

</quiz-question>

<quiz-question answer="2">

In a state $s$ two actions are enabled, with $\mathit{Post}(s, a) = \{t, u\}$ and $\mathit{Post}(s, b) = \{u\}$. For which set $Z$ is $s \in \mathit{CPre}(Z)$?

1. $Z = \{t\}$
2. $Z = \{u\}$
3. For neither, because action $a$ may leave both sets

<details>
<summary>Explanation</summary>

$\mathit{CPre}(Z)$ needs one action all of whose outcomes lie in $Z$. Action $b$ has the single outcome $u$, so $s \in \mathit{CPre}(\{u\})$. For $Z = \{t\}$ neither action works: $a$ may lead to $u$ and $b$ always does. The controller picks the action, so one suitable action is enough.

</details>

</quiz-question>

<quiz-question answer="1">

From a state of a reach-avoid game there is a path to the goal that visits only safe states. Is the state in the winning region?

1. Not necessarily, because the environment may choose other outcomes than those on this path
2. Yes, because the controller can follow this path
3. No, because a winning state needs all of its paths to reach the goal

<details>
<summary>Explanation</summary>

The controller decides the action, not its outcome. A state is winning when some action has only outcomes from which the controller can win again. The existence of one good path is the weaker CTL property $\exists(\mathit{Safe} \mathbin{\mathsf{U}} \mathit{Goal})$. The third answer is too strict: paths that the controller's own choices rule out do not count.

</details>

</quiz-question>
