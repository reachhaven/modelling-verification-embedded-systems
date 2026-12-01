---
title: "5 · Regular safety properties"
description: How finite automata describe the bad prefixes of a safety property, and how a product of system and automaton reduces the check to a reachability search.
---

Chapter 4 showed two things: a graph search decides an invariant, and every violation of a safety property shows in a finite bad prefix. This chapter joins them. When a finite automaton recognises the bad prefixes, the automaton can run alongside the system, and the safety property becomes an invariant of the pair. The first half introduces finite words, regular expressions and finite automata. The second half builds the product and reads counterexamples from it.

[Open the slides](../../slides/05-regular-safety-properties/) · [Test yourself](../../tests/05-regular-safety-properties/)

## A running example: the dose lock-out

A patient-controlled infusion pump delivers a dose of pain medication when the patient presses a button. To prevent an overdose, the pump must refuse further doses for a while afterwards. We model time in ticks and observe one fact per tick: $\mathit{AP} = \{\mathit{dose}\}$, where $\mathit{dose}$ holds when the pump delivers a dose during that tick. The requirement is the **lock-out**: after a tick with a dose, the next two ticks are free of doses.

The lock-out is a safety property. A trace violates it through a finite prefix such as $\emptyset \; \{\mathit{dose}\} \; \emptyset \; \{\mathit{dose}\}$. It is not an invariant, because each letter of that prefix is harmless on its own. A checker has to remember something about the past, and the lock-out needs only a bounded amount of memory. Finite automata make that statement precise.

## Words and languages

<section class="slide">

### Alphabets, words, languages

- An **alphabet** $\Sigma$ is a finite, non-empty set of **letters**.
- A **finite word** $w = A_1 A_2 \ldots A_n$ is a sequence of letters. Its length is $\lvert w \rvert = n$, and $\varepsilon$ is the empty word.
- $\Sigma^*$ is the set of all finite words. A **language** is a set $L \subseteq \Sigma^*$.

$$
L_1 L_2 = \{\, uv \mid u \in L_1, \; v \in L_2 \,\}, \qquad L^* = \{\, w_1 w_2 \ldots w_k \mid k \ge 0, \; w_i \in L \,\}
$$

</section>

The alphabet of the pump is $\Sigma = 2^{\mathit{AP}}$ with the two letters $\emptyset$ and $\{\mathit{dose}\}$. For the first half of this chapter we abbreviate them as $n$ (no dose) and $d$ (dose), so the bad prefix above is the word $ndnd$.

Languages are sets of words, so union, intersection and the complement $\Sigma^* \setminus L$ apply to them. Concatenation glues a word of the first language to a word of the second. The star $L^*$ contains every word obtained by concatenating finitely many words of $L$. Concatenating none gives $\varepsilon$.

The bad prefixes of the lock-out form a language over $\Sigma$: all words that contain $dd$ or $dnd$ as a block of consecutive letters. This language is infinite. Regular expressions and automata are two ways of describing such a language by a finite object.

## Regular expressions

<section class="slide">

### Regular expressions

| Expression $E$ | Language $\mathcal{L}(E)$ |
| --- | --- |
| $\emptyset$ | $\emptyset$ |
| $\varepsilon$ | $\{\varepsilon\}$ |
| $A$ for a letter $A \in \Sigma$ | $\{A\}$ |
| $E_1 + E_2$ | $\mathcal{L}(E_1) \cup \mathcal{L}(E_2)$ |
| $E_1 E_2$ | $\mathcal{L}(E_1) \, \mathcal{L}(E_2)$ |
| $E^*$ | $\mathcal{L}(E)^*$ |

The star binds strongest, then concatenation, then $+$. A language is **regular** if some regular expression denotes it.

</section>

Three expressions over the pump alphabet show how the operators combine.

- $(n + d)^*$ denotes $\Sigma^*$, the set of all words.
- $(n + d)^* \, d \, (\varepsilon + n) \, d \, (n + d)^*$ denotes the bad prefixes of the lock-out: anything, then a dose, at most one dose-free tick, another dose, and anything again.
- $(n + dnn)^* \, (\varepsilon + d + dn)$ denotes the words that obey the lock-out. Every dose is followed by two dose-free ticks, except that the word may end before the two ticks are over.

Different expressions can denote the same language. The expression $(n^* d)^* n^*$, for example, also denotes $\Sigma^*$. An expression describes how the words of a language are built. Testing whether a given word belongs to the language is the task of an automaton.

