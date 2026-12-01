---
title: "Test 8 · Linear temporal logic"
description: Eight questions on LTL formulas, their meaning on words and systems, fairness and the model-checking procedure.
---

Each question has one correct answer. Pick an answer to see whether it is right, and open the explanation when you want the reasoning. The questions refer to [Chapter 8](../../script/08-linear-temporal-logic/).

<quiz-score></quiz-score>

<quiz-question answer="2">

Consider the word $\sigma = \{a\} \, \{a\} \, \{b\} \, \emptyset^\omega$. Which formula does it satisfy?

1. $\Box(a \vee b)$
2. $a \mathbin{\mathsf{U}} b$
3. $\bigcirc b$

<details>
<summary>Explanation</summary>

$b$ holds at position 2 and $a$ holds at positions 0 and 1, which is what until asks for. $\Box(a \vee b)$ fails from position 3 on, where neither proposition holds. $\bigcirc b$ looks at position 1 only, and $b \notin A_1$.

</details>

</quiz-question>

<quiz-question answer="3">

Which word satisfies $a \mathbin{\mathsf{W}} b$ but not $a \mathbin{\mathsf{U}} b$?

1. $\{a\} \, \{b\} \, \emptyset^\omega$
2. $\emptyset^\omega$
3. $\{a\}^\omega$

<details>
<summary>Explanation</summary>

Weak until is $(a \mathbin{\mathsf{U}} b) \vee \Box a$. The two operators differ only on words in which $b$ never arrives and $a$ holds forever, and $\{a\}^\omega$ is such a word. The first word satisfies both formulas. The second satisfies neither, since $a$ already fails at position 0 and there is no $b$.

</details>

</quiz-question>

<quiz-question answer="1">

A model checker reports $T \not\models \varphi$. What follows?

1. At least one trace of $T$ satisfies $\neg\varphi$
2. $T \models \neg\varphi$
3. No word at all satisfies $\varphi$

<details>
<summary>Explanation</summary>

$T \models \varphi$ requires all traces to satisfy $\varphi$, so its failure means that one trace does not, and a single word that does not satisfy $\varphi$ satisfies $\neg\varphi$. The statement $T \models \neg\varphi$ is much stronger: it would need every trace to violate $\varphi$. A system with one good and one bad trace satisfies neither $\varphi$ nor $\neg\varphi$.

</details>

</quiz-question>

<quiz-question answer="2">

Which formula states "whenever the battery is low, charging starts at that moment or later"?

1. $\Diamond(\mathit{low} \to \mathit{charging})$
2. $\Box(\mathit{low} \to \Diamond\,\mathit{charging})$
3. $\Box\Diamond\,\mathit{low} \to \Box\Diamond\,\mathit{charging}$

<details>
<summary>Explanation</summary>

The requirement is a response property: at every position, a low battery is followed by charging. The first formula is satisfied by any word with a single position at which the battery is not low. The third only constrains words in which the battery is low infinitely often, so one low battery that is never charged does not violate it.

</details>

</quiz-question>

<quiz-question answer="3">

Consider the word $(\{a\} \, \emptyset)^\omega$, in which $a$ holds at every second position. Which statement is correct?

1. It satisfies both $\Box\Diamond a$ and $\Diamond\Box a$
2. It satisfies $\Diamond\Box a$ but not $\Box\Diamond a$
3. It satisfies $\Box\Diamond a$ but not $\Diamond\Box a$

<details>
<summary>Explanation</summary>

$\Box\Diamond a$ means that $a$ holds infinitely often, which is the case. $\Diamond\Box a$ means that from some position on $a$ holds at every position, and the letters $\emptyset$ keep coming. Every word that satisfies $\Diamond\Box a$ also satisfies $\Box\Diamond a$, so the second answer is impossible for any word.

</details>

</quiz-question>

<quiz-question answer="1">

Which pair of formulas is equivalent?

1. $\Box(a \wedge b)$ and $\Box a \wedge \Box b$
2. $\Diamond(a \wedge b)$ and $\Diamond a \wedge \Diamond b$
3. $\Box(a \vee b)$ and $\Box a \vee \Box b$

<details>
<summary>Explanation</summary>

"At every position both hold" is the same as "at every position $a$ holds and at every position $b$ holds". The other two pairs are separated by the word $(\{a\}\{b\})^\omega$. It satisfies $\Diamond a \wedge \Diamond b$ without ever having $a$ and $b$ together, and it satisfies $\Box(a \vee b)$ although neither $a$ nor $b$ holds at every position.

</details>

</quiz-question>

<quiz-question answer="2">

On a path, a step is possible at infinitely many positions, impossible at infinitely many others, and never taken. Which fairness assumptions for this step does the path violate?

1. Weak fairness, but not strong fairness
2. Strong fairness, but not weak fairness
3. Both weak and strong fairness

<details>
<summary>Explanation</summary>

Strong fairness is $\Box\Diamond\Phi \to \Box\Diamond\Psi$. Its premise holds, because the step is possible infinitely often, and its conclusion fails, so the path violates it. Weak fairness is $\Diamond\Box\Phi \to \Box\Diamond\Psi$. Its premise is false, because the step is not possible continuously from any point on, so the implication holds. Strong fairness is the stronger assumption: it rules out more paths.

</details>

</quiz-question>

<quiz-question answer="3">

To check $\varphi$ on $T$, a model checker builds an NBA for $\neg\varphi$ and the product with $T$. The search finds no reachable accepting cycle. What does that mean?

1. $T \models \neg\varphi$
2. Some trace of $T$ violates $\varphi$
3. $T \models \varphi$

<details>
<summary>Explanation</summary>

An accepting cycle in the product corresponds to a trace of $T$ that the automaton accepts, that is, a trace that satisfies $\neg\varphi$. If there is none, no trace of $T$ violates $\varphi$, which is the definition of $T \models \varphi$. The automaton describes the bad behaviours, so finding nothing is the good outcome.

</details>

</quiz-question>
