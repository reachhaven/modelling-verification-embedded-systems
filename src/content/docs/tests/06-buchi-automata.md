---
title: "Test 6 · Büchi automata and ω-regular properties"
description: Eight questions on infinite words, ω-regular expressions, Büchi acceptance, determinism, intersection and nonemptiness.
---

Each question has one correct answer. Pick an answer to see whether it is right, and open the explanation when you want the reasoning. The questions refer to [Chapter 6](../../script/06-buchi-automata/).

<quiz-score></quiz-score>

<quiz-question answer="2">

Why can an NFA for bad prefixes not check the requirement "the heartbeat occurs infinitely often"?

1. The requirement has infinitely many bad prefixes, and an NFA accepts only finitely many words
2. Every finite word can be extended to a word that satisfies the requirement, so there are no bad prefixes
3. An NFA cannot count the heartbeats

<details>
<summary>Explanation</summary>

After any finite prefix the heartbeat may still occur infinitely often, so no prefix proves a violation. The set of bad prefixes is empty. An NFA can accept infinitely many words, and nothing needs to be counted. The obstacle is that the violation is a fact about the whole infinite word.

</details>

</quiz-question>

<quiz-question answer="3">

Which of these words lies in the language of $(a + b)^* . b^\omega$?

1. $(a\,b)^\omega$
2. $a^\omega$
3. $a\,a\,a\,b^\omega$

<details>
<summary>Explanation</summary>

The expression asks for a finite start followed by nothing but $b$. The word $a\,a\,a\,b^\omega$ has this shape. The other two contain infinitely many $a$, so no finite start can hold all of them.

</details>

</quiz-question>

<quiz-question answer="1">

The definition of an ω-regular expression $E . F^\omega$ requires $\varepsilon \notin \mathcal{L}(F)$. What would go wrong without this condition?

1. Repeating the empty word forever yields no infinite word, so $F^\omega$ would not be a set of infinite words
2. The automaton for $F^\omega$ would need infinitely many states
3. The language of $E . F^\omega$ would always be empty

<details>
<summary>Explanation</summary>

$F^\omega$ consists of the words $w_1 w_2 w_3 \ldots$ with every $w_i$ in $\mathcal{L}(F)$. If all $w_i$ may be empty, the result can be the empty word or another finite word. The condition makes every round contribute at least one letter.

</details>

</quiz-question>

<quiz-question answer="2">

An NBA has the states $q_0$ (initial) and $q_1$ (accepting) and the transitions $q_0 \xrightarrow{\mathit{true}} q_0$, $q_0 \xrightarrow{\neg \mathit{pump}} q_1$ and $q_1 \xrightarrow{\neg \mathit{pump}} q_1$. It reads a word in which the pump is on at infinitely many moments and off at infinitely many moments. What happens?

1. The word is accepted, because the automaton can enter $q_1$ at infinitely many moments
2. The word is rejected: an attempt that enters $q_1$ gets stuck at the next letter with $\mathit{pump}$, and the run that stays in $q_0$ never visits $q_1$
3. The word is accepted, because some run visits $q_1$ at least once

<details>
<summary>Explanation</summary>

A run is one infinite sequence of states, and it must visit $q_1$ infinitely often. From $q_1$ there is no way back to $q_0$ and no transition for a letter with $\mathit{pump}$. Entering $q_1$ is therefore a guess that the pump stays off forever, and on this word every such guess is wrong. Visits to $q_1$ by different attempts do not add up to one accepting run.

</details>

</quiz-question>

<quiz-question answer="1">

A deterministic Büchi automaton over $\mathit{AP} = \{\mathit{beat}\}$ is in $q_1$ after every letter with $\mathit{beat}$ and in $q_0$ otherwise, also at the start. With $F = \{q_1\}$ it accepts "infinitely often $\mathit{beat}$". What does it accept with $F = \{q_0\}$?

1. The words with infinitely many letters without $\mathit{beat}$
2. The words in which $\mathit{beat}$ occurs only finitely often
3. The complement of the original language

<details>
<summary>Explanation</summary>

The run visits $q_0$ after every letter without $\mathit{beat}$, so it visits $q_0$ infinitely often exactly when such letters occur infinitely often. A word that alternates between $\{\mathit{beat}\}$ and $\emptyset$ is accepted with either choice of $F$, so the new language is not the complement. The complement would be "only finitely often $\mathit{beat}$", which no deterministic Büchi automaton accepts.

</details>

</quiz-question>

<quiz-question answer="2">

The proof that no DBA accepts $(a + b)^* . b^\omega$ builds the word $b^{n_1} a \, b^{n_2} a \, b^{n_3} a \ldots$ step by step. Where does the proof use that the automaton is deterministic?

1. To make sure that the automaton has finitely many states
2. To conclude that the run on the final word passes through the accepting states found in the earlier steps, because it extends the single run on every prefix
3. To make sure that the final word contains infinitely many $a$

<details>
<summary>Explanation</summary>

Each step shows that the run on some word $b^{n_1} a \ldots b^{n_k} a \, b^\omega$ visits $F$ after the prefix that ends with the block $b^{n_k}$. In a DBA the run on a longer word with the same prefix behaves identically on that prefix. An NBA could use a different run for each word, and the argument would collapse. The sump pump automaton of the chapter, an NBA for this language, shows that it does collapse.

</details>

</quiz-question>

<quiz-question answer="3">

Two NBA read the same word in parallel, and the product declares the states of $F_1 \times F_2$ accepting. What is wrong with this construction for the intersection?

1. Nothing, it is correct for Büchi automata as it is for NFA
2. It may accept too much: a word accepted by only one of the automata can get through
3. It may accept too little: both automata can visit accepting states infinitely often without ever being in them at the same moment

<details>
<summary>Explanation</summary>

Every run that visits $F_1 \times F_2$ infinitely often is accepting in both components, so nothing wrong is accepted. But two accepting runs need not synchronise their accepting visits. The generalised acceptance $\{F_1 \times Q_2, Q_1 \times F_2\}$, or the product with two copies, asks for each condition separately.

</details>

</quiz-question>

<quiz-question answer="1">

An NBA has exactly one accepting state $q$. It is reachable from the initial state, but no path leads from $q$ back to $q$. What is the language of the automaton?

1. The empty language
2. A nonempty language, because an accepting state is reachable
3. This depends on the letters on the transitions

<details>
<summary>Explanation</summary>

An accepting run must visit $q$ infinitely often, and between two visits it travels along a cycle through $q$. Without such a cycle every run visits $q$ at most once. Reachability of an accepting state is enough for an NFA, not for an NBA. The letters do not matter for this test.

</details>

</quiz-question>