## Finite automata

A finite automaton reads a word letter by letter and keeps a bounded amount of memory, its current state.

<section class="slide">

### Nondeterministic finite automaton

A nondeterministic finite automaton (NFA) is a tuple $\mathcal{A} = (Q, \Sigma, \delta, Q_0, F)$ with

- a finite set of **states** $Q$,
- an **alphabet** $\Sigma$,
- a **transition function** $\delta : Q \times \Sigma \to 2^Q$,
- a set of **initial states** $Q_0 \subseteq Q$,
- a set of **accepting states** $F \subseteq Q$.

We write $q \xrightarrow{A} q'$ for $q' \in \delta(q, A)$.

</section>

<section class="slide">

### Runs and accepted language

- A **run** of $\mathcal{A}$ for the word $w = A_1 \ldots A_n$ is a sequence of states $q_0 \, q_1 \ldots q_n$ with $q_0 \in Q_0$ and $q_{i-1} \xrightarrow{A_i} q_i$ for $1 \le i \le n$.
- A run is **accepting** if $q_n \in F$.
- $\mathcal{A}$ **accepts** $w$ if some run for $w$ is accepting.

$$
\mathcal{L}(\mathcal{A}) = \{\, w \in \Sigma^* \mid \mathcal{A} \text{ accepts } w \,\}
$$

</section>

<section class="slide">

### An NFA for the bad prefixes of the lock-out

```mermaid
flowchart LR
  start(( )) --> q0
  q0(("q0"))
  q1(("q1"))
  q2(("q2"))
  q3((("q3")))
  q0 -- "d, n" --> q0
  q0 -- "d" --> q1
  q1 -- "d" --> q3
  q1 -- "n" --> q2
  q2 -- "d" --> q3
  q3 -- "d, n" --> q3
```

$Q_0 = \{q_0\}$ and $F = \{q_3\}$. The automaton accepts exactly the words that contain $dd$ or $dnd$.

</section>

The automaton may stay in $q_0$ as long as it likes. At some dose it moves to $q_1$, which amounts to the guess that this dose is the first of an offending pair. From $q_1$ it has to see the second dose at once or after exactly one $n$. The word $ndnd$ has three runs.

- $q_0 \, q_0 \, q_0 \, q_0 \, q_0$ never leaves $q_0$ and is not accepting.
- $q_0 \, q_0 \, q_1 \, q_2 \, q_3$ guesses at the first dose and is accepting.
- $q_0 \, q_0 \, q_0 \, q_0 \, q_1$ guesses at the second dose and is not accepting.

One accepting run is enough, so $ndnd \in \mathcal{L}(\mathcal{A})$. For the word $dnn$ the guess at the dose leads through $q_0 \, q_1 \, q_2$ and then stops, because $\delta(q_2, n) = \emptyset$. A sequence that gets stuck is not a run. The only run for $dnn$ stays in $q_0$, and the word is rejected.

Nondeterminism means something different here than in Chapter 2. A transition system satisfies a property when all of its traces are permitted. An NFA accepts a word when some run accepts it. The automaton may guess, and one successful guess suffices.

## Deterministic automata and the subset construction

A program that tests membership cannot guess. It either follows all runs at once or uses an automaton that leaves no choice.

<section class="slide">

### Deterministic automata and the subset construction

- $\mathcal{A}$ is **deterministic** (a DFA) if $\lvert Q_0 \rvert \le 1$ and $\lvert \delta(q, A) \rvert \le 1$ for all $q$ and $A$. It is **total** if both numbers are always exactly 1.
- The **subset construction** turns an NFA $\mathcal{A}$ into a total DFA $\mathcal{A}_{\mathit{det}}$ with the states $2^Q$, the initial state $Q_0$ and the accepting states $\{\, X \mid X \cap F \neq \emptyset \,\}$. On the letter $A$, the state $X$ moves to

$$
\bigcup_{q \in X} \delta(q, A)
$$

- $\mathcal{L}(\mathcal{A}_{\mathit{det}}) = \mathcal{L}(\mathcal{A})$.

</section>

The state of $\mathcal{A}_{\mathit{det}}$ after reading a word $w$ is the set of all states in which $\mathcal{A}$ can be after reading $w$. A word is accepted by $\mathcal{A}$ exactly if that set contains an accepting state, which is why both automata accept the same language. Only the subsets that are reachable from $Q_0$ matter, and they are computed on demand: start with $Q_0$, compute the successor for each letter, and repeat for every subset that is new.

