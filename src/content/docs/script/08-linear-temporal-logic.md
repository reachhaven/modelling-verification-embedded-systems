---
title: "8 · Linear temporal logic"
description: A formula language for properties of infinite behaviours, its meaning on words and transition systems, the patterns that cover most requirements, and how a formula is checked through a Büchi automaton for its negation.
---

Chapters 5 to 7 described properties by automata and checked them with a product construction. The method is general, but an automaton is an awkward way to write a requirement down. This chapter introduces linear temporal logic (LTL), in which a requirement such as "every call is eventually served" takes one line, and shows how a model checker turns such a line into the automaton that Chapter 7 needs.

[Open the slides](../../slides/08-linear-temporal-logic/) · [Test yourself](../../tests/08-linear-temporal-logic/)

## Why a logic

An automaton describes a property exactly, and Chapter 7 checks any property that is given as a nondeterministic Büchi automaton (NBA). The difficulty lies with the people who write and review it. To specify "every call is eventually served" for a lift, an engineer has to invent states, edge labels and an acceptance set, and a reviewer has to recover the sentence from the drawing. Two requirements together need a product automaton. The model checker works with the complement of the property, and complementing an NBA can cost exponentially many states.

A logic removes these obstacles. A formula reads like the sentence it formalises. Two requirements are joined by $\wedge$. The complement of a property is its formula with $\neg$ in front. An automaton is still needed for the check, but a program builds it.

<section class="slide">

### Why a logic

| Task | With an automaton | With a formula |
| --- | --- | --- |
| Write a requirement | Design states and acceptance | One line |
| Review it | Reconstruct the intent | Read the sentence |
| Combine two | Product construction | $\varphi_1 \wedge \varphi_2$ |
| Complement | Exponential for an NBA | $\neg\varphi$ |

A tool translates the formula into the automaton that the algorithm of Chapter 7 needs.

</section>

## A running example: the lift

A lift serves an upper floor. We observe three facts: a call from that floor is pending ($\mathit{call}$), the cabin is moving ($\mathit{moving}$), and the door stands open at the upper floor ($\mathit{open}$).

<section class="slide">

### The lift as a transition system

```mermaid
flowchart LR
  start(( )) --> s0
  s0(("s0<br/>idle"))
  s1(("s1<br/>call"))
  s2(("s2<br/>call, moving"))
  s3(("s3<br/>open"))
  s0 -- rest --> s0
  s0 -- press --> s1
  s1 -- wait --> s1
  s1 -- depart --> s2
  s2 -- arrive --> s3
  s3 -- leave --> s0
```

$\mathit{AP} = \{\mathit{call}, \mathit{moving}, \mathit{open}\}$, for example $L(s_0) = \emptyset$ and $L(s_2) = \{\mathit{call}, \mathit{moving}\}$.

</section>

Each node lists the propositions that hold in its state, and none holds in $s_0$. The `wait` loop in $s_1$ stands for what the model leaves out: the cabin may serve other floors before it departs. Throughout this chapter transition systems have no terminal states, so every path and every trace is infinite.

## The syntax of LTL

LTL formulas are built over the atomic propositions of the system. They consist of propositional logic and two temporal operators.

<section class="slide">

### Syntax of LTL

For $a \in \mathit{AP}$:

$$
\varphi ::= \mathit{true} \;\mid\; a \;\mid\; \varphi_1 \wedge \varphi_2 \;\mid\; \neg\varphi \;\mid\; \bigcirc\varphi \;\mid\; \varphi_1 \mathbin{\mathsf{U}} \varphi_2
$$

- $\bigcirc\varphi$, **next**: $\varphi$ holds one step later.
- $\varphi_1 \mathbin{\mathsf{U}} \varphi_2$, **until**: $\varphi_2$ holds at some point, and $\varphi_1$ holds at every point before it.

</section>

