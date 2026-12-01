---
title: "7 · Model checking with automata"
description: How a model checker decides an ω-regular property by searching the product of system and Büchi automaton for an accepting cycle, and how that cycle becomes a counterexample.
---

Chapter 6 supplied automata that accept infinite words. This chapter uses them to decide whether a finite transition system satisfies an ω-regular property. The recipe has three steps: describe the unwanted behaviours by a Büchi automaton, let the automaton run alongside the system, and search the combined graph for a cycle through an accepting state. The search either proves the property or returns a behaviour of the system that violates it.

[Open the slides](../../slides/07-automata-based-model-checking/) · [Test yourself](../../tests/07-automata-based-model-checking/)

## Verification as a search for a bad behaviour

A transition system $T$ satisfies a linear-time property $P$ if $\mathit{Traces}(T) \subseteq P$. An inclusion between two sets of infinite words is hard to test directly. Its failure is easier to grasp: $T$ violates $P$ if some trace of $T$ lies outside $P$. We therefore describe the complement $\overline{P} = (2^{\mathit{AP}})^\omega \setminus P$, the **bad behaviours**, by an NBA $\mathcal{A}$ and ask whether the system and the automaton have a word in common.

<section class="slide">

### The automata-theoretic method

Given a finite transition system $T$ without terminal states and an ω-regular property $P$:

1. Take an NBA $\mathcal{A}$ for the bad behaviours, $\mathcal{L}_\omega(\mathcal{A}) = \overline{P}$.
2. Build the product $T \otimes \mathcal{A}$.
3. Search the product for a reachable cycle through an accepting state.

$$
T \models P \iff \mathit{Traces}(T) \cap \mathcal{L}_\omega(\mathcal{A}) = \emptyset
$$

</section>

Step 1 asks for an automaton for $\overline{P}$, and Chapter 6 warned that complementing an NBA is expensive. In practice nobody complements an automaton here. Often the bad behaviours are the natural thing to write down, as in "a request is never answered". Chapter 8 writes properties as formulas of a temporal logic. There the negation is applied to the formula, and a tool translates the negated formula into an automaton.

## Recap: the safety case

Chapter 5 solved the same task for regular safety properties. A safety property is violated by a finite bad prefix. So an NFA for the bad prefixes takes the place of $\mathcal{A}$, and the finite traces $\mathit{Traces}_{\mathit{fin}}(T)$ of Chapter 4 take the place of the traces.

<section class="slide">

### Recap: regular safety properties

For a regular safety property $P_{\mathit{safe}}$ and an NFA $\mathcal{A}$ for its bad prefixes:

$$
T \models P_{\mathit{safe}} \iff \mathit{Traces}_{\mathit{fin}}(T) \cap \mathcal{L}(\mathcal{A}) = \emptyset
$$

- This holds exactly when no state $\langle s, q \rangle$ with $q \in F$ is reachable in $T \otimes \mathcal{A}$.
- "Never $F$" is an invariant of the product. One reachability search decides it.
- A path to a state with $q \in F$ is a finite counterexample.

</section>

For an ω-regular property, reaching an accepting state once proves nothing. The heartbeat automaton of Chapter 6 visits its accepting state after every single heartbeat, and it accepts only if that happens infinitely often. Only a behaviour on which the automaton returns to accepting states forever is bad. The product stays the same. The question put to it changes from "can $F$ be reached" to "can $F$ be visited infinitely often".

## A new example: the tap changer

A distribution transformer keeps its output voltage inside a band by switching between the taps of a winding. A motor drive moves the tap selector one step at a time. The controller raises the tap when the voltage is below the band and lowers it when the voltage is above. At power-up the drive runs once as a self-test. The model assumes a constant load and abstracts the voltage to three ranges, so it does not know how far one step shifts the voltage. A step may land in the band or jump over it.

<section class="slide">

### The tap changer