<section class="slide">

### Subset construction for the lock-out

| Subset | on $n$ | on $d$ | accepting |
| --- | --- | --- | --- |
| $\{q_0\}$ | $\{q_0\}$ | $\{q_0, q_1\}$ | no |
| $\{q_0, q_1\}$ | $\{q_0, q_2\}$ | $\{q_0, q_1, q_3\}$ | no |
| $\{q_0, q_2\}$ | $\{q_0\}$ | $\{q_0, q_1, q_3\}$ | no |
| $\{q_0, q_1, q_3\}$ | $\{q_0, q_2, q_3\}$ | $\{q_0, q_1, q_3\}$ | yes |
| $\{q_0, q_2, q_3\}$ | $\{q_0, q_3\}$ | $\{q_0, q_1, q_3\}$ | yes |
| $\{q_0, q_3\}$ | $\{q_0, q_3\}$ | $\{q_0, q_1, q_3\}$ | yes |

Six of the $2^4 = 16$ subsets are reachable.

</section>

Take the second row. From $q_0$ the letter $n$ leads to $q_0$ and from $q_1$ it leads to $q_2$, which gives $\{q_0, q_2\}$. The letter $d$ leads from $q_0$ to $q_0$ and $q_1$ and from $q_1$ to $q_3$, which gives $\{q_0, q_1, q_3\}$.

The three accepting subsets lead only to each other, so every word that reaches one of them is accepted whatever follows. They can be merged into a single accepting state with a self-loop. The result is a DFA with four states, and each state has a plain meaning: no dose in the last two ticks, a dose in the last tick, a dose two ticks ago, lock-out violated.

In the worst case the subset construction produces $2^{\lvert Q \rvert}$ states, and for some languages no smaller DFA exists. An NFA is often the more compact description.

## One class of languages

<section class="slide">

### Regular languages

- Regular expressions, NFA and DFA describe the same class of languages, the **regular languages**.
- **Union**: put two NFA side by side and keep the initial and the accepting states of both.
- **Intersection**: the product $\mathcal{A}_1 \otimes \mathcal{A}_2$ has the states $Q_1 \times Q_2$, moves both automata on every letter and accepts in $F_1 \times F_2$.
- **Complement**: make the automaton deterministic and total, then swap $F$ and $Q \setminus F$.

</section>

The first line combines three translations. The subset construction turns an NFA into a DFA, and a DFA is a special NFA. An automaton for a regular expression is built by induction on the structure of the expression. In the other direction, the states of an automaton are eliminated one at a time while the remaining edges are labelled with expressions. That expressions and automata describe the same languages is Kleene's theorem.

The product for the intersection runs both automata on the same word:

$$
\delta(\langle q_1, q_2 \rangle, A) = \delta_1(q_1, A) \times \delta_2(q_2, A)
$$

A word has an accepting run in the product exactly if it has one in each automaton. The same idea returns below with a transition system in place of the first automaton.

Complementation needs determinism. In a total DFA every word has exactly one run, so swapping the accepting states swaps the verdict on every word. Applied to the four-state DFA of the lock-out, the swap gives an automaton for the words that obey the lock-out, the language of $(n + dnn)^* \, (\varepsilon + d + dn)$. The same swap on the NFA fails. It makes $q_0$ accepting, and since every word has a run that stays in $q_0$, the result accepts all words.

## Regular safety properties

<section class="slide">

### Regular safety property

A safety property $P$ over $\mathit{AP}$ is **regular** if $\mathit{BadPref}(P)$ is a regular language over the alphabet $\Sigma = 2^{\mathit{AP}}$.

- Equivalently, the minimal bad prefixes form a regular language.
- Edges of an automaton over $2^{\mathit{AP}}$ carry propositional formulas. An edge labelled $\Phi$ stands for one edge for each letter $A \subseteq \mathit{AP}$ with $A \models \Phi$.
- Every invariant is regular.

</section>

A letter is now a set of atomic propositions, and the alphabet has $2^{\lvert \mathit{AP} \rvert}$ letters. The mixing tank of Chapter 4 with its three propositions already has eight. Drawing one edge per letter is impractical, so an edge carries a formula that describes a set of letters. Over $\mathit{AP} = \{\mathit{req}, \mathit{stir}, \mathit{feed}\}$ the label $\mathit{req} \wedge \neg\mathit{feed}$ stands for the two letters $\{\mathit{req}\}$ and $\{\mathit{req}, \mathit{stir}\}$, and the label $\mathit{true}$ stands for all eight. In the pump automaton, $d$ becomes $\mathit{dose}$, $n$ becomes $\neg\mathit{dose}$, and "$d, n$" becomes $\mathit{true}$.

