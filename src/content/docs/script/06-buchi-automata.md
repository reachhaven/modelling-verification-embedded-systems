---
title: "6 · Büchi automata and ω-regular properties"
description: Automata that read infinite words, the ω-regular properties they recognise, and what determinism, intersection and emptiness mean once acceptance is about visiting a state again and again.
---

Chapter 5 checked safety properties by letting a finite automaton watch for a bad prefix. Many requirements of embedded systems have no bad prefix at all: a watchdog must be served again and again, a request must be granted at some point, a sump pump must come to rest. This chapter introduces automata that judge a whole infinite behaviour, the Büchi automata, and the class of properties they recognise.

[Open the slides](../../slides/06-buchi-automata/) · [Test yourself](../../tests/06-buchi-automata/)

## Why finite words are not enough

The watchdog timer of Chapter 3 restarts a processor unless the supervised task serves it in time. If we leave the exact timing aside, the requirement on the task is that this service, its heartbeat, occurs infinitely often. Take $\mathit{AP} = \{\mathit{beat}\}$. As agreed in Chapter 4, transition systems have no terminal states, so every trace is an infinite word $\sigma = A_0 A_1 A_2 \ldots$ whose letters are sets of atomic propositions.

Suppose a monitor has watched a prefix of a trace and has not seen a single heartbeat. It cannot report a violation, because the next letter may contain $\mathit{beat}$, and so may infinitely many later ones. Every finite word can be extended to an infinite word that satisfies the requirement. Chapter 4 called a property with this feature a **liveness property**. It has no bad prefixes, so the method of Chapter 5 has nothing to search for. The property is far from trivial, though: software that hangs in a loop without a heartbeat violates it. The violation is a fact about the infinite word as a whole.

<section class="slide">

### What a finite prefix can show

| Requirement | Refuted by a finite prefix |
| --- | --- |
| The two doors are never open together | Yes, the prefix that ends with both doors open |
| The heartbeat occurs infinitely often | No |
| Every request is eventually granted | No |
| The pump eventually stays off | No |

The last three are liveness properties. An automaton that recognises them must accept or reject infinite words.

</section>

## Infinite words and ω-regular expressions

An **infinite word** over an alphabet $\Sigma$ is an infinite sequence $A_0 A_1 A_2 \ldots$ of letters. $\Sigma^\omega$ denotes the set of all infinite words, as $\Sigma^*$ denotes the set of all finite words and $\Sigma^+$ the set of the nonempty ones. A finite word $w$ can be put in front of an infinite word $\sigma$, which gives the infinite word $w\sigma$. Nothing can be appended to an infinite word.

As an example that needs no propositions, let two sensors A and B share a bus. In every time slot exactly one of them transmits, so a behaviour of the bus is an infinite word over $\Sigma = \{a, b\}$.

<section class="slide">

### Infinite repetition

For a language $L \subseteq \Sigma^*$ of finite words and a language $L' \subseteq \Sigma^\omega$ of infinite words:

$$
L . L' = \{\, w\sigma \mid w \in L,\ \sigma \in L' \,\}
$$

For $L \subseteq \Sigma^+$:

$$
L^\omega = \{\, w_1 w_2 w_3 \ldots \mid w_i \in L \text{ for all } i \ge 1 \,\}
$$

- The star $L^*$ repeats finitely often, $L^\omega$ infinitely often.
- $\varepsilon \notin L$ is required: repeating the empty word forever gives no infinite word.

</section>

The regular expressions of Chapter 5 describe languages of finite words with union $+$, concatenation and the star. This chapter writes concatenation with a dot, which keeps long proposition names apart. For infinite words the expressions get one more operator.

<section class="slide">

### ω-regular expressions

An **ω-regular expression** over $\Sigma$ has the form

$$
G = E_1 . F_1^\omega + \ldots + E_n . F_n^\omega
$$