Disjunction, implication and $\mathit{false}$ are derived as in propositional logic. Unary operators bind most tightly, then $\mathsf{U}$, then $\wedge$ and $\vee$, then $\to$. A formula never names a point in time. It is evaluated at one position of a behaviour, and the temporal operators move the attention to later positions. Two derived operators are used far more often than until itself, and two more complete the set.

<section class="slide">

### Derived operators

| Operator | Definition | Reading |
| --- | --- | --- |
| $\Diamond\varphi$ | $\mathit{true} \mathbin{\mathsf{U}} \varphi$ | eventually $\varphi$ |
| $\Box\varphi$ | $\neg\Diamond\neg\varphi$ | always $\varphi$ |
| $\varphi \mathbin{\mathsf{W}} \psi$ | $(\varphi \mathbin{\mathsf{U}} \psi) \vee \Box\varphi$ | weak until |
| $\varphi \mathbin{\mathsf{R}} \psi$ | $\neg(\neg\varphi \mathbin{\mathsf{U}} \neg\psi)$ | release |

Tools write $\mathsf{X}$, $\mathsf{F}$, $\mathsf{G}$, $\mathsf{U}$ for $\bigcirc$, $\Diamond$, $\Box$, $\mathsf{U}$.

</section>

Weak until drops the promise that $\psi$ arrives: if it never does, $\varphi$ must hold forever. Release is the dual of until: $\psi$ must hold up to and including the first position at which $\varphi$ holds, and forever if there is no such position. In the ASCII notation of most tools the sentence "every call is eventually served" reads `G (call -> F open)`.

## Semantics

A formula is interpreted over an infinite word $\sigma = A_0 A_1 A_2 \ldots$ in which every letter $A_i \subseteq \mathit{AP}$ is the set of propositions that hold at position $i$. The suffix that starts at position $j$ is $\sigma[j..] = A_j A_{j+1} \ldots$

<section class="slide">

### Semantics over infinite words

$$
\begin{aligned}
\sigma &\models \mathit{true} \\
\sigma &\models a &&\text{iff } a \in A_0 \\
\sigma &\models \varphi_1 \wedge \varphi_2 &&\text{iff } \sigma \models \varphi_1 \text{ and } \sigma \models \varphi_2 \\
\sigma &\models \neg\varphi &&\text{iff } \sigma \not\models \varphi \\
\sigma &\models \bigcirc\varphi &&\text{iff } \sigma[1..] \models \varphi \\
\sigma &\models \varphi_1 \mathbin{\mathsf{U}} \varphi_2 &&\text{iff } \exists j \ge 0 :\ \sigma[j..] \models \varphi_2 \text{ and } \forall i < j :\ \sigma[i..] \models \varphi_1
\end{aligned}
$$

$\mathit{Words}(\varphi) = \{\, \sigma \in (2^{\mathit{AP}})^\omega \mid \sigma \models \varphi \,\}$

</section>

The derived operators inherit their meaning from these clauses:

$$
\sigma \models \Diamond\varphi \iff \exists j \ge 0 :\ \sigma[j..] \models \varphi
\qquad\qquad
\sigma \models \Box\varphi \iff \forall j \ge 0 :\ \sigma[j..] \models \varphi
$$

Both include the current position: $j = 0$ is allowed, so $\varphi$ implies $\Diamond\varphi$, and $\varphi_2$ alone already satisfies $\varphi_1 \mathbin{\mathsf{U}} \varphi_2$. Two combinations deserve a reading of their own. $\Box\Diamond\varphi$ says that $\varphi$ holds at infinitely many positions, because after every position there is a later one with $\varphi$. $\Diamond\Box\varphi$ says that $\varphi$ holds from some position on, that is, at all but finitely many positions.

<section class="slide">

### Reading formulas on a word

$\sigma = \emptyset \; \{\mathit{call}\} \; \{\mathit{call}, \mathit{moving}\} \; \{\mathit{open}\} \; \emptyset^\omega$, a trace of the lift.