The automaton for an invariant with the condition $\Phi$ has two states. It stays in its initial state while it reads letters that satisfy $\Phi$, moves to an accepting state on the first letter that satisfies $\neg\Phi$, and stays there on $\mathit{true}$.

Not every safety property is regular. Take a packet link with $\mathit{AP} = \{\mathit{send}, \mathit{ack}\}$ and the requirement that at no time more acknowledgements have arrived than packets were sent. A monitor has to remember how many packets are still unacknowledged, and that number has no bound. No finite automaton recognises the bad prefixes. A bound restores regularity: "at most three packets are sent between two acknowledgements" needs a counter that stops at four.

## The product of a system and an automaton

Let $P$ be a regular safety property and $\mathcal{A}$ an NFA for its bad prefixes. By Chapter 4, $T \models P$ holds exactly if no finite trace of $T$ is a bad prefix, that is, if $\mathcal{A}$ accepts no finite trace of $T$. To find out, we let the automaton read the trace while the system produces it.

<section class="slide">

### The product of a system and an automaton

For $T = (S, \mathit{Act}, \to, I, \mathit{AP}, L)$ and an NFA $\mathcal{A} = (Q, 2^{\mathit{AP}}, \delta, Q_0, F)$ with $Q_0 \cap F = \emptyset$, the product $T \otimes \mathcal{A}$ is a transition system with

- the states $S \times Q$,
- the initial states $\langle s_0, q \rangle$ with $s_0 \in I$ and $q \in \delta(q_0, L(s_0))$ for some $q_0 \in Q_0$,
- the atomic propositions $Q$ and the labels $L'(\langle s, q \rangle) = \{q\}$,
- the steps

$$
\frac{s \xrightarrow{a} s' \qquad q \xrightarrow{L(s')} q'}{\langle s, q \rangle \xrightarrow{a} \langle s', q' \rangle}
$$

</section>

The system decides where to go, and the automaton follows by reading the label of the state that the system enters. The automaton component of a product state is therefore a state of $\mathcal{A}$ after reading the labels of all system states visited so far, the current one included. This is why an initial product state already contains one step of the automaton. The condition $Q_0 \cap F = \emptyset$ says that $\mathcal{A}$ does not accept the empty word. It costs nothing, because the empty word is a bad prefix only of the property that no word satisfies.

A first design of the pump controller has three states. In $\mathit{ready}$ it waits for the button, in $\mathit{dosing}$ it delivers, and in $\mathit{locked}$ it is meant to refuse the button.

```mermaid
flowchart LR
  start(( )) --> ready
  ready(("ready"))
  dosing(("dosing<br/>dose"))
  locked(("locked"))
  ready -- tick --> ready
  ready -- press --> dosing
  dosing -- tick --> locked
  locked -- tick --> ready
  locked -- press --> dosing
```

Only $\mathit{dosing}$ carries the label $\{\mathit{dose}\}$. The other two states have the empty label. The initial product state is $\langle \mathit{ready}, q_0 \rangle$, because the automaton reads $L(\mathit{ready}) = \emptyset$ and $\delta(q_0, \emptyset) = \{q_0\}$. The step $\mathit{ready} \xrightarrow{\mathit{press}} \mathit{dosing}$ makes the automaton read $\{\mathit{dose}\}$. From $q_0$ it can stay or move to $q_1$, so the product state has the two successors $\langle \mathit{dosing}, q_0 \rangle$ and $\langle \mathit{dosing}, q_1 \rangle$.

<section class="slide">

### The product for the first pump design

```mermaid
flowchart LR
  start(( )) --> rq0
  rq0(("ready<br/>q0"))
  dq0(("dosing<br/>q0"))
  dq1(("dosing<br/>q1"))
  lq0(("locked<br/>q0"))
  lq2(("locked<br/>q2"))
  dq3((("dosing<br/>q3")))
  rq0 --> rq0
  rq0 --> dq0
  rq0 --> dq1
  dq0 --> lq0
  dq1 --> lq2
  lq0 --> rq0
  lq0 --> dq0
  lq0 --> dq1
  lq2 --> dq3
```