with $n \ge 1$ and regular expressions $E_i$, $F_i$ such that $\varepsilon \notin \mathcal{L}(F_i)$. Its language is

$$
\mathcal{L}_\omega(G) = \mathcal{L}(E_1) . \mathcal{L}(F_1)^\omega \cup \ldots \cup \mathcal{L}(E_n) . \mathcal{L}(F_n)^\omega
$$

A language $L \subseteq \Sigma^\omega$ is **ω-regular** if $L = \mathcal{L}_\omega(G)$ for some ω-regular expression $G$.

</section>

Each summand describes a finite start-up phase $E_i$ followed by endlessly many rounds, each taken from $F_i$. The operator $\omega$ stands at the end of a summand and nowhere else, because an infinite word leaves no room behind it. $E_i$ may be $\varepsilon$, so $F^\omega$ alone is an ω-regular expression.

On the bus, $(b^* . a)^\omega$ describes the words in which sensor A transmits infinitely often: every round ends with an $a$, and there are infinitely many rounds. The word $a^\omega$ belongs to this language, so the expression does not ask for any $b$. The expression $(a + b)^* . b^\omega$ describes the words in which A falls silent from some slot on. The expression $(b^* . a . a^* . b)^\omega$ asks for infinitely many slots of each sensor, because every round contains both letters.

## ω-regular properties

A linear-time property over $\mathit{AP}$ is a set $P \subseteq (2^{\mathit{AP}})^\omega$, and $T \models P$ means $\mathit{Traces}(T) \subseteq P$. The property is **ω-regular** if it is an ω-regular language over the alphabet $\Sigma = 2^{\mathit{AP}}$.

The letters of this alphabet are sets such as $\emptyset$ and $\{\mathit{beat}\}$. As on the edges of the automata in Chapter 5, a propositional formula $\Phi$ stands for all letters $A \subseteq \mathit{AP}$ with $A \models \Phi$. In an expression it abbreviates their sum. Over $\mathit{AP} = \{\mathit{beat}\}$ the formula $\neg \mathit{beat}$ stands for the letter $\emptyset$, and $\mathit{true}$ stands for $\emptyset + \{\mathit{beat}\}$.

<section class="slide">

### Four ω-regular properties

| Property | Expression |
| --- | --- |
| Always $\Phi$, an invariant | $\Phi^\omega$ |
| Infinitely often $\mathit{beat}$ | $((\neg \mathit{beat})^* . \mathit{beat})^\omega$ |
| Eventually forever $\neg \mathit{pump}$ | $\mathit{true}^* . (\neg \mathit{pump})^\omega$ |
| Every $\mathit{req}$ is followed by a $\mathit{grant}$ | $((\neg \mathit{grant})^* . \mathit{grant})^\omega + (\varepsilon + \mathit{true}^* . \mathit{grant}) . (\neg \mathit{req} \wedge \neg \mathit{grant})^\omega$ |

A formula stands for the set of letters of $2^{\mathit{AP}}$ that satisfy it.

</section>

The first row shows that invariants are ω-regular as well. For the airlock of Chapter 2, $\Phi$ is $\neg(\mathit{innerOpen} \wedge \mathit{outerOpen})$.

The last row is a **response property**: whenever $\mathit{req}$ holds, $\mathit{grant}$ holds at the same moment or later. The expression lists the two ways in which this can come about. Either grants never stop, and then every request is served. Or there is a last grant, or none at all, and no request is made afterwards.

## Büchi automata

A Büchi automaton looks exactly like the NFA of Chapter 5. The difference lies in what it reads and when it accepts. An NFA accepts a finite word if a run ends in an accepting state. An infinite word has no end, so a Büchi automaton asks that a run passes through accepting states again and again.

<section class="slide">

### Nondeterministic Büchi automaton

A **nondeterministic Büchi automaton** (NBA) is a tuple $\mathcal{A} = (Q, \Sigma, \delta, Q_0, F)$ with a finite set of states $Q$, an alphabet $\Sigma$, a transition function $\delta : Q \times \Sigma \to 2^Q$, initial states $Q_0 \subseteq Q$ and accepting states $F \subseteq Q$.