| Formula | Holds | Reason |
| --- | --- | --- |
| $\mathit{call}$ | no | $\mathit{call} \notin A_0$ |
| $\bigcirc\mathit{call}$ | yes | $\mathit{call} \in A_1$ |
| $\bigcirc(\mathit{call} \mathbin{\mathsf{U}} \mathit{open})$ | yes | call at 1 and 2, open at 3 |
| $\Box(\mathit{call} \to \Diamond\mathit{open})$ | yes | open at 3 follows both calls |
| $\Box\Diamond\mathit{open}$ | no | no open after position 3 |
| $\Diamond\Box\neg\mathit{call}$ | yes | no call from position 3 on |

</section>

A transition system satisfies a formula when all its behaviours do.

<section class="slide">

### Satisfaction by a transition system

- Path: $\pi \models \varphi$ iff $\mathit{trace}(\pi) \models \varphi$.
- State: $s \models \varphi$ iff every path that starts in $s$ satisfies $\varphi$.
- System:

$$
T \models \varphi \quad\text{iff}\quad \mathit{Traces}(T) \subseteq \mathit{Words}(\varphi) \quad\text{iff}\quad s_0 \models \varphi \text{ for all } s_0 \in I
$$

Caution: $T \not\models \varphi$ does not imply $T \models \neg\varphi$.

</section>

For a single word exactly one of $\varphi$ and $\neg\varphi$ holds. For a system the definition quantifies over all traces, and that changes the picture. $T \not\models \varphi$ says that some trace violates $\varphi$. $T \models \neg\varphi$ says that every trace violates it. The lift shows the gap with $\varphi = \Diamond\mathit{call}$. The path $s_0 \, s_0 \, s_0 \ldots$ never sees a call, and the path $s_0 \, s_1 \, s_1 \ldots$ sees one. The lift satisfies neither $\Diamond\mathit{call}$ nor $\neg\Diamond\mathit{call}$. A model checker that answers "no" has found one bad trace and nothing more.

## Property patterns

Most requirements in practice are instances of a handful of formula shapes. Knowing them makes writing a specification a matter of choosing a pattern and filling in the propositions.

<section class="slide">

### A catalogue of patterns

| Pattern | Shape | Lift example |
| --- | --- | --- |
| Invariant | $\Box\,\Phi$ | $\Box\,\neg(\mathit{moving} \wedge \mathit{open})$ |
| Eventually | $\Diamond\, a$ | $\Diamond\,\mathit{open}$ |
| Response | $\Box(a \to \Diamond\, b)$ | $\Box(\mathit{call} \to \Diamond\,\mathit{open})$ |
| Recurrence | $\Box\Diamond\, a$ | $\Box\Diamond\,\neg\mathit{call}$ |
| Persistence | $\Diamond\Box\, a$ | $\Diamond\Box\,\neg\mathit{moving}$ |
| Precedence | $\neg b \mathbin{\mathsf{W}} a$ | $\neg\mathit{open} \mathbin{\mathsf{W}} \mathit{call}$ |

$\Phi$ is a formula without temporal operators.

</section>

An invariant constrains every reachable state, as the airlock rule of Chapter 2 does. Response is the workhorse of liveness requirements: every request is followed by its answer. Recurrence asks for something to happen again and again, persistence for the system to settle. Precedence orders two events: no $b$ before the first $a$. In the terms of Chapter 4, invariants and precedence are safety properties, and the other four are liveness properties.

The precedence pattern shows why the choice between the two untils matters. $\neg\mathit{open} \mathbin{\mathsf{W}} \mathit{call}$ holds for the lift: the door stays shut as long as nobody has called. The stronger version $\neg\mathit{open} \mathbin{\mathsf{U}} \mathit{call}$ fails, because it also demands that a call arrives, and on the path $s_0 \, s_0 \, s_0 \ldots$ none does. Whenever a requirement contains the word "until", decide whether the second event is promised.