The part of $T \otimes \mathcal{A}$ that a breadth-first search explores until it meets an accepting automaton state.

</section>

The state $\langle \mathit{locked}, q_2 \rangle$ has no successor through $\mathit{locked} \xrightarrow{\mathit{tick}} \mathit{ready}$, because $\delta(q_2, \emptyset) = \emptyset$. The run that guessed an offending pair is refuted by a second dose-free tick and ends. Through $\mathit{locked} \xrightarrow{\mathit{press}} \mathit{dosing}$ the guess comes true, and the product reaches $\langle \mathit{dosing}, q_3 \rangle$.

## Safety checking as invariant checking

<section class="slide">

### Checking a regular safety property

Let $T$ have no terminal states, and let $\mathcal{A}$ be an NFA with $Q_0 \cap F = \emptyset$ that accepts the bad prefixes of the regular safety property $P$. These statements are equivalent:

- $T \models P$
- $\mathit{Traces}_{\mathit{fin}}(T) \cap \mathcal{L}(\mathcal{A}) = \emptyset$
- no state $\langle s, q \rangle$ with $q \in F$ is reachable in $T \otimes \mathcal{A}$

The third statement is an invariant of the product with the condition $\bigwedge_{q \in F} \neg q$. One reachability search decides it in time $O(\lvert T \rvert \cdot \lvert \mathcal{A} \rvert)$.

</section>

The first two statements are equivalent by Chapter 4. For the third, compare the paths of the product with the runs of the automaton. If $s_0 \ldots s_n$ is a path fragment of $T$ that starts in $I$ and $q_0 \, q_1 \ldots q_{n+1}$ is a run of $\mathcal{A}$ for its trace $L(s_0) \ldots L(s_n)$, then $\langle s_0, q_1 \rangle \ldots \langle s_n, q_{n+1} \rangle$ is a path fragment of the product that starts in an initial state. Every such path fragment of the product arises in this way. The product therefore reaches an accepting automaton state exactly if $\mathcal{A}$ accepts some finite trace of $T$.

The safety property has become an invariant, and the algorithm of Chapter 4 applies unchanged. That the product may contain terminal states, such as $\langle \mathit{locked}, q_2 \rangle$ in the repaired design below, does not disturb a reachability search. It is also enough for $\mathcal{A}$ to accept every minimal bad prefix and nothing but bad prefixes.

<section class="slide">

### Reading the counterexample

A path fragment $\langle s_0, q_1 \rangle \, \langle s_1, q_2 \rangle \ldots \langle s_n, q_{n+1} \rangle$ of the product with $q_{n+1} \in F$ yields

- the path fragment $s_0 \, s_1 \ldots s_n$ of $T$, obtained by dropping the automaton states,
- its trace $L(s_0) \, L(s_1) \ldots L(s_n)$, which is a bad prefix of $P$,
- the accepting run $q_0 \, q_1 \ldots q_{n+1}$ of $\mathcal{A}$, which explains why the trace is bad.

</section>

For the first pump design the search returns

$$
\langle \mathit{ready}, q_0 \rangle \; \langle \mathit{dosing}, q_1 \rangle \; \langle \mathit{locked}, q_2 \rangle \; \langle \mathit{dosing}, q_3 \rangle
$$

Dropping the automaton states leaves the path fragment $\mathit{ready} \; \mathit{dosing} \; \mathit{locked} \; \mathit{dosing}$ with the trace $\emptyset \; \{\mathit{dose}\} \; \emptyset \; \{\mathit{dose}\}$. The design honours the button after a single dose-free tick. The automaton states along the path, preceded by the initial state $q_0$, form the accepting run for $ndnd$ that we traced earlier.

The repair removes the transition $\mathit{locked} \xrightarrow{\mathit{press}} \mathit{dosing}$. The product then has five reachable states, $\langle \mathit{ready}, q_0 \rangle$, $\langle \mathit{dosing}, q_0 \rangle$, $\langle \mathit{dosing}, q_1 \rangle$, $\langle \mathit{locked}, q_0 \rangle$ and $\langle \mathit{locked}, q_2 \rangle$. None of them contains $q_3$, and the repaired design satisfies the lock-out.

