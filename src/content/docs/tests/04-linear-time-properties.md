---
title: "Test 4 · Linear-time properties"
description: Eight questions on traces, invariants, safety, liveness and fairness.
---

Each question has one correct answer. Pick an answer to see whether it is right, and open the explanation when you want the reasoning. The questions refer to [Chapter 4](../../script/04-linear-time-properties/).

<quiz-score></quiz-score>

<quiz-question answer="3">

A model $T$ satisfies an LT property $P$. A developer removes one transition from $T$. The result $T'$ still has no terminal states. What is known about $T'$?

1. Nothing. Every change to a model requires a new check
2. $T'$ may violate $P$, because its behaviour has changed
3. $T'$ satisfies $P$, because $\mathit{Traces}(T') \subseteq \mathit{Traces}(T)$

<details>
<summary>Explanation</summary>

Every path of $T'$ is a path of $T$, so removing a transition can only remove traces. Satisfaction demands that all traces lie in $P$, and a subset of permitted traces is still permitted. A new check is needed when a change can add behaviour or create a terminal state.

</details>

</quiz-question>

<quiz-question answer="2">

Which of these requirements for a mixing tank is an invariant?

1. The feed valve opens only if the stirrer was already running one step earlier
2. The feed valve is never open while the stirrer is off
3. After every request the feed valve eventually opens

<details>
<summary>Explanation</summary>

An invariant judges each state on its own, here with the condition $\neg\mathit{feed} \vee \mathit{stir}$. The first requirement compares two consecutive positions of a trace. It is a safety property, but no condition on single states expresses it. The third is a liveness property.

</details>

</quiz-question>

<quiz-question answer="3">

A property over $\mathit{AP} = \{\mathit{alarm}\}$ says that the alarm never sounds in two consecutive steps. Which word is a minimal bad prefix?

1. $\{\mathit{alarm}\} \; \emptyset \; \{\mathit{alarm}\}$
2. $\emptyset \; \{\mathit{alarm}\} \; \{\mathit{alarm}\} \; \{\mathit{alarm}\}$
3. $\emptyset \; \{\mathit{alarm}\} \; \{\mathit{alarm}\}$

<details>
<summary>Explanation</summary>

The third word ends at the first moment at which the violation is complete, and none of its proper prefixes is bad. The second word is a bad prefix too, but its first three letters already are one, so it is not minimal. The first word is not bad at all: it can be continued with $\emptyset^\omega$ into the property.

</details>

</quiz-question>

<quiz-question answer="1">

A model of a program has a terminal state `halt`, and termination is intended. How is the model made to fit the theory of LT properties?

1. Add a self-loop at `halt`, so that the path stays there forever
2. Add a transition from `halt` back to the initial state
3. Remove `halt` and the transitions that lead to it

<details>
<summary>Explanation</summary>

LT properties are sets of infinite words, so every path has to be infinite. The self-loop repeats the label of `halt` and adds no new observation. A transition back to the start invents restarts that the program does not perform. Removing the state deletes real behaviour and can create new terminal states.

</details>

</quiz-question>

<quiz-question answer="2">

"The feed valve opens at most 30 steps after a request." What kind of property is this?

1. A liveness property, because it demands that something good happens
2. A safety property, because a finite prefix shows a violation
3. Neither, because it combines a demand with a deadline

<details>
<summary>Explanation</summary>

A letter with $\mathit{req}$ followed by 30 letters without $\mathit{feed}$ breaks the requirement, and no continuation repairs that. Such a word is a bad prefix. Without the deadline, "after every request the valve opens at some point" is a liveness property, because every finite word can still be continued suitably.

</details>

</quiz-question>

<quiz-question answer="1">

Let $P$ be the property "the feed valve is open at some point". What is $\mathit{closure}(P)$?

1. The set of all infinite words, $(2^{\mathit{AP}})^\omega$
2. $P$ itself
3. The empty set

<details>
<summary>Explanation</summary>

Every finite word is a prefix of a word in $P$: append a letter that contains $\mathit{feed}$. So $\mathit{pref}(P)$ contains all finite words, and every infinite word passes the test for the closure. Since $\mathit{closure}(P) \neq P$, the property is not a safety property. It is a liveness property.

</details>

</quiz-question>

<quiz-question answer="2">

An LT property is both a safety property and a liveness property. What follows?

1. Nothing. Many properties are both
2. It contains every infinite word
3. It contains no word at all

<details>
<summary>Explanation</summary>

Liveness means that every finite word lies in $\mathit{pref}(P)$, so $\mathit{closure}(P)$ is the set of all infinite words. Safety means $\mathit{closure}(P) = P$. The empty property is a safety property, with the empty word as a bad prefix of every word, but it is not a liveness property, because no finite word can be extended into it.

</details>

</quiz-question>

<quiz-question answer="1">

Two components are interleaved. Component $B$ has an action enabled in every state, yet in one execution only component $A$ ever moves. Which is the weakest assumption that excludes this execution?

1. Weak fairness for the actions of $B$
2. Strong fairness for the actions of $B$
3. No assumption is needed, because the model contains no such execution

<details>
<summary>Explanation</summary>

Interleaving permits every order of steps, including one that never lets $B$ move, so the execution exists. The actions of $B$ are enabled in all of its states and never taken, which is exactly what weak fairness forbids. Strong fairness excludes the execution too, but it assumes more than is needed here.

</details>

</quiz-question>