Of the six examples the lift satisfies the invariant and the precedence property. The response property fails on the path $s_0 \, s_1 \, s_1 \ldots$, on which a call waits forever. The fairness section returns to this.

## Equivalences

Two formulas are **equivalent**, written $\varphi \equiv \psi$, when $\mathit{Words}(\varphi) = \mathit{Words}(\psi)$. Equivalences are used to simplify formulas, to push negations inwards, and to check that two phrasings of a requirement mean the same.

<section class="slide">

### Equivalence laws

| Law | Equivalences |
| --- | --- |
| Duality | $\neg\bigcirc\varphi \equiv \bigcirc\neg\varphi$, $\;\neg\Diamond\varphi \equiv \Box\neg\varphi$, $\;\neg\Box\varphi \equiv \Diamond\neg\varphi$, $\;\neg(\varphi \mathbin{\mathsf{U}} \psi) \equiv \neg\varphi \mathbin{\mathsf{R}} \neg\psi$ |
| Idempotence | $\Diamond\Diamond\varphi \equiv \Diamond\varphi$, $\;\Box\Box\varphi \equiv \Box\varphi$, $\;\varphi \mathbin{\mathsf{U}} (\varphi \mathbin{\mathsf{U}} \psi) \equiv \varphi \mathbin{\mathsf{U}} \psi$ |
| Absorption | $\Diamond\Box\Diamond\varphi \equiv \Box\Diamond\varphi$, $\;\Box\Diamond\Box\varphi \equiv \Diamond\Box\varphi$ |
| Distribution | $\bigcirc(\varphi \mathbin{\mathsf{U}} \psi) \equiv \bigcirc\varphi \mathbin{\mathsf{U}} \bigcirc\psi$, $\;\Diamond(\varphi \vee \psi) \equiv \Diamond\varphi \vee \Diamond\psi$, $\;\Box(\varphi \wedge \psi) \equiv \Box\varphi \wedge \Box\psi$ |

</section>

Next is its own dual because every position has exactly one successor. The absorption laws say that there are only two ways to stack $\Diamond$ and $\Box$ that mean something new, namely $\Box\Diamond$ and $\Diamond\Box$. Distribution has to be applied with care: $\Diamond$ distributes over $\vee$ and $\Box$ over $\wedge$, but not the other way round. The word $(\{a\}\{b\})^\omega$ satisfies $\Diamond a \wedge \Diamond b$ and not $\Diamond(a \wedge b)$, and it satisfies $\Box(a \vee b)$ and not $\Box a \vee \Box b$.

<section class="slide">

### Expansion laws

$$
\begin{aligned}
\varphi \mathbin{\mathsf{U}} \psi &\equiv \psi \vee (\varphi \wedge \bigcirc(\varphi \mathbin{\mathsf{U}} \psi)) \\
\Diamond\varphi &\equiv \varphi \vee \bigcirc\Diamond\varphi \\
\Box\varphi &\equiv \varphi \wedge \bigcirc\Box\varphi \\
\varphi \mathbin{\mathsf{W}} \psi &\equiv \psi \vee (\varphi \wedge \bigcirc(\varphi \mathbin{\mathsf{W}} \psi)) \\
\varphi \mathbin{\mathsf{R}} \psi &\equiv \psi \wedge (\varphi \vee \bigcirc(\varphi \mathbin{\mathsf{R}} \psi))
\end{aligned}
$$

Each law splits a formula into a condition on the current position and an obligation for the rest of the word.

</section>

The expansion laws are the bridge to automata. An automaton reads one letter at a time, and an expansion law says what a temporal formula demands of that letter and what it passes on to the next position. Until and weak until obey the same law. They differ in how often the obligation may be passed on: weak until allows it forever, until only finitely often. Read as an equation for an unknown set of words, the law has several solutions, of which $\mathit{Words}(\varphi \mathbin{\mathsf{U}} \psi)$ is the smallest and $\mathit{Words}(\varphi \mathbin{\mathsf{W}} \psi)$ the largest.