```mermaid
flowchart LR
  start(( )) --> s0
  s0(("s0<br/>self-test"))
  s1(("s1<br/>low"))
  s2(("s2<br/>raising"))
  s3(("s3<br/>high"))
  s4(("s4<br/>lowering"))
  s5(("s5<br/>in band"))
  s0 -- ready --> s1
  s1 -- raise --> s2
  s2 -- settle --> s5
  s2 -- overshoot --> s3
  s3 -- lower --> s4
  s4 -- settle --> s5
  s4 -- undershoot --> s1
  s5 -- hold --> s5
```

$\mathit{AP} = \{\mathit{move}\}$. The drive runs in $s_0$, $s_2$ and $s_4$, which carry the label $\{\mathit{move}\}$. The other labels are empty.

</section>

The requirement is that the drive eventually comes to rest: from some moment on it never moves.

$$
P = \{\, A_0 A_1 A_2 \ldots \mid \text{there is an } i \text{ with } \mathit{move} \notin A_j \text{ for all } j \ge i \,\}
$$

A property of this form, "eventually forever $\Phi$" for a propositional formula $\Phi$, is a **persistence property**. Here $\Phi$ is $\neg\mathit{move}$. No finite prefix refutes $P$, because the drive may come to rest after any prefix, so Chapter 5 does not help. In a bad behaviour the drive moves infinitely often.

<section class="slide">

### An NBA for the bad behaviours

```mermaid
flowchart LR
  start(( )) --> q0
  q0(("q0"))
  q1((("q1")))
  q0 -- "not move" --> q0
  q0 -- "move" --> q1
  q1 -- "move" --> q1
  q1 -- "not move" --> q0
```

$\mathcal{L}_\omega(\mathcal{A}) = \overline{P}$: the words with $\mathit{move}$ in infinitely many letters. This is the heartbeat automaton of Chapter 6 with $\mathit{move}$ in place of $\mathit{beat}$. It is deterministic.

</section>

## The product of a transition system and an NBA

<section class="slide">

### The product

For $T = (S, \mathit{Act}, \to, I, \mathit{AP}, L)$ and an NBA $\mathcal{A} = (Q, 2^{\mathit{AP}}, \delta, Q_0, F)$, the product $T \otimes \mathcal{A}$ is the transition system with the states $S \times Q$, the actions $\mathit{Act}$, the atomic propositions $Q$, the labels $L'(\langle s, q \rangle) = \{q\}$, the transitions