The cost follows from the size of the product. It has at most $\lvert S \rvert \cdot \lvert Q \rvert$ states, and each of its steps pairs a transition of $T$ with a transition of $\mathcal{A}$. With $\lvert T \rvert$ and $\lvert \mathcal{A} \rvert$ as the numbers of states and transitions, the search needs time and memory in $O(\lvert T \rvert \cdot \lvert \mathcal{A} \rvert)$. The automaton of a requirement is usually tiny compared with the system, so the check costs a small multiple of computing the reachable states.

The method ends where bad prefixes end. A liveness property has none, and checking it requires automata that read infinite words.

## Exercises

### Exercise 5.1

A door-entry log is a word over $\Sigma = \{p, x, o\}$, where $p$ records an accepted badge, $x$ a rejected badge and $o$ an opening of the door. Let $L$ be the language of all logs in which every $o$ directly follows a $p$.

1. Give a regular expression for $L$.
2. Give a DFA for $L$, and trace it on the words $ppoxp$ and $pxo$.
3. Give a regular expression for $\Sigma^* \setminus L$.

<details>
<summary>Solution</summary>

1. $(x + p + po)^*$. A log in $L$ splits into the blocks $x$, $p$ and $po$, and every word built from these blocks has a $p$ before each $o$.
2. Two states are enough: $u_0$, initial, for "the previous letter was not $p$", and $u_1$ for "the previous letter was $p$". The transitions are $u_0 \xrightarrow{x} u_0$, $u_0 \xrightarrow{p} u_1$, $u_1 \xrightarrow{p} u_1$, $u_1 \xrightarrow{x} u_0$ and $u_1 \xrightarrow{o} u_0$. Both states are accepting, and $\delta(u_0, o) = \emptyset$. The run for $ppoxp$ is $u_0 \, u_1 \, u_1 \, u_0 \, u_0 \, u_1$, which is accepting. For $pxo$ the automaton reaches $u_0$ after $px$ and has no transition for $o$. There is no run, and the word is rejected.
3. A log is outside $L$ exactly if some $o$ stands at the very beginning or directly after an $x$ or an $o$: $\big( \varepsilon + (p + x + o)^* (x + o) \big) \, o \, (p + x + o)^*$.

</details>

### Exercise 5.2

An NFA over $\Sigma = \{a, r\}$ has the states $p_0$, $p_1$ and $p_2$, the initial state $p_0$, the accepting state $p_2$ and the transitions $\delta(p_0, a) = \{p_1\}$, $\delta(p_1, a) = \{p_1, p_2\}$ and $\delta(p_1, r) = \{p_1\}$. All other values of $\delta$ are empty.

1. Which language does the automaton accept?
2. Apply the subset construction.
3. Give a DFA for the complement of the language. Explain what goes wrong if the subset $\emptyset$ is left out.

<details>
<summary>Solution</summary>

1. The words that begin with $a$, end with $a$ and have at least two letters: $a \, (a + r)^* \, a$.
2. Four subsets are reachable.

   | Subset | on $a$ | on $r$ | accepting |
   | --- | --- | --- | --- |
   | $\{p_0\}$ | $\{p_1\}$ | $\emptyset$ | no |
   | $\{p_1\}$ | $\{p_1, p_2\}$ | $\{p_1\}$ | no |
   | $\{p_1, p_2\}$ | $\{p_1, p_2\}$ | $\{p_1\}$ | yes |
   | $\emptyset$ | $\emptyset$ | $\emptyset$ | no |

3. The DFA of part 2 is total. The swap makes $\{p_0\}$, $\{p_1\}$ and $\emptyset$ accepting and $\{p_1, p_2\}$ non-accepting. The subset $\emptyset$ is the trap state that collects every word beginning with $r$. Without it a word such as $r$ has no run. It is then rejected before and after the swap, although it belongs to the complement.

</details>

### Exercise 5.3

Requirement 2 of the mixing tank in Chapter 4 says that the feed valve opens at most once per request and never without one. The automaton $\mathcal{C}$ over $\mathit{AP} = \{\mathit{req}, \mathit{stir}, \mathit{feed}\}$ accepts its bad prefixes.

```mermaid
flowchart LR
  start(( )) --> c0
  c0(("c0"))
  c1(("c1"))
  c2(("c2"))
  c3((("c3")))
  c0 -- "not req and not feed" --> c0
  c0 -- "req and not feed" --> c1
  c0 -- "feed" --> c3
  c1 -- "not feed" --> c1
  c1 -- "feed" --> c2
  c2 -- "feed" --> c2
  c2 -- "req and not feed" --> c1
  c2 -- "not req and not feed" --> c0
  c3 -- "true" --> c3
```