## Fairness in LTL

The response property of the lift fails because of a behaviour no real lift shows: the cabin could depart at every moment and never does. Chapter 4 called the assumption that excludes such behaviours fairness. In LTL the three kinds of fairness are formulas. LTL speaks about state labels, so $\Phi$ stands for "the step is possible" and $\Psi$ for "the step has just been taken", both without temporal operators.

<section class="slide">

### Fairness assumptions as formulas

| Kind | Formula | Reading |
| --- | --- | --- |
| Unconditional | $\Box\Diamond\Psi$ | $\Psi$ infinitely often |
| Strong | $\Box\Diamond\Phi \to \Box\Diamond\Psi$ | if $\Phi$ infinitely often, then $\Psi$ infinitely often |
| Weak | $\Diamond\Box\Phi \to \Box\Diamond\Psi$ | if $\Phi$ from some point on, then $\Psi$ infinitely often |

With a conjunction $\mathit{fair}$ of such formulas, $\varphi$ holds under fairness iff $T \models (\mathit{fair} \to \varphi)$.

</section>

Unconditional fairness implies strong fairness, and strong fairness implies weak fairness, since $\Diamond\Box\Phi$ implies $\Box\Diamond\Phi$. For the lift, departing is possible when $\mathit{call} \wedge \neg\mathit{moving}$ holds, and it has happened when $\mathit{moving}$ holds. Weak fairness for departing is

$$
\mathit{fair} = \Diamond\Box(\mathit{call} \wedge \neg\mathit{moving}) \to \Box\Diamond\,\mathit{moving}.
$$

Every path that stays in $s_1$ forever violates $\mathit{fair}$, and on every other path a pending call is followed by $s_2$ and $s_3$. So the lift satisfies $\mathit{fair} \to \Box(\mathit{call} \to \Diamond\mathit{open})$. Fairness needs no algorithm of its own: the assumption becomes part of the formula. An assumption that no path of the system satisfies makes every property hold, so a fairness formula deserves the same review as the requirement.

## LTL model checking

The model-checking problem takes a finite transition system $T$ and an LTL formula $\varphi$ and asks whether $T \models \varphi$. Chapter 7 solved this problem for properties given by an NBA for the bad behaviours. What is missing is the step from a formula to an automaton.

<section class="slide">

### From a formula to an automaton

**Theorem.** For every LTL formula $\varphi$ over $\mathit{AP}$ there is an NBA $\mathcal{A}_\varphi$ over the alphabet $2^{\mathit{AP}}$ with

$$
\mathcal{L}_\omega(\mathcal{A}_\varphi) = \mathit{Words}(\varphi)
$$

and $2^{O(|\varphi|)}$ states, where $|\varphi|$ is the number of operators in $\varphi$.

- A state is a set of subformulas assumed to hold now.
- Transitions follow the expansion laws.
- One acceptance set per until subformula.

</section>

The construction works with the subformulas of $\varphi$ and their negations. A state of the automaton is a set $B$ of these formulas that can hold together at one position: for each subformula it contains either the subformula or its negation, and it respects the propositional operators. The automaton reads a letter $A$ in state $B$ only if $A$ is exactly the set of atomic propositions in $B$. It then moves to a state $B'$ that fits the expansion laws: $\bigcirc\psi \in B$ exactly when $\psi \in B'$, and $\psi_1 \mathbin{\mathsf{U}} \psi_2 \in B$ exactly when $\psi_2 \in B$, or $\psi_1 \in B$ and $\psi_1 \mathbin{\mathsf{U}} \psi_2 \in B'$. The initial states are those that contain $\varphi$.