- A **run** on $\sigma = A_0 A_1 A_2 \ldots \in \Sigma^\omega$ is an infinite sequence $q_0 q_1 q_2 \ldots$ with $q_0 \in Q_0$ and $q_{i+1} \in \delta(q_i, A_i)$ for all $i \ge 0$.
- A run is **accepting** if $q_i \in F$ for infinitely many $i$, written $\exists^\infty i.\ q_i \in F$.

$$
\mathcal{L}_\omega(\mathcal{A}) = \{\, \sigma \in \Sigma^\omega \mid \mathcal{A} \text{ has an accepting run on } \sigma \,\}
$$

</section>

Since $Q$ is finite, a run that visits $F$ infinitely often visits one particular accepting state infinitely often. This small observation carries several of the proofs below.

The first example recognises "infinitely often $\mathit{beat}$".

<section class="slide">

### Example: the heartbeat recurs

```mermaid
flowchart LR
  start(( )) --> q0
  q0(("q0"))
  q1((("q1")))
  q0 -- "not beat" --> q0
  q0 -- "beat" --> q1
  q1 -- "beat" --> q1
  q1 -- "not beat" --> q0
```

The automaton is in $q_1$ exactly after a letter with $\mathit{beat}$. A run visits $q_1$ infinitely often if and only if the heartbeat occurs infinitely often.

</section>

On a word that begins with $\emptyset \, \{\mathit{beat}\} \, \emptyset \, \emptyset \, \{\mathit{beat}\}$ the run begins with $q_0 \, q_0 \, q_1 \, q_0 \, q_0 \, q_1$. This automaton is deterministic: every word has exactly one run. The second example is not. It concerns a sump pump, which drains a pit and must eventually stay off.

<section class="slide">

### Example: the sump pump comes to rest

```mermaid
flowchart LR
  start(( )) --> q0
  q0(("q0"))
  q1((("q1")))
  q0 -- "true" --> q0
  q0 -- "not pump" --> q1
  q1 -- "not pump" --> q1
```

In $q_0$ the automaton waits. At some letter without $\mathit{pump}$ it guesses that the pump stays off from now on and moves to $q_1$. In $q_1$ a letter with $\mathit{pump}$ has no transition.

</section>

Consider the word $\{\mathit{pump}\} \, \emptyset \, \{\mathit{pump}\} \, \emptyset \, \emptyset \, \emptyset \ldots$, in which the pump is off from the fourth letter on. One run stays in $q_0$ forever and is not accepting. An attempt to move to $q_1$ on the second letter gets stuck at the third, because $\delta(q_1, \{\mathit{pump}\}) = \emptyset$, so it is not a run at all. Moving on the fourth letter gives the run $q_0 \, q_0 \, q_0 \, q_0 \, q_1 \, q_1 \ldots$, which is accepting. One accepting run is enough, so the automaton accepts the word. If the pump runs infinitely often, every move to $q_1$ gets stuck later, and the only run is the one that stays in $q_0$. Nondeterminism is here a guess about the entire future, and no finite part of the input can confirm it.

The response property of the table needs two states as well: $q_0$ for "no request is waiting", which is initial and accepting, and $q_1$ for "a request is waiting". The letter $\mathit{req} \wedge \neg \mathit{grant}$ leads from $q_0$ to $q_1$, a letter with $\mathit{grant}$ leads back, and all other letters keep the state. A run fails to be accepting exactly when it stays in $q_1$ from some moment on, that is, when some request is never granted.

## Expressions and automata describe the same languages

<section class="slide">

### NBA and ω-regular expressions

**Theorem.** A language of infinite words is ω-regular if and only if some NBA accepts it.

From an NBA to an expression: let $L_{q,p}$ be the set of finite words that lead from state $q$ to state $p$. Then