The tank has the states $s_0$, $s_1$, $s_2$ and $s_3$ with the labels $\emptyset$, $\{\mathit{req}, \mathit{stir}\}$, $\{\mathit{stir}, \mathit{feed}\}$ and $\{\mathit{stir}\}$, the initial state $s_0$ and the steps $s_0 \to s_1$, $s_1 \to s_2$, $s_2 \to s_3$, $s_3 \to s_0$ and $s_3 \to s_1$.

1. Describe what each state of $\mathcal{C}$ remembers. Is $\mathcal{C}$ deterministic?
2. Compute the reachable states of the product of the tank with $\mathcal{C}$. Does the tank satisfy the requirement?
3. A revised controller may top up the batch after mixing: it has the additional step $s_3 \to s_2$. Find a counterexample and read it back.

<details>
<summary>Solution</summary>

1. In $c_0$ the valve is closed and no request is waiting. In $c_1$ the valve is closed and a request is waiting. In $c_2$ the valve is open for a request. In $c_3$ the valve has opened without a request. The automaton is deterministic and total: in every state the formulas on the outgoing edges exclude each other and together cover all letters.
2. The initial product state is $\langle s_0, c_0 \rangle$, because $L(s_0) = \emptyset$ satisfies $\neg\mathit{req} \wedge \neg\mathit{feed}$. Reading $\{\mathit{req}, \mathit{stir}\}$ gives $\langle s_1, c_1 \rangle$, reading $\{\mathit{stir}, \mathit{feed}\}$ gives $\langle s_2, c_2 \rangle$, and reading $\{\mathit{stir}\}$ gives $\langle s_3, c_0 \rangle$. From there the two steps of the tank lead to $\langle s_0, c_0 \rangle$ and $\langle s_1, c_1 \rangle$, which are not new. Four states are reachable, none contains $c_3$, and the tank satisfies the requirement.
3. From $\langle s_3, c_0 \rangle$ the new step enters $s_2$. The automaton reads $\{\mathit{stir}, \mathit{feed}\}$ in $c_0$ and moves to $c_3$. The search returns $\langle s_0, c_0 \rangle \; \langle s_1, c_1 \rangle \; \langle s_2, c_2 \rangle \; \langle s_3, c_0 \rangle \; \langle s_2, c_3 \rangle$. Dropping the automaton states gives the path fragment $s_0 \, s_1 \, s_2 \, s_3 \, s_2$ with the trace $\emptyset \; \{\mathit{req}, \mathit{stir}\} \; \{\mathit{stir}, \mathit{feed}\} \; \{\mathit{stir}\} \; \{\mathit{stir}, \mathit{feed}\}$, a bad prefix. The accepting run is $c_0 \, c_0 \, c_1 \, c_2 \, c_0 \, c_3$. The state $s_2$ occurs twice on the path, once with $c_2$ and once with $c_3$. The system state is the same, and the automaton state records that the second feed has no request.

</details>

## Summary

- Regular expressions, NFA and DFA describe the same class of languages of finite words, the regular languages.
- An NFA accepts a word when some run ends in an accepting state. The subset construction follows all runs at once, at an exponential cost in the worst case.
- Regular languages are closed under union, intersection and complement. Complementation requires a total DFA.
- A safety property is regular when an automaton over $2^{\mathit{AP}}$, with formulas on its edges, recognises the bad prefixes.
- In $T \otimes \mathcal{A}$ the automaton reads the labels of the states that $T$ visits. $T$ satisfies the property exactly if the product never reaches an accepting automaton state.
- The check is one reachability search of cost $O(\lvert T \rvert \cdot \lvert \mathcal{A} \rvert)$, and a path to an accepting state projects to a counterexample in $T$.

## Further reading

- C. Baier and J.-P. Katoen, *Principles of Model Checking*, MIT Press, 2008, Sections 4.1 and 4.2, treats automata on finite words and the verification of regular safety properties.
- J. E. Hopcroft, R. Motwani and J. D. Ullman, *Introduction to Automata Theory, Languages, and Computation*, third edition, Addison-Wesley, 2006, Chapters 2 to 4, develops finite automata, regular expressions and their closure properties.
- M. O. Rabin and D. Scott, "Finite automata and their decision problems", *IBM Journal of Research and Development* 3(2), 1959, introduced nondeterministic automata and the subset construction.