The transitions alone would let a run carry $\psi_1 \mathbin{\mathsf{U}} \psi_2$ from state to state forever without $\psi_2$ ever holding. Acceptance excludes this. For each until subformula there is one acceptance set, made of the states that contain $\psi_2$ or do not contain $\psi_1 \mathbin{\mathsf{U}} \psi_2$. A run that visits every acceptance set infinitely often keeps every promise it makes. A formula without until gets the set of all states as its only acceptance set. The result is a generalised Büchi automaton, which Chapter 6 turns into an NBA. A formula with $n$ subformulas gives at most $2^n$ states, which explains the bound. The bound cannot be avoided in general: for some families of formulas every NBA is exponentially large.

With the theorem, the check is a chain of reformulations:

$$
T \models \varphi
\iff \mathit{Traces}(T) \cap \mathit{Words}(\neg\varphi) = \emptyset
\iff \mathit{Traces}(T) \cap \mathcal{L}_\omega(\mathcal{A}_{\neg\varphi}) = \emptyset
$$

The last statement is what Chapter 7 decides. The negation is applied to the formula, where it costs one symbol, and no automaton is ever complemented.

<section class="slide">

### The model-checking procedure

```mermaid
flowchart LR
  f["formula"] --> n["negate"]
  n --> a["NBA for the negation"]
  t["system T"] --> p["product"]
  a --> p
  p --> c{"accepting cycle?"}
  c -- yes --> ce["no, with a lasso<br/>as counterexample"]
  c -- no --> ok["yes, T satisfies<br/>the formula"]
```

Time $O(|T| \cdot 2^{O(|\varphi|)})$: linear in the system, exponential in the formula. The problem is PSPACE-complete.

</section>

For the lift and the response property, duality gives $\neg\Box(\mathit{call} \to \Diamond\mathit{open}) \equiv \Diamond(\mathit{call} \wedge \Box\neg\mathit{open})$. Two states are enough for this formula.

<section class="slide">

### An automaton for the bad behaviours

```mermaid
flowchart LR
  start(( )) --> q0
  q0(("q0"))
  q1((("q1")))
  q0 -- "true" --> q0
  q0 -- "call and not open" --> q1
  q1 -- "not open" --> q1
```

Accepts $\mathit{Words}(\Diamond(\mathit{call} \wedge \Box\neg\mathit{open}))$: some call is never followed by an open door.

</section>

The automaton waits in $q_0$, guesses the call that will never be served, and then accepts as long as the door stays shut. In the product with the lift, the state $\langle s_1, q_1 \rangle$ is reachable and has a transition to itself, because the lift may `wait` in $s_1$ and the label $\{\mathit{call}\}$ satisfies $\neg\mathit{open}$. That is an accepting cycle, and the lasso $s_0 \, s_1 \, s_1 \ldots$ is the counterexample: a call that waits forever. With $\mathit{fair} \to \varphi$ in place of $\varphi$ the same procedure finds no accepting cycle.

The automaton has $2^{O(|\varphi|)}$ states, the product has at most $|S|$ times as many, and the cycle search of Chapter 7 is linear in the size of the product. The exponent is not a weakness of this particular algorithm, since the problem is PSPACE-complete. In practice a formula has a few operators and the system has millions of states, so the size of the system decides whether a check finishes.

## Exercises

### Exercise 8.1

An alarm unit is observed through $\mathit{AP} = \{\mathit{alarm}, \mathit{ack}\}$. Consider the word

$$
\sigma = \emptyset \; \{\mathit{alarm}\} \; \{\mathit{alarm}\} \; \{\mathit{alarm}, \mathit{ack}\} \; \emptyset^\omega .
$$

Decide for each formula whether $\sigma$ satisfies it.

1. $\mathit{alarm} \mathbin{\mathsf{U}} \mathit{ack}$
2. $\bigcirc(\mathit{alarm} \mathbin{\mathsf{U}} \mathit{ack})$
3. $\Box(\mathit{alarm} \to (\mathit{alarm} \mathbin{\mathsf{U}} \mathit{ack}))$
4. $\Box\Diamond\,\mathit{ack}$
5. $\Diamond\Box\,\neg\mathit{alarm}$