$$
\mathcal{L}_\omega(\mathcal{A}) = \bigcup_{q \in Q_0,\ p \in F} L_{q,p} . \left( L_{p,p} \setminus \{\varepsilon\} \right)^\omega
$$

Every $L_{q,p}$ is regular: it is the language of the NFA $(Q, \Sigma, \delta, \{q\}, \{p\})$.

</section>

The formula restates the observation above. An accepting run starts in some $q \in Q_0$ and visits some $p \in F$ infinitely often. Cutting the word at these visits gives a first piece that leads from $q$ to $p$ and infinitely many nonempty pieces that lead from $p$ back to $p$. Conversely, runs for such pieces can be glued into one accepting run. For the sump pump automaton, $L_{q_0,q_1} = \mathit{true}^* . \neg\mathit{pump} . (\neg\mathit{pump})^*$ and $L_{q_1,q_1} \setminus \{\varepsilon\} = \neg\mathit{pump} . (\neg\mathit{pump})^*$. The resulting expression describes the same language as $\mathit{true}^* . (\neg\mathit{pump})^\omega$.

The other direction builds an automaton along the structure of the expression. By Chapter 5, every regular expression $E_i$ and $F_i$ has an NFA. Three constructions do the rest.

<section class="slide">

### From an expression to an NBA

| Language | Construction |
| --- | --- |
| $\mathcal{L}_\omega(\mathcal{A}_1) \cup \mathcal{L}_\omega(\mathcal{A}_2)$ | Put both NBA side by side. Initial and accepting states are those of both. |
| $\mathcal{L}(\mathcal{B})^\omega$ for an NFA $\mathcal{B}$ with $\varepsilon \notin \mathcal{L}(\mathcal{B})$ | Give $\mathcal{B}$ one initial state $q_0$ without incoming transitions. Copy every transition into an accepting state as a transition to $q_0$. Accepting: $\{q_0\}$. |
| $\mathcal{L}(\mathcal{B}) . \mathcal{L}_\omega(\mathcal{A})$ | Copy every transition into an accepting state of $\mathcal{B}$ as a transition to the initial states of $\mathcal{A}$. Accepting: those of $\mathcal{A}$. |

</section>

In the second construction, a fresh initial state that copies the outgoing transitions of the old initial states provides the required form. The form matters. Since no original transition enters $q_0$, every return to $q_0$ uses a copied transition, so the letters read since the last visit form a word of $\mathcal{L}(\mathcal{B})$. A run that returns to $q_0$ infinitely often therefore splits its word into infinitely many such words, which is the definition of $\mathcal{L}(\mathcal{B})^\omega$. In the third construction the run starts in $\mathcal{B}$ and changes to $\mathcal{A}$ with the last letter of the finite part. If $\varepsilon \in \mathcal{L}(\mathcal{B})$, the initial states of $\mathcal{A}$ are initial as well.

## Deterministic Büchi automata are weaker

An NBA is **deterministic**, a DBA for short, if $|Q_0| \le 1$ and $|\delta(q, A)| \le 1$ for all $q$ and $A$. For finite words the subset construction of Chapter 5 turns every NFA into an equivalent DFA. For infinite words no such construction can exist.

<section class="slide">

### No DBA for "eventually forever"

**Theorem.** No DBA accepts $L = (a + b)^* . b^\omega$.

Proof idea: assume that a DBA accepts $L$.

- $b^\omega \in L$, so its run visits $F$ after some prefix $b^{n_1}$.
- $b^{n_1} a \, b^\omega \in L$, so its run visits $F$ again after $b^{n_1} a \, b^{n_2}$.
- Repeating this gives $b^{n_1} a \, b^{n_2} a \, b^{n_3} a \ldots$ Its run visits $F$ infinitely often, but the word is not in $L$.

</section>