$$
\frac{s \xrightarrow{a} s' \qquad q' \in \delta(q, L(s'))}{\langle s, q \rangle \xrightarrow{a} \langle s', q' \rangle}
$$

and the initial states

$$
I' = \{\, \langle s_0, q \rangle \mid s_0 \in I,\ q \in \delta(q_0, L(s_0)) \text{ for some } q_0 \in Q_0 \,\}
$$

</section>

This is the product of Chapter 5. Nothing in it depends on how the automaton accepts. Two details deserve care.

The automaton reads state labels, and the trace of a path $s_0 \, s_1 \, s_2 \ldots$ begins with $L(s_0)$. So the automaton has to read $L(s_0)$ before the system takes its first step. The initial states of the product do this: they pair $s_0$ with the states that the automaton reaches from $Q_0$ by reading $L(s_0)$. In every reachable state $\langle s, q \rangle$, the component $q$ is a state of the automaton after it has read the labels of a path up to and including $s$. Starting the product in $\langle s_0, q_0 \rangle$ is a common mistake. It shifts the automaton by one letter.

The automaton may have no transition for a label. Then the product has no such step, and this attempt of the automaton ends. To keep the product free of terminal states, we may add a non-accepting trap state to $\mathcal{A}$ that receives all missing transitions and loops on every letter. The trap never lies on an accepting run, so drawings leave it out. The automaton of the tap changer has a transition for every letter in every state and needs no trap. Exercise 7.1 shows a product in which attempts end.

<section class="slide">

### The product for the tap changer

```mermaid
flowchart LR
  start(( )) --> a
  a((("s0, q1")))
  b(("s1, q0"))
  c((("s2, q1")))
  d(("s3, q0"))
  e((("s4, q1")))
  f(("s5, q0"))
  a --> b
  b --> c
  c --> d
  c --> f
  d --> e
  e --> b
  e --> f
  f --> f
```

The reachable part of $T \otimes \mathcal{A}$. The states with $q_1$ are accepting.

</section>

The initial state is $\langle s_0, q_1 \rangle$ and not $\langle s_0, q_0 \rangle$: the drive runs in $s_0$, so $L(s_0) = \{\mathit{move}\}$ and $\delta(q_0, \{\mathit{move}\}) = \{q_1\}$. The product starts in an accepting state. The action $\mathit{ready}$ leads to $s_1$ with the empty label, and $\delta(q_1, \emptyset) = \{q_0\}$ gives the successor $\langle s_1, q_0 \rangle$. This automaton only remembers whether the last letter contained $\mathit{move}$. Every system state therefore appears with exactly one automaton state, and the product is a copy of the system in which the three states with a running drive are accepting. A nondeterministic automaton gives a richer product: in Exercise 7.1 a system state appears with two automaton states.

## Persistence: the property the product must satisfy

Whatever the property of the system is, the question put to the product is a persistence property. Recall the form "eventually forever $\Phi$": it contains the words $A_0 A_1 A_2 \ldots$ for which some $i$ exists with $A_j \models \Phi$ for all $j \ge i$. On the product we take $\Phi = \neg F$, the formula that holds in the states $\langle s, q \rangle$ with $q \notin F$.

<section class="slide">

### The main theorem

Let $T$ be finite and without terminal states, and let $\mathcal{A}$ be an NBA with $\mathcal{L}_\omega(\mathcal{A}) = \overline{P}$. The following statements are equivalent:

1. $T \not\models P$.
2. $\mathit{Traces}(T) \cap \mathcal{L}_\omega(\mathcal{A}) \neq \emptyset$.
3. $T \otimes \mathcal{A} \not\models$ "eventually forever $\neg F$".
4. $T \otimes \mathcal{A}$ has a reachable state $\langle s, q \rangle$ with $q \in F$ that lies on a cycle.

</section>

Statements 1 and 2 say the same by the definition of $\overline{P}$. For 2 and 4, take a path $s_0 \, s_1 \, s_2 \ldots$ of $T$ and an accepting run $q_0 \, q_1 \, q_2 \ldots$ of $\mathcal{A}$ on its trace. Then $\langle s_0, q_1 \rangle \langle s_1, q_2 \rangle \langle s_2, q_3 \rangle \ldots$ is a path of the product, shifted by one automaton state because the initial label has already been read. It visits states with $q \in F$ infinitely often. The product is finite, so one such state occurs infinitely often, and the part of the path between two occurrences is a cycle. Conversely, a path to $\langle s, q \rangle$ followed by endless rounds on the cycle is a path of the product. Its system components form a path of $T$, and its automaton components, preceded by a suitable initial state of $\mathcal{A}$, form an accepting run on the trace of that path. Statement 3 says that some path of the product visits states with $q \in F$ infinitely often. By the same finiteness argument this is statement 4.

Persistence plays one fixed role here. "Eventually forever $\neg F$" is a property of the product, and it says that the automaton fails to accept. For the tap changer it happens to restate $P$, because the automaton only records whether the drive moves. For the property "infinitely often $\mathit{beat}$" of Exercise 7.1 it looks nothing like $P$. Whatever ω-regular property we start from, the check on the product is this one.

## Finding the cycle

Two standard algorithms find a reachable accepting cycle. Both are depth-first searches and run in time linear in the size of the product.

<section class="slide">

### Strongly connected components

- A **strongly connected component** (SCC) is a maximal set of states that are all reachable from each other.
- An SCC is **nontrivial** if it has several states or one state with a self-loop.
- A state lies on a cycle exactly when its SCC is nontrivial.

So $T \not\models P$ if and only if some reachable nontrivial SCC of $T \otimes \mathcal{A}$ contains a state $\langle s, q \rangle$ with $q \in F$. Tarjan's algorithm computes all SCCs in one depth-first search.

</section>

The product of the tap changer has three SCCs. The initial state $\langle s_0, q_1 \rangle$ forms a trivial one: every path passes this accepting state once and never returns. The state $\langle s_5, q_0 \rangle$ with its self-loop forms a nontrivial SCC without an accepting state. The remaining four states form a nontrivial SCC that contains the accepting states $\langle s_2, q_1 \rangle$ and $\langle s_4, q_1 \rangle$. So the tap changer violates $P$.

The second algorithm needs less memory and stops as soon as it finds a cycle.

<section class="slide">

### Nested depth-first search

```text
procedure outer(s):
    mark s as visited
    for each successor t of s:
        if t is not visited: outer(t)
    if s is accepting:        // post-order: the search leaves s
        seed := s
        inner(s)

procedure inner(s):
    mark s as flagged
    for each successor t of s:
        if t = seed: report "accepting cycle" and stop
        if t is not flagged: inner(t)

for each initial state s that is not visited: outer(s)
```

</section>

The outer search explores the reachable states. When it has finished an accepting state, which means that all successors are explored and the search is about to backtrack, it starts the inner search. The inner search looks for a path back to that state, the seed. Flags are never cleared between inner searches. Each search therefore expands every state at most once, and the total time is linear in the size of the product.

Keeping the flags is sound only because of the moment at which inner searches start: in post-order, when the outer search leaves a state, and not when it first reaches it.

<section class="slide">

### Why the inner search starts in post-order

```mermaid
flowchart LR
  start(( )) --> u
  u((("u")))
  x(("x"))
  v((("v")))
  u --> x
  x --> v
  v --> x
```

- Started at the first visit: the inner search from $u$ flags $x$ and $v$ and finds no way back to $u$. Later, the inner search from $v$ stops at the flagged $x$ and misses the cycle.
- Started in post-order: $v$ finishes before $u$, and its inner search finds $v \to x \to v$.

</section>

The general argument runs as follows. Suppose the inner search from an accepting state $s$ on a cycle is blocked by a flag on a state $t$ of that cycle, and an earlier inner search from $s'$ has set this flag. Then the outer search finished $s'$ before $s$, and $s$ is reachable from $s'$ through $t$. Now a depth-first search can finish a state while something reachable from it is still unfinished only if the path there passes through another state on the search stack, and every state on the stack leads to the finishing state. Since $s$ is still unfinished when $s'$ finishes, $s'$ lies on a cycle itself, and its inner search ran earlier. It follows that the first accepting state on a cycle that the outer search finishes is never blocked. Its inner search finds the way back and reports the cycle.

## Counterexamples are lassos

<section class="slide">

### Reading the counterexample

When the inner search reports a cycle:

- the stack of the outer search holds a path from an initial state to the seed, the **stem**;
- the stack of the inner search, closed by the step back to the seed, holds the **cycle**.

Dropping the automaton components leaves a path of $T$ whose trace is a bad behaviour. With the seed $\langle s_k, q \rangle$ it has the form

$$
s_0 \ldots s_{k-1} \, (s_k \, s_{k+1} \ldots s_m)^\omega
$$

</section>

Such a path is called a **lasso**. It is a finite object that stands for an infinite behaviour, which is what makes a counterexample to a liveness property printable at all.

For the tap changer, the product contains the lasso $\langle s_0, q_1 \rangle \, (\langle s_1, q_0 \rangle \langle s_2, q_1 \rangle \langle s_3, q_0 \rangle \langle s_4, q_1 \rangle)^\omega$. Its system components form the path $s_0 \, (s_1 \, s_2 \, s_3 \, s_4)^\omega$ with the actions $\mathit{ready} \, (\mathit{raise} \; \mathit{overshoot} \; \mathit{lower} \; \mathit{undershoot})^\omega$ and the trace $\{\mathit{move}\} \, (\emptyset \, \{\mathit{move}\} \, \emptyset \, \{\mathit{move}\})^\omega$. Read back to the device: every step up jumps over the band, and every step down jumps back below it. The drive hunts forever although the load never changes. The automaton components add the explanation. Each round of the cycle passes $q_1$ twice, once for each movement.

The verdict concerns the model, as in Chapter 1. This model lets every step jump over the band, which is what happens when the band is narrower than one tap step. With a wider band the transitions $\mathit{overshoot}$ and $\mathit{undershoot}$ disappear, and Exercise 7.2 shows that the requirement then holds. The constant load is part of the verdict as well. If load changes keep pushing the voltage out of the band, a controller that does its job moves the drive again and again, and $P$ is the wrong requirement.

## Cost and on-the-fly construction

<section class="slide">

### Cost

- The product has at most $|S| \cdot |Q|$ states.
- SCC analysis and nested depth-first search are linear in the size of the product. The check takes time $O(|T| \cdot |\mathcal{A}|)$, where the sizes count states and transitions.
- **On the fly**: generate the successors of $\langle s, q \rangle$ only when the search reaches it, and stop at the first accepting cycle.

</section>

The automaton is usually small. The system is the large factor, since $|S|$ suffers from the state-space explosion of Chapter 2. The transition system is itself generated from program graphs and compositions, so a model checker need not build $T$ first and the product afterwards. It generates product states during the depth-first search. If the property is violated, the search can stop after a small part of the product. Only a property that holds forces the search through all reachable states. Nested depth-first search suits this style well: besides the two stacks it stores two marks per reached state, whereas Tarjan's algorithm stores two numbers per state.

## Safety and ω-regular checking side by side

<section class="slide">

### Two cases, one method

| | Regular safety | ω-regular |
| --- | --- | --- |
| Automaton | NFA for the bad prefixes | NBA for the bad behaviours |
| Compared with | $\mathit{Traces}_{\mathit{fin}}(T)$ | $\mathit{Traces}(T)$ |
| Product must satisfy | Invariant "never $F$" | Persistence "eventually forever $\neg F$" |
| Search | Reachability | Reachable accepting cycle |
| Counterexample | Finite path | Lasso |
| Time | $O(\vert T \vert \cdot \vert \mathcal{A} \vert)$ | $O(\vert T \vert \cdot \vert \mathcal{A} \vert)$ |

</section>

Every regular safety property is ω-regular, so the right column alone would suffice. The left column remains worth having, because a reachability search is simpler than a cycle search and its counterexamples are finite.

## Exercises

### Exercise 7.1

The main loop of a controller is modelled with the states `work`, `log` and `beat`, the initial state `work` and the transitions $\mathit{work} \to \mathit{log}$, $\mathit{work} \to \mathit{beat}$, $\mathit{log} \to \mathit{beat}$ and $\mathit{beat} \to \mathit{work}$. With $\mathit{AP} = \{\mathit{beat}\}$, the state `beat` has the label $\{\mathit{beat}\}$ and the other two have the label $\emptyset$. The requirement $P$ is that the heartbeat occurs infinitely often.

1. Give an NBA for the bad behaviours.
2. Construct the reachable part of the product and decide whether $T \models P$.
3. A patch adds the transition $\mathit{log} \to \mathit{work}$. Repeat the check and give a counterexample.

<details>
<summary>Solution</summary>

1. A bad behaviour contains $\mathit{beat}$ only finitely often, so from some moment on it contains none. This is the sump pump automaton of Chapter 6 with $\mathit{beat}$ in place of $\mathit{pump}$: $q_0 \xrightarrow{\mathit{true}} q_0$, $q_0 \xrightarrow{\neg \mathit{beat}} q_1$ and $q_1 \xrightarrow{\neg \mathit{beat}} q_1$ with $Q_0 = \{q_0\}$ and $F = \{q_1\}$.
2. Since $L(\mathit{work}) = \emptyset$ and $\delta(q_0, \emptyset) = \{q_0, q_1\}$, the product has the two initial states $\langle \mathit{work}, q_0 \rangle$ and $\langle \mathit{work}, q_1 \rangle$. The successors of $\langle \mathit{work}, q_0 \rangle$ are $\langle \mathit{log}, q_0 \rangle$, $\langle \mathit{log}, q_1 \rangle$ and $\langle \mathit{beat}, q_0 \rangle$. The only successor of $\langle \mathit{work}, q_1 \rangle$ is $\langle \mathit{log}, q_1 \rangle$, and that state has none, because $\delta(q_1, \{\mathit{beat}\}) = \emptyset$. Further, $\langle \mathit{log}, q_0 \rangle$ leads to $\langle \mathit{beat}, q_0 \rangle$, which leads back to both initial states. The accepting states are $\langle \mathit{work}, q_1 \rangle$ and $\langle \mathit{log}, q_1 \rangle$. From them the product only reaches the dead end $\langle \mathit{log}, q_1 \rangle$, so neither lies on a cycle, and $T \models P$.
3. The new transition adds the steps from $\langle \mathit{log}, q_0 \rangle$ to both `work` states and from $\langle \mathit{log}, q_1 \rangle$ to $\langle \mathit{work}, q_1 \rangle$. Now $\langle \mathit{work}, q_1 \rangle \to \langle \mathit{log}, q_1 \rangle \to \langle \mathit{work}, q_1 \rangle$ is a cycle through an accepting state that is initial. The lasso has an empty stem. Its path in the system is $(\mathit{work} \; \mathit{log})^\omega$ with the trace $\emptyset^\omega$: the loop logs forever and never sends a heartbeat.

</details>

### Exercise 7.2

Run the nested depth-first search on the product for the tap changer. Both searches take the successor with the smaller system state first.

1. Which state does the outer search finish first? Does an inner search start there?
2. From which state does the first inner search start, and what does it find?
3. Read the counterexample off the two stacks. Does it differ from the lasso in the text?
4. The band is widened, and the transitions $\mathit{overshoot}$ and $\mathit{undershoot}$ disappear. Run the search on the new product. Which inner searches start, where do they stop, and what is the verdict?

<details>
<summary>Solution</summary>

1. The outer search descends through $\langle s_0, q_1 \rangle$, $\langle s_1, q_0 \rangle$, $\langle s_2, q_1 \rangle$, $\langle s_3, q_0 \rangle$ and $\langle s_4, q_1 \rangle$. There the successor $\langle s_1, q_0 \rangle$ is visited already, so the search goes on to $\langle s_5, q_0 \rangle$, whose only successor is itself. So $\langle s_5, q_0 \rangle$ finishes first. It is not accepting, and no inner search starts.
2. Back in $\langle s_4, q_1 \rangle$ all successors are visited. It is the first accepting state to finish, and it becomes the seed. The inner search flags it and moves through $\langle s_1, q_0 \rangle$, $\langle s_2, q_1 \rangle$ and $\langle s_3, q_0 \rangle$, whose successor is the seed. It reports a cycle.
3. The outer stack holds $\langle s_0, q_1 \rangle \langle s_1, q_0 \rangle \langle s_2, q_1 \rangle \langle s_3, q_0 \rangle \langle s_4, q_1 \rangle$, and the inner stack holds $\langle s_4, q_1 \rangle \langle s_1, q_0 \rangle \langle s_2, q_1 \rangle \langle s_3, q_0 \rangle$. The path of the system is $s_0 \, s_1 \, s_2 \, s_3 \, (s_4 \, s_1 \, s_2 \, s_3)^\omega$. This is the same infinite path as $s_0 \, (s_1 \, s_2 \, s_3 \, s_4)^\omega$, written with a longer stem. A depth-first search returns the first lasso it meets, not the shortest description.
4. The new product is the chain $\langle s_0, q_1 \rangle \to \langle s_1, q_0 \rangle \to \langle s_2, q_1 \rangle \to \langle s_5, q_0 \rangle$ with the self-loop at its end. The outer search finishes $\langle s_5, q_0 \rangle$ and then the accepting state $\langle s_2, q_1 \rangle$. The inner search from there flags $\langle s_2, q_1 \rangle$ and $\langle s_5, q_0 \rangle$ and finds no way back. Next the outer search finishes $\langle s_1, q_0 \rangle$ and the accepting state $\langle s_0, q_1 \rangle$. The second inner search flags $\langle s_0, q_1 \rangle$ and $\langle s_1, q_0 \rangle$ and stops at $\langle s_2, q_1 \rangle$, which carries a flag from the first. No cycle is reported. Two accepting states are reachable, neither lies on a cycle, and the requirement holds.

</details>

### Exercise 7.3

For the airlock of Chapter 2, consider the requirement "the chamber is at cabin pressure infinitely often".

1. Describe the bad behaviours and give an NBA for them.
2. Find a lasso of the airlock whose trace the NBA accepts, and give the accepting run.
3. The crew objects that nobody opens and closes the outer door forever. What does the verdict mean, and what would have to change for the requirement to hold?

<details>
<summary>Solution</summary>

1. The chamber is at cabin pressure exactly when $\mathit{vacuum}$ does not hold. A word violates the requirement if this happens only finitely often, so that $\mathit{vacuum}$ holds from some moment on. The bad behaviours are therefore "eventually forever $\mathit{vacuum}$". An NBA for them has the transitions $q_0 \xrightarrow{\mathit{true}} q_0$, $q_0 \xrightarrow{\mathit{vacuum}} q_1$ and $q_1 \xrightarrow{\mathit{vacuum}} q_1$ with $Q_0 = \{q_0\}$ and $F = \{q_1\}$.
2. The path $s_0 \, s_2 \, (s_3 \, s_2)^\omega$ with the actions $\mathit{vent} \, (\mathit{openOuter} \; \mathit{closeOuter})^\omega$ has the trace $\emptyset \, \{\mathit{vacuum}\} \, (\{\mathit{outerOpen}, \mathit{vacuum}\} \, \{\mathit{vacuum}\})^\omega$. The run $q_0 \, q_0 \, q_1 \, q_1 \, q_1 \ldots$ accepts it: the automaton stays in $q_0$ on the letter $\emptyset$, moves to $q_1$ on the first letter with $\mathit{vacuum}$ and stays there. In the product this is the lasso $\langle s_0, q_0 \rangle \, (\langle s_2, q_1 \rangle \langle s_3, q_1 \rangle)^\omega$.
3. The verdict is about the model, and the model allows the outer door to be opened and closed without bound. The requirement holds only if this behaviour is excluded. Either the model is refined, for example by a counter that limits the door cycles of one excursion, or the requirement is checked under a fairness assumption in the sense of Chapter 4: strong fairness for $\{\mathit{fill}\}$ excludes the lasso, because `fill` is enabled at every visit to $s_2$ and never taken. Weak fairness would not suffice, since `fill` is disabled in $s_3$. In both cases an assumption about the environment is written down explicitly.

</details>

## Summary

- To check an ω-regular property, describe its bad behaviours by an NBA and test whether the system has a trace that the automaton accepts.
- The product pairs system states with automaton states. Its initial states have already read the label of the initial system state.
- The property is violated exactly when the product has a reachable accepting state on a cycle, that is, when the product violates "eventually forever $\neg F$".
- SCC analysis and nested depth-first search find such a cycle in linear time. Nested depth-first search starts its inner searches in post-order so that it can keep its flags.
- A counterexample is a lasso, a stem and a cycle. Dropping the automaton components reads it back to the system.
- Building the product on the fly lets the search stop at the first counterexample.

## Further reading

- C. Baier and J.-P. Katoen, *Principles of Model Checking*, MIT Press, 2008, Section 4.4, proves the main theorem and the correctness of nested depth-first search in full.
- M. Y. Vardi and P. Wolper, "An automata-theoretic approach to automatic program verification", *Proceedings of the Symposium on Logic in Computer Science (LICS)*, IEEE, 1986, introduced the method of this chapter.
- C. Courcoubetis, M. Y. Vardi, P. Wolper and M. Yannakakis, "Memory-efficient algorithms for the verification of temporal properties", *Formal Methods in System Design* 1, 1992, is the source of nested depth-first search.
- R. E. Tarjan, "Depth-first search and linear graph algorithms", *SIAM Journal on Computing* 1(2), 1972, gives the linear-time algorithm for strongly connected components.
- G. J. Holzmann, "Explicit-State Model Checking", in E. M. Clarke, T. A. Henzinger, H. Veith and R. Bloem (eds.), *Handbook of Model Checking*, Springer, 2018, pp. 153-171, treats model checking by a search that visits states one at a time, as the algorithms of this chapter do.