<details>
<summary>Solution</summary>

1. No. The first position with $\mathit{ack}$ is 3, so $\mathit{alarm}$ would have to hold at positions 0, 1 and 2. It does not hold at position 0.
2. Yes. In $\sigma[1..]$ the alarm holds at the first two positions and $\mathit{ack}$ at the third.
3. Yes. The alarm holds at positions 1, 2 and 3. From each of them it keeps holding up to position 3, where $\mathit{ack}$ holds. At position 3 the until is satisfied at once.
4. No. After position 3 there is no $\mathit{ack}$, so it does not hold infinitely often.
5. Yes. From position 4 on the alarm is silent.

</details>

### Exercise 8.2

A pump empties a sump. The propositions are $\mathit{high}$ (the water level is high), $\mathit{dry}$ (the sump is empty) and $\mathit{pump}$ (the pump runs). Write each requirement as an LTL formula, name its pattern, and say whether it is a safety or a liveness property.

1. The pump never runs while the sump is dry.
2. Whenever the level is high, the pump runs at that moment or later.
3. Once the pump runs, it keeps running until the sump is dry. The requirement does not promise that the sump ever becomes dry.
4. From some moment on the level is never high again.

<details>
<summary>Solution</summary>

1. $\Box\,\neg(\mathit{pump} \wedge \mathit{dry})$, an invariant and a safety property.
2. $\Box(\mathit{high} \to \Diamond\,\mathit{pump})$, a response property and a liveness property. No finite observation refutes it, because the pump may still start later.
3. $\Box(\mathit{pump} \to (\mathit{pump} \mathbin{\mathsf{W}} \mathit{dry}))$. The weak until is needed because $\mathit{dry}$ is not promised. No single pattern of the catalogue fits: the formula puts a weak until, as in precedence, under an always. It is a safety property: a violation is visible as soon as the pump stops while the sump is not dry.
4. $\Diamond\Box\,\neg\mathit{high}$, a persistence property and a liveness property.

</details>

### Exercise 8.3

Prove each equivalence or refute it with a word.

1. $\Diamond\Box a \wedge \Diamond\Box b \equiv \Diamond\Box(a \wedge b)$
2. $\Box\Diamond a \wedge \Box\Diamond b \equiv \Box\Diamond(a \wedge b)$
3. $\Box(a \to \Diamond b) \equiv \Box\Diamond a \to \Box\Diamond b$

<details>
<summary>Solution</summary>

1. Equivalent. If $a$ holds from position $i$ on and $b$ from position $j$ on, then both hold from position $\max(i, j)$ on. The other direction is immediate.
2. Not equivalent. The word $(\{a\}\{b\})^\omega$ contains $a$ infinitely often and $b$ infinitely often, but never both at the same position.
3. Not equivalent. The left formula implies the right one: if $a$ occurs infinitely often and every $a$ is followed by a $b$, then $b$ occurs infinitely often. The converse fails for $\{a\}\,\emptyset^\omega$. This word satisfies the right formula, because $a$ does not occur infinitely often, and violates the left one, because its only $a$ is never followed by a $b$.

</details>

### Exercise 8.4

Change the lift: replace the `wait` loop by a detour through a new state $s_4$ with $L(s_4) = \{\mathit{call}, \mathit{busy}\}$ and the transitions $s_1 \xrightarrow{\mathit{defer}} s_4$ and $s_4 \xrightarrow{\mathit{resume}} s_1$. Let $\mathit{ready} = \mathit{call} \wedge \neg\mathit{moving} \wedge \neg\mathit{busy}$, which holds exactly in $s_1$, and $\varphi = \Box(\mathit{call} \to \Diamond\mathit{open})$.