Two facts about a DBA make the idea precise: a word has at most one run, and this run extends the run on each of its prefixes. Assume that a DBA $\mathcal{A}$ accepts $L$. The word $b^\omega$ lies in $L$, so its run is accepting and reaches a state of $F$ after reading $b^{n_1}$ for some $n_1 \ge 1$. The word $b^{n_1} a \, b^\omega$ lies in $L$ too. Its run begins like the previous one, and since it is accepting it reaches $F$ once more after a further $n_2 \ge 1$ letters $b$. Continuing in this way defines numbers $n_1, n_2, n_3, \ldots$ and the word $\sigma = b^{n_1} a \, b^{n_2} a \, b^{n_3} a \ldots$ On ever longer prefixes, the run of $\mathcal{A}$ on $\sigma$ agrees with the runs constructed along the way. So it visits $F$ after each block $b^{n_k}$, hence infinitely often, and $\mathcal{A}$ accepts $\sigma$. But $\sigma$ contains infinitely many $a$ and is not in $L$, a contradiction.

The sump pump automaton, with $b$ in place of $\neg\mathit{pump}$, is an NBA for $L$. NBA are therefore strictly more expressive than DBA, and the guess in that automaton is unavoidable. The algorithms of Chapter 7 work on nondeterministic automata directly.

## Closure properties and generalised Büchi automata

The union of two ω-regular languages is ω-regular by the side-by-side construction. Intersection needs more thought. For finite words, Chapter 5 ran two automata $\mathcal{A}_1$ and $\mathcal{A}_2$ in parallel and accepted in $F_1 \times F_2$, that is, when both were in an accepting state. For Büchi automata this product can accept too little.

On the bus, let $\mathcal{A}_1$ be the heartbeat automaton with $a$ in place of $\mathit{beat}$ and $b$ in place of $\neg \mathit{beat}$. It accepts the words with infinitely many $a$. Let $\mathcal{A}_2$ do the same for $b$. After any letter exactly one of the two automata is in its accepting state, namely the one whose letter was just read. The pair of both accepting states is never reached, and the product with the accepting set $F_1 \times F_2$ accepts nothing, although $(a\,b)^\omega$ lies in both languages. The Büchi condition asks each automaton to accept infinitely often, not both at the same moments.

<section class="slide">

### Generalised Büchi automaton

A **generalised NBA** (GNBA) $\mathcal{G} = (Q, \Sigma, \delta, Q_0, \mathcal{F})$ has a set of acceptance sets $\mathcal{F} = \{\mathit{Acc}_1, \ldots, \mathit{Acc}_k\}$ with $\mathit{Acc}_i \subseteq Q$ and $k \ge 1$. A run $q_0 q_1 q_2 \ldots$ is accepting if it visits every set infinitely often:

$$
\exists^\infty j.\ q_j \in \mathit{Acc}_i \quad \text{for every } i \in \{1, \ldots, k\}
$$

- Intersection: the product of two NBA $\mathcal{A}_1$ and $\mathcal{A}_2$ with $\mathit{Acc}_1 = F_1 \times Q_2$ and $\mathit{Acc}_2 = Q_1 \times F_2$, where $F_1$ and $F_2$ are their accepting sets.
- An NBA is a GNBA with $k = 1$.

</section>

The product of two NBA has the states $Q_1 \times Q_2$ and the initial states $Q_{0,1} \times Q_{0,2}$, and it moves both components on every letter. With the two acceptance sets of the slide it accepts exactly the words that both automata accept: a pair of accepting runs is the same thing as a run of the product that visits $F_1 \times Q_2$ and $Q_1 \times F_2$ infinitely often. GNBA recognise no more languages than NBA, because the following construction turns the $k$ conditions into one.

<section class="slide">

### From GNBA to NBA

Take $k$ copies of $\mathcal{G}$: $Q' = Q \times \{1, \ldots, k\}$, $Q_0' = Q_0 \times \{1\}$, $F' = \mathit{Acc}_1 \times \{1\}$ and

$$
\delta'(\langle q, i \rangle, A) =
\begin{cases}
\delta(q, A) \times \{i\} & \text{if } q \notin \mathit{Acc}_i \\
\delta(q, A) \times \{(i \bmod k) + 1\} & \text{if } q \in \mathit{Acc}_i
\end{cases}
$$

Copy $i$ waits for a state of $\mathit{Acc}_i$ and then hands over to the next copy. The NBA has $k \cdot |Q|$ states.

</section>

A run of the new automaton visits $F'$ infinitely often only if it goes round all $k$ copies infinitely often, and it leaves copy $i$ only from a state of $\mathit{Acc}_i$. So it visits every $\mathit{Acc}_i$ infinitely often. Conversely, a run of $\mathcal{G}$ that visits every $\mathit{Acc}_i$ infinitely often never waits in one copy forever. For two NBA the result is a product with two copies and $2 \cdot |Q_1| \cdot |Q_2|$ states.

<section class="slide">

### Closure of ω-regular languages

| Operation | Construction on NBA | States |
| --- | --- | --- |
| Union | Side by side | $\vert Q_1 \vert + \vert Q_2 \vert$ |
| Intersection | Product with two copies | $2 \cdot \vert Q_1 \vert \cdot \vert Q_2 \vert$ |
| Complement | Exists, but is intricate | $2^{O(n \log n)}$ for $n$ states |

Swapping accepting and non-accepting states does not complement a Büchi automaton.

</section>

Complementation is stated here without proof. In Chapter 5, swapping the accepting states complemented a total DFA. The heartbeat automaton is total and deterministic, and the swap still fails: with $F = \{q_0\}$ it accepts the words with infinitely many letters without $\mathit{beat}$, and the word $(\{\mathit{beat}\} \, \emptyset)^\omega$ is accepted before and after the swap. The true complement, "only finitely often $\mathit{beat}$", is of the "eventually forever" kind and has no DBA at all. Model checking avoids the problem: Chapter 7 starts from an automaton for the negated property.

## Checking nonemptiness

<section class="slide">

### Nonemptiness

$\mathcal{L}_\omega(\mathcal{A}) \neq \emptyset$ if and only if some accepting state $q$ is

- reachable from an initial state, and
- on a cycle, that is, reachable from itself by at least one transition.

If $w$ labels a path to $q$ and $v$ labels a cycle through $q$, then $\mathcal{A}$ accepts $w . v^\omega$. A graph search decides the question in time linear in the size of $\mathcal{A}$.

</section>

If the language is nonempty, an accepting run visits some $q \in F$ infinitely often. The run reaches $q$, so $q$ is reachable, and the part of the run between two visits is a cycle. Conversely, a path to $q$ followed by endless rounds on the cycle is an accepting run. The letters on the transitions play no role in the test, only the graph does. The accepted word $w . v^\omega$ has the shape of a lasso, a finite stem and a loop, and every nonempty ω-regular language contains such a word. Chapter 7 turns this test into a model-checking algorithm.

## Exercises

### Exercise 6.1

A motor drive is observed through $\mathit{AP} = \{\mathit{run}, \mathit{fault}\}$. Give an ω-regular expression for each property, and say whether a finite prefix can refute it.

1. The drive never runs while a fault is present.
2. A fault occurs only finitely often.
3. The drive runs infinitely often and a fault occurs infinitely often.
4. After the first fault the drive never runs again.

<details>
<summary>Solution</summary>

1. $(\neg(\mathit{run} \wedge \mathit{fault}))^\omega$. This is an invariant. A prefix that ends with a letter containing both propositions refutes it.
2. $\mathit{true}^* . (\neg \mathit{fault})^\omega$. No prefix refutes it, because the faults may stop after any prefix.
3. $((\neg \mathit{run})^* . \mathit{run} . (\neg \mathit{fault})^* . \mathit{fault})^\omega$. A round lasts until the next letter with $\mathit{run}$ and from there until the next later letter with $\mathit{fault}$. Infinitely many rounds exist exactly when both occur infinitely often. No prefix refutes the property. The sum of the two expressions for "infinitely often" would be wrong: a sum is a union and means "or".
4. $(\neg \mathit{fault})^\omega + (\neg \mathit{fault})^* . \mathit{fault} . (\neg \mathit{run})^\omega$. Either no fault occurs, or the first fault is followed only by letters without $\mathit{run}$. A prefix with a fault and a later letter with $\mathit{run}$ refutes it.