1. Give a path that violates $\varphi$.
2. Does the weak fairness assumption $\Diamond\Box\,\mathit{ready} \to \Box\Diamond\,\mathit{moving}$ exclude this path?
3. Show that the system satisfies $\mathit{sfair} \to \varphi$ for the strong fairness assumption $\mathit{sfair} = \Box\Diamond\,\mathit{ready} \to \Box\Diamond\,\mathit{moving}$.
4. Which accepting cycle does the product with the two-state automaton of this chapter contain?

<details>
<summary>Solution</summary>

1. $s_0 \, s_1 \, s_4 \, s_1 \, s_4 \ldots$ with the trace $\emptyset \, (\{\mathit{call}\} \, \{\mathit{call}, \mathit{busy}\})^\omega$.
2. No. On this path $\mathit{ready}$ holds only at every second position, so $\Diamond\Box\,\mathit{ready}$ is false and the implication is true. The path is weakly fair and still violates $\varphi$.
3. Take a path that satisfies $\mathit{sfair}$ and a position at which $\mathit{call}$ holds. The state there is $s_1$, $s_4$ or $s_2$. From $s_2$ the next state is $s_3$, where the door is open. From $s_1$ or $s_4$ the path either leaves $\{s_1, s_4\}$, which is possible only through $s_2$ and then $s_3$, or stays there forever. In the second case it visits $s_1$ infinitely often, because $s_1$ is the only successor of $s_4$. Then $\Box\Diamond\,\mathit{ready}$ holds and $\Box\Diamond\,\mathit{moving}$ does not, which contradicts $\mathit{sfair}$. So the door opens after every call.
4. The cycle $\langle s_1, q_1 \rangle \to \langle s_4, q_1 \rangle \to \langle s_1, q_1 \rangle$. It is reachable from $\langle s_0, q_0 \rangle$, both labels satisfy $\neg\mathit{open}$, and $q_1$ is accepting. The lasso it yields is the path of part 1.

</details>

## Summary

- LTL adds next and until to propositional logic. Eventually, always, weak until and release are derived.
- A formula is interpreted over an infinite word. A transition system satisfies it when all its traces do, so a system can violate both a formula and its negation.
- Invariant, eventually, response, recurrence, persistence and precedence cover most requirements.
- Duality, idempotence, absorption, distribution and the expansion laws transform formulas. The expansion laws also drive the translation into automata.
- Fairness assumptions are formulas, and a property is checked under fairness as $\mathit{fair} \to \varphi$.
- To check $\varphi$, build an NBA for $\neg\varphi$, form the product with the system and search for an accepting cycle. The cost is linear in the system and exponential in the formula.

## Further reading

- C. Baier and J.-P. Katoen, *Principles of Model Checking*, MIT Press, 2008, Chapter 5, gives the full translation from LTL to generalised Büchi automata and the complexity proofs.
- A. Pnueli, "The temporal logic of programs", 18th Annual Symposium on Foundations of Computer Science (FOCS), 1977, proposed temporal logic for reasoning about reactive programs.
- M. Y. Vardi and P. Wolper, "An automata-theoretic approach to automatic program verification", First Symposium on Logic in Computer Science (LICS), 1986, introduced the approach this chapter follows.
- A. P. Sistla and E. M. Clarke, "The complexity of propositional linear temporal logics", Journal of the ACM 32(3), 1985, establishes the PSPACE-completeness result.
- J. Esparza, J. Křetínský and S. Sickert, "A Unified Translation of Linear Temporal Logic to ω-Automata", Journal of the ACM 67(6), 2020, derives translations into deterministic Rabin, limit-deterministic Büchi and nondeterministic Büchi automata from a single theorem.
- G. De Giacomo and M. Y. Vardi, "Linear Temporal Logic and Linear Dynamic Logic on Finite Traces", Proceedings of the 23rd International Joint Conference on Artificial Intelligence (IJCAI), 2013, pp. 854-859, studies LTL read over finite traces.