</details>

### Exercise 6.2

A boot loader writes firmware pages to flash memory. Its behaviour is an infinite word over $\Sigma = \{w, r, o\}$: $w$ starts writing a new page, $r$ rewrites the page after a failed verification, and $o$ reports a successful verification. The NBA $\mathcal{A}$ describes unwanted behaviours.

```mermaid
flowchart LR
  start(( )) --> q0
  q0(("q0"))
  q1(("q1"))
  q2((("q2")))
  q0 -- "w" --> q1
  q1 -- "r" --> q1
  q1 -- "o" --> q0
  q1 -- "r" --> q2
  q2 -- "r" --> q2
```

1. Which of the words $(w\,r\,o)^\omega$, $w\,r^\omega$, $w\,o\,w\,r^\omega$ and $w\,r\,o\,r^\omega$ does $\mathcal{A}$ accept?
2. Give an ω-regular expression for $\mathcal{L}_\omega(\mathcal{A})$ and describe the language in words.
3. A colleague removes $q_2$ and makes $q_1$ accepting. Which of the four words are accepted now, and what has gone wrong?

<details>
<summary>Solution</summary>

1. $(w\,r\,o)^\omega$ is not accepted. To read an $o$ the automaton must be in $q_1$, so a run on this word can never move to $q_2$. Its only run is $(q_0 \, q_1 \, q_1)^\omega$, which never visits $q_2$. The word $w\,r^\omega$ is accepted by the run $q_0 \, q_1 \, q_2 \, q_2 \ldots$, and $w\,o\,w\,r^\omega$ by the run $q_0 \, q_1 \, q_0 \, q_1 \, q_2 \, q_2 \ldots$ The word $w\,r\,o\,r^\omega$ has no run: after $w\,r\,o$ the automaton is in $q_0$, which has no transition for $r$.
2. The theorem gives $L_{q_0,q_2} . (L_{q_2,q_2} \setminus \{\varepsilon\})^\omega$ with $L_{q_0,q_2} = (w . r^* . o)^* . w . r . r^*$ and $L_{q_2,q_2} \setminus \{\varepsilon\} = r . r^*$. This simplifies to $(w . r^* . o)^* . w . r^\omega$: after finitely many pages that were written successfully, one page is rewritten forever.
3. The words $(w\,r\,o)^\omega$, $w\,r^\omega$ and $w\,o\,w\,r^\omega$ are accepted, and $w\,r\,o\,r^\omega$ still has no run. The new automaton also accepts the harmless behaviour in which every page is verified in the end, because that run visits $q_1$ infinitely often without staying there. "Stays in $q_1$ forever" cannot be expressed by making $q_1$ accepting. It needs the guess that the move to $q_2$ expresses.

</details>

### Exercise 6.3

On the bus of this chapter, the GNBA $\mathcal{G}$ has the states $p$ and $q$, the initial state $p$, the transitions $\delta(p, a) = \delta(q, a) = \{p\}$ and $\delta(p, b) = \delta(q, b) = \{q\}$, and the acceptance sets $\mathit{Acc}_1 = \{p\}$ and $\mathit{Acc}_2 = \{q\}$.

1. Which language does $\mathcal{G}$ accept?
2. Construct the equivalent NBA with the copy construction.
3. Trace the words $(a\,b)^\omega$ and $a^\omega$ on the NBA.
4. Confirm with the nonemptiness criterion that the language is not empty.

<details>
<summary>Solution</summary>

1. The state records the last letter: $p$ after an $a$ and at the start, $q$ after a $b$. A run visits $p$ infinitely often exactly when $a$ occurs infinitely often, and likewise for $q$ and $b$. So $\mathcal{G}$ accepts the words in which both sensors transmit infinitely often.
2. The NBA has the states $\langle p, 1 \rangle$, $\langle p, 2 \rangle$, $\langle q, 1 \rangle$ and $\langle q, 2 \rangle$, the initial state $\langle p, 1 \rangle$ and $F' = \{\langle p, 1 \rangle\}$. Since $p \in \mathit{Acc}_1$, the successors of $\langle p, 1 \rangle$ lie in copy 2. Since $q \in \mathit{Acc}_2$, the successors of $\langle q, 2 \rangle$ lie in copy 1. The states $\langle p, 2 \rangle$ and $\langle q, 1 \rangle$ keep their copy.

```mermaid
flowchart LR
  start(( )) --> p1
  p1((("p, 1")))
  p2(("p, 2"))
  q2(("q, 2"))
  q1(("q, 1"))
  p1 -- "a" --> p2
  p1 -- "b" --> q2
  p2 -- "a" --> p2
  p2 -- "b" --> q2
  q2 -- "a" --> p1
  q2 -- "b" --> q1
  q1 -- "b" --> q1
  q1 -- "a" --> p1
```

3. The run on $(a\,b)^\omega$ is $\langle p, 1 \rangle \langle p, 2 \rangle \langle q, 2 \rangle \langle p, 1 \rangle \langle q, 2 \rangle \langle p, 1 \rangle \ldots$ It visits $\langle p, 1 \rangle$ infinitely often, so the word is accepted. The run on $a^\omega$ is $\langle p, 1 \rangle \langle p, 2 \rangle \langle p, 2 \rangle \ldots$ It waits in copy 2 for a $b$ that never comes, so the word is rejected.
4. The accepting state $\langle p, 1 \rangle$ is initial, hence reachable, and it lies on the cycle $\langle p, 1 \rangle \xrightarrow{b} \langle q, 2 \rangle \xrightarrow{a} \langle p, 1 \rangle$. With the empty stem this yields the accepted word $(b\,a)^\omega$.

</details>

## Summary

- Liveness properties have no bad prefixes. Judging them takes languages of infinite words.
- An ω-regular expression is a sum of terms $E . F^\omega$. An ω-regular property is an ω-regular language over $2^{\mathit{AP}}$.
- An NBA accepts a word if some run visits accepting states infinitely often. NBA and ω-regular expressions describe the same languages.
- Deterministic Büchi automata are strictly weaker: "eventually forever" needs a guess.
- ω-regular languages are closed under union, intersection and complement. Intersection needs generalised acceptance or a product with two copies.
- The language of an NBA is nonempty exactly when a reachable accepting state lies on a cycle.

## Further reading

- C. Baier and J.-P. Katoen, *Principles of Model Checking*, MIT Press, 2008, Section 4.3, gives full proofs of the constructions sketched here.
- W. Thomas, "Automata on infinite objects", in *Handbook of Theoretical Computer Science*, volume B, Elsevier, 1990, surveys automata on infinite words, including deterministic automata with stronger acceptance conditions and complementation.
- O. Kupferman, "Automata Theory and Model Checking", in E. M. Clarke, T. A. Henzinger, H. Veith and R. Bloem (eds.), *Handbook of Model Checking*, Springer, 2018, pp. 107-151, surveys automata theory as model checking uses it.
- A. Duret-Lutz, E. Renault, M. Colange et al., "From Spot 2.0 to Spot 2.10: What's New?", *Computer Aided Verification (CAV 2022)*, LNCS 13372, Springer, 2022, pp. 174-187, describes Spot, a library for LTL and ω-automata with arbitrary acceptance conditions, in which the constructions of this chapter can be tried out.
