---
title: "9 · Beyond linear time: CTL, real time and synthesis"
description: An outlook on branching-time logic, properties with real-time bounds and the automatic construction of controllers, with pointers to what to study next.
---

The chapters so far answered one kind of question: does every behaviour of a finite model satisfy a linear-time property. This last chapter looks beyond that question in three directions. Computation tree logic speaks about the choices a system has. Timed properties put a number on "eventually". Controller synthesis constructs the part of a design that makes a property true. Each section stands on its own and presents the idea, not the full theory.

[Open the slides](../../slides/09-beyond/) · [Test yourself](../../tests/09-beyond/)

## Branching time: computation tree logic

An LTL formula is judged on one trace at a time (Chapter 8). Some requirements are about what a system can still do. Take "whatever has happened, the battery pack can be recharged". A trace on which the pack is never recharged does not violate this requirement, as long as recharging remained possible at every moment. No statement about single traces captures that.

The branching-time view keeps the choices. Unfolding a transition system from a state $s$ yields its **computation tree**: the root is $s$, and the children of a node are the successors of its state. LTL inspects every branch of this tree separately. Computation tree logic (CTL) lets a formula say in each node whether it speaks about some branch or about all branches that start there.

<section class="slide">

### Linear time and branching time

- **Linear view.** A system is its set of traces. A formula holds when every trace satisfies it.
- **Branching view.** A system is the computation tree of its initial states. A formula holds in a state and quantifies over the paths that start there.
- $\exists$ reads "for some path", $\forall$ reads "for all paths".

"Recharging is always possible" needs the branching view: $\forall\Box\,\exists\Diamond\,\mathit{charging}$.

</section>

<section class="slide">

### Syntax of CTL

$$
\begin{aligned}
\text{state formulas} \quad \Phi &::= \mathit{true} \;\mid\; a \;\mid\; \Phi_1 \wedge \Phi_2 \;\mid\; \neg\Phi \;\mid\; \exists\varphi \;\mid\; \forall\varphi \\
\text{path formulas} \quad \varphi &::= \bigcirc\Phi \;\mid\; \Phi_1 \mathbin{\mathsf{U}} \Phi_2
\end{aligned}
$$

- A state formula holds in a state, a path formula on a path.
- Every temporal operator stands directly behind a path quantifier.
- CTL formulas are the state formulas.

</section>

The grammar admits $\forall\Diamond\,\forall\Box\, a$ and rejects $\forall\Diamond\Box\, a$, in which $\Box$ has no quantifier of its own. Let $\mathit{Paths}(s)$ be the set of infinite paths that start in $s$, and $\pi[i]$ the state at position $i$ of a path $\pi$. The propositional cases are as usual, and

$$
\begin{aligned}
s &\models \exists\varphi &&\text{iff } \pi \models \varphi \text{ for some } \pi \in \mathit{Paths}(s) \\
s &\models \forall\varphi &&\text{iff } \pi \models \varphi \text{ for all } \pi \in \mathit{Paths}(s) \\
\pi &\models \bigcirc\Phi &&\text{iff } \pi[1] \models \Phi \\
\pi &\models \Phi_1 \mathbin{\mathsf{U}} \Phi_2 &&\text{iff } \exists j \ge 0 :\ \pi[j] \models \Phi_2 \text{ and } \forall i < j :\ \pi[i] \models \Phi_1
\end{aligned}
$$

The **satisfaction set** of a formula is $\mathit{Sat}(\Phi) = \{\, s \in S \mid s \models \Phi \,\}$, and $T \models \Phi$ iff $I \subseteq \mathit{Sat}(\Phi)$. Eventually and always are derived: $\exists\Diamond\Phi = \exists(\mathit{true} \mathbin{\mathsf{U}} \Phi)$, $\forall\Diamond\Phi = \forall(\mathit{true} \mathbin{\mathsf{U}} \Phi)$, $\exists\Box\Phi = \neg\forall\Diamond\neg\Phi$ and $\forall\Box\Phi = \neg\exists\Diamond\neg\Phi$.

<section class="slide">

### The eight operators

| Formula | Holds in $s$ when |
| --- | --- |
| $\exists\bigcirc\Phi$ | some successor satisfies $\Phi$ |
| $\forall\bigcirc\Phi$ | all successors satisfy $\Phi$ |
| $\exists\Diamond\Phi$ | some path reaches a $\Phi$-state |
| $\forall\Diamond\Phi$ | every path reaches a $\Phi$-state |
| $\exists\Box\Phi$ | some path stays in $\Phi$-states |
| $\forall\Box\Phi$ | every path stays in $\Phi$-states |
| $\exists(\Phi \mathbin{\mathsf{U}} \Psi)$ | some path stays in $\Phi$-states until it reaches a $\Psi$-state |
| $\forall(\Phi \mathbin{\mathsf{U}} \Psi)$ | every path does so |

</section>

As an example, take the battery pack of a portable device. It is used, runs low, is plugged in and recharged. If it is used further while low, it is deep-discharged and damaged for good.

<section class="slide">

### A battery pack

```mermaid
flowchart LR
  start(( )) --> s0
  s0(("s0<br/>full"))
  s1(("s1<br/>half"))
  s2(("s2<br/>low"))
  s3(("s3<br/>charging"))
  s4(("s4<br/>low, deep"))
  s0 -- rest --> s0
  s0 -- use --> s1
  s1 -- use --> s2
  s2 -- plug --> s3
  s2 -- use --> s4
  s3 -- done --> s0
  s4 -- dead --> s4
```

$\mathit{AP} = \{\mathit{low}, \mathit{charging}, \mathit{deep}\}$. The nodes list the labels, except that $L(s_0) = L(s_1) = \emptyset$.

</section>

The safety requirement $\forall\Box\,\neg\mathit{deep}$ fails in $s_0$, because three uses in a row lead to $s_4$. The formula $\exists\Box\,\neg\mathit{deep}$ holds in $s_0$: there is a way to operate the pack that never damages it. $\forall\Diamond\,\mathit{low}$ fails in $s_0$, where the pack may rest forever, and holds in $s_1$. The requirement from the beginning, $\forall\Box\,\exists\Diamond\,\mathit{charging}$, fails, because $s_4$ is reachable and no path from $s_4$ leads to charging.

### LTL and CTL are incomparable

A CTL formula $\Phi$ and an LTL formula $\varphi$ are **equivalent** when every transition system satisfies either both or neither. Some properties have a formula in both logics: $\forall\Box\, a$ is equivalent to $\Box\, a$, and $\forall\Box(a \to \forall\Diamond\, b)$ to $\Box(a \to \Diamond\, b)$. Neither logic contains the other.

<section class="slide">

### Neither logic contains the other

| Property | LTL | CTL |
| --- | --- | --- |
| Invariant | $\Box\, a$ | $\forall\Box\, a$ |
| Response | $\Box(a \to \Diamond\, b)$ | $\forall\Box(a \to \forall\Diamond\, b)$ |
| It always remains possible to reach $a$ | none | $\forall\Box\,\exists\Diamond\, a$ |
| On every path, finally always $a$ | $\Diamond\Box\, a$ | none |

Choose the logic by the requirement. "Can" and "it is possible" call for CTL. Fairness assumptions and "from some point on" call for LTL.

</section>

**$\forall\Box\,\exists\Diamond\, a$ has no LTL equivalent.** Let $T_1$ be the following system and $T_2$ the same system without the `go` transition.

```mermaid
flowchart LR
  start(( )) --> u0
  u0(("u0"))
  u1(("u1<br/>a"))
  u0 -- stay --> u0
  u0 -- go --> u1
  u1 -- stay --> u1
```

$T_1$ satisfies $\forall\Box\,\exists\Diamond\, a$, since $u_1$ can be reached from both states. $T_2$ does not, since $u_0$ can only loop. Every path of $T_2$ is also a path of $T_1$, so $\mathit{Traces}(T_2) \subseteq \mathit{Traces}(T_1)$. An LTL formula that holds for all traces of $T_1$ therefore holds for all traces of $T_2$. An LTL formula equivalent to $\forall\Box\,\exists\Diamond\, a$ would hold for $T_1$, hence for $T_2$, and so $T_2$ would satisfy $\forall\Box\,\exists\Diamond\, a$. It does not. Removing behaviour can never falsify an LTL formula, but it can falsify a statement about what is possible.

**$\Diamond\Box\, a$ has no CTL equivalent.** The natural candidate is $\forall\Diamond\,\forall\Box\, a$. The next system separates the two.

```mermaid
flowchart LR
  start(( )) --> w0
  w0(("w0<br/>a"))
  w1(("w1"))
  w2(("w2<br/>a"))
  w0 -- stay --> w0
  w0 -- slip --> w1
  w1 -- recover --> w2
  w2 -- stay --> w2
```

Every path either stays in $w_0$ forever or passes through $w_1$ once and then stays in $w_2$. In both cases $a$ holds from some position on, so the system satisfies $\Diamond\Box\, a$. The CTL candidate fails. Only $w_2$ satisfies $\forall\Box\, a$, because from $w_0$ a slip is always possible. The path $w_0 \, w_0 \, w_0 \ldots$ never reaches $w_2$, so $w_0 \not\models \forall\Diamond\,\forall\Box\, a$. The candidate demands that every path reaches a state all of whose continuations keep $a$. $\Diamond\Box\, a$ only demands that every path settles by itself. The proof that no other CTL formula works either needs a family of such systems and is left to the literature.

### CTL model checking

LTL model checking goes through automata. CTL model checking works on the transition system itself. It computes $\mathit{Sat}(\Psi)$ for every subformula $\Psi$ of the formula, bottom-up: first the atomic propositions, then larger subformulas. When an operator is processed, the satisfaction sets of its arguments are known, so each operator is a computation on sets of states.

<section class="slide">

### Labelling states bottom-up

$$
\begin{aligned}
\mathit{Sat}(a) &= \{\, s \mid a \in L(s) \,\} \\
\mathit{Sat}(\Phi \wedge \Psi) &= \mathit{Sat}(\Phi) \cap \mathit{Sat}(\Psi) \\
\mathit{Sat}(\neg\Phi) &= S \setminus \mathit{Sat}(\Phi) \\
\mathit{Sat}(\exists\bigcirc\Phi) &= \{\, s \mid \mathit{Post}(s) \cap \mathit{Sat}(\Phi) \ne \emptyset \,\}
\end{aligned}
$$

- $\exists\mathsf{U}$ and $\exists\Box$ are fixed-point computations.
- The $\forall$ operators reduce to the $\exists$ operators by duality.
- Time $O(|T| \cdot |\Phi|)$.

</section>

The two remaining operators satisfy expansion laws like those of Chapter 8: $\exists(\Phi \mathbin{\mathsf{U}} \Psi) \equiv \Psi \vee (\Phi \wedge \exists\bigcirc\,\exists(\Phi \mathbin{\mathsf{U}} \Psi))$ and $\exists\Box\Phi \equiv \Phi \wedge \exists\bigcirc\,\exists\Box\Phi$. Read each law as an equation for an unknown set of states. The satisfaction set is the smallest solution of the first and the largest solution of the second, and both are found by iteration.

<section class="slide">

### Two fixed points

```text
Sat(exists (Phi U Psi)), the smallest solution:
    Y := Sat(Psi)
    repeat: add every s in Sat(Phi) that has a successor in Y
    until Y no longer grows

Sat(exists always Phi), the largest solution:
    Z := Sat(Phi)
    repeat: remove every s in Z that has no successor in Z
    until Z no longer shrinks
```

Both loops end after at most $|S|$ rounds.

</section>

On the battery pack, $\exists(\neg\mathit{deep} \mathbin{\mathsf{U}} \mathit{charging})$ starts with $Y = \{s_3\}$ and adds $s_2$, then $s_1$, then $s_0$. The damaged state $s_4$ is never added, so the result is $\{s_0, s_1, s_2, s_3\}$. For $\exists\Box\,\neg\mathit{low}$ the start is $Z = \{s_0, s_1, s_3\}$. The first round removes $s_1$, whose only successor $s_2$ is outside $Z$. Then nothing changes: $s_0$ can rest and $s_3$ returns to $s_0$. The result is $\{s_0, s_3\}$.

The universal operators need no algorithm of their own, because $\forall\bigcirc\Phi \equiv \neg\exists\bigcirc\neg\Phi$, $\forall\Diamond\Phi \equiv \neg\exists\Box\neg\Phi$ and $\forall\Box\Phi \equiv \neg\exists\Diamond\neg\Phi$, and a similar identity covers $\forall\mathsf{U}$. An implementation that keeps a worklist handles every transition a bounded number of times per operator. The total time is $O(|T| \cdot |\Phi|)$, where $|T|$ counts states and transitions and $|\Phi|$ the subformulas. Compare this with LTL, where the formula enters exponentially.

## Real time

The timed automata of Chapter 3 have clocks: real-valued variables that all grow at rate one, are compared with integer constants in guards and invariants, and can be reset. With such a model the properties change as well. The formula $\Box(\mathit{smoke} \to \Diamond\,\mathit{siren})$ is satisfied by a fire alarm whose siren starts after an hour. What is wanted is a **bounded response**: the siren starts within two seconds. Timed logics attach the bound to the operator.

<section class="slide">

### Real time: regions and zones

$$
\forall\Box\bigl(\mathit{smoke} \to \forall\Diamond^{\le 2}\,\mathit{siren}\bigr)
$$

- A state is a location and a value for every clock: uncountably many states.
- **Regions**: finitely many classes of clock valuations that no guard can tell apart, now or after a delay. Reachability becomes decidable.
- **Zones**: sets of valuations given by constraints such as $x \le 3$ and $x - y \le 2$. Tools search over zones.

</section>

A state of a timed automaton is a location together with a value for every clock. Clock values are real numbers, so the state space is uncountable and the searches of the earlier chapters do not terminate. The way out is that a timed automaton can observe very little of a clock value. Guards compare clocks with integers only. Two valuations therefore behave alike when they agree on three things: the integer part of every clock, up to the largest constant the clock is compared with; which clocks have the fractional part zero; and the order of the fractional parts, which decides which clock reaches its next integer first. Valuations that agree on all three form a **clock region**. For one clock that is compared with constants up to 2, the regions are $\{0\}$, $(0, 1)$, $\{1\}$, $(1, 2)$, $\{2\}$ and $(2, \infty)$.

There are finitely many regions, and two states with the same location and region can take the same steps into the same regions. Replacing every state by its location and region gives a finite transition system, the **region graph**, and reachability in the timed automaton is reachability in this graph.

The number of regions grows exponentially with the number of clocks, so tools do not enumerate them. They work with **zones**, sets of valuations described by conjunctions of bounds on clocks and on differences of clocks. One zone covers many regions, and the operations of a search, letting time pass, applying a guard and resetting a clock, turn zones into zones. Model checkers for timed automata, UPPAAL being the best known, explore pairs of a location and a zone. For hybrid automata, whose variables follow differential equations, reachability is undecidable in general.

## Controller synthesis

Model checking judges a finished design. For the battery pack, $\forall\Box\,\neg\mathit{deep}$ fails and $\exists\Box\,\neg\mathit{deep}$ holds: the pack can be kept alive, but nothing in the model makes that happen. Synthesis asks for the missing part, a controller that picks the actions so that the requirement holds whatever else happens.

The model is a game of two players on a finite transition system. In a state $s$ the controller chooses an enabled action $a$. The environment then chooses the successor among $\mathit{Post}(s, a)$. The environment stands for everything the controller does not decide: disturbances, measurement errors, people. A **controller** assigns an action to every state. It **wins** from a state if every path that can then arise meets the objective, and the **winning region** is the set of states from which some controller wins.

<section class="slide">

### From verification to synthesis

- **Verification**: given a design and a property, decide whether all behaviours satisfy it.
- **Synthesis**: given a plant with open choices and an objective, construct a controller that enforces it.
- The controller picks an action, the environment picks its outcome.

The **controllable predecessors** of a set $Z$, with $\mathit{Act}(s)$ the actions enabled in $s$:

$$
\mathit{CPre}(Z) = \{\, s \in S \mid \exists a \in \mathit{Act}(s) :\ \mathit{Post}(s, a) \subseteq Z \,\}
$$

</section>

$\mathit{CPre}(Z)$ contains the states from which the controller can force the next state into $Z$: one action must work for all its outcomes. With this operator the fixed points of CTL model checking return. A **safety game** asks to stay in a set $\mathit{Safe}$ forever. A **reach-avoid game** asks to reach a set $\mathit{Goal} \subseteq \mathit{Safe}$ without leaving $\mathit{Safe}$ before. With $\mathit{Safe} = S$ it is the plain **reachability game**.

<section class="slide">

### Winning regions are fixed points

$$
\begin{aligned}
\text{safety:} \quad & Z_0 = \mathit{Safe}, & Z_{i+1} &= \mathit{Safe} \cap \mathit{CPre}(Z_i) \\
\text{reach-avoid:} \quad & Y_0 = \mathit{Goal}, & Y_{i+1} &= \mathit{Goal} \cup (\mathit{Safe} \cap \mathit{CPre}(Y_i))
\end{aligned}
$$

- Iterate until the set no longer changes. It is then the winning region.
- Safety controller: choose an action whose outcomes all stay in the winning region.
- Reach-avoid controller: in a state added in round $i + 1$, choose an action whose outcomes all lie in $Y_i$.

</section>

The safety iteration removes states that the controller cannot hold, like the loop for $\exists\Box$. The reach-avoid iteration adds states from which the goal can be forced, like the loop for $\exists\mathsf{U}$, and every step of its controller moves to a set of an earlier round, so the goal is reached after finitely many steps.

As an example, a cleaning robot has to return to its dock on a floor that has a staircase. In the hall it can drive `slow` or `fast`. Fast driving is imprecise, and on the ledge next to the stairs the wheels may slip.

<section class="slide">

### A robot, a dock and a staircase

```mermaid
flowchart LR
  start(( )) --> r0
  r0(("r0<br/>hall"))
  r1(("r1<br/>corridor"))
  r2(("r2<br/>landing"))
  r3(("r3<br/>ledge"))
  dock((("dock")))
  stairs(("stairs"))
  r0 -- slow --> r1
  r0 -- fast --> r2
  r0 -- fast --> r3
  r1 -- slow --> r2
  r2 -- slow --> dock
  r3 -- slow --> r2
  r3 -- slow --> stairs
  dock -- stay --> dock
  stairs -- stay --> stairs
```

Two edges with the same action are the environment's choice. $\mathit{Goal} = \{\mathit{dock}\}$, $\mathit{Safe} = S \setminus \{\mathit{stairs}\}$.

</section>

The iteration starts with $Y_0 = \{\mathit{dock}\}$. The landing has an action that leads only to the dock, so $Y_1 = \{\mathit{dock}, r_2\}$. Then the corridor joins, $Y_2 = \{\mathit{dock}, r_2, r_1\}$, and then the hall through `slow`, $Y_3 = \{\mathit{dock}, r_2, r_1, r_0\}$. The ledge never joins: its only action may end on the stairs. $Y_4 = Y_3$ is the winning region, and the controller drives `slow` everywhere. In the hall it must not drive `fast`, although that can be the shorter way, because the environment may answer with the ledge.

The example shows how a game differs from both path quantifiers. From the ledge a path to the dock exists, so $r_3 \models \exists(\neg\mathit{stairs} \mathbin{\mathsf{U}} \mathit{dock})$, yet the ledge is not winning. From the hall not every path reaches the dock, so $r_0 \not\models \forall\Diamond\,\mathit{dock}$, yet the hall is winning. A game alternates the quantifiers: there is an action such that for all outcomes there is an action, and so on.

A physical plant such as a motor, a heating system or a vehicle has real-valued states that follow differential equations, so its state set is infinite and the iteration above cannot be run on it. The remedy is a finite **abstraction**. The state space is divided into finitely many cells, the inputs are restricted to finitely many values, and time is sampled. The abstraction has a transition from one cell to another under an input whenever some state in the first cell can reach the second. It over-approximates the plant, which gives the environment more power than it really has. A controller that wins on the abstraction therefore also controls the plant, once an interface translates each measured state into its cell. The price is conservatism: a coarse abstraction may admit no controller where the plant has one, and the number of cells grows exponentially with the dimension of the state.

## Where to go next

<section class="slide">

### Where to go next

| Direction | Question |
| --- | --- |
| Probabilistic model checking | How likely is the failure? |
| Symbolic methods | How to explore $10^{20}$ states? |
| Specification languages | How to write and maintain large models? |

The foundations stay the same: states, transitions, properties of behaviours, and fixed points or cycle searches to decide them.

</section>

**Probabilistic model checking.** Components fail and messages are lost with known rates. Markov chains and Markov decision processes add probabilities to transition systems, and the question changes from "can the failure occur" to "is its probability below a given bound".

**Symbolic methods.** The fixed-point algorithms of this chapter manipulate sets of states, never single states. A binary decision diagram (BDD) stores such a set as a Boolean function of the bits that encode a state, often in far less space than a list of its members. Bounded model checking takes another route: it writes "there is a counterexample of length $k$" as a propositional formula and passes it to a SAT solver. Both made the verification of hardware with hundreds of state bits routine.

**Specification languages.** Nobody writes large transition systems as diagrams. TLA+ describes a system by formulas for its initial states and its steps, and states properties in a linear temporal logic with fairness, close to Chapter 8. Quint offers the same logic in a syntax that resembles a programming language, with types and a simulator. The lab of this course uses Quint and the TLA+ tools.

## Exercises

### Exercise 9.1

For the battery pack, compute the satisfaction set of each formula and decide whether the pack satisfies it.

1. $\exists\bigcirc\,\mathit{charging}$
2. $\forall\Diamond\,\mathit{low}$
3. $\forall\Box\,\exists\Diamond\,\mathit{charging}$

<details>
<summary>Solution</summary>

1. $\{s_2\}$, the only state with the successor $s_3$. The initial state $s_0$ is not in the set, so the formula does not hold.
2. $\forall\Diamond\,\mathit{low} \equiv \neg\exists\Box\,\neg\mathit{low}$. The chapter computed $\mathit{Sat}(\exists\Box\,\neg\mathit{low}) = \{s_0, s_3\}$, so the set is $\{s_1, s_2, s_4\}$. The formula does not hold, because $s_0$ may rest forever.
3. First $\mathit{Sat}(\exists\Diamond\,\mathit{charging})$: start with $\{s_3\}$ and add $s_2$, $s_1$ and $s_0$. The result is $\{s_0, s_1, s_2, s_3\}$, and its complement is $\{s_4\}$. Then $\forall\Box\Phi \equiv \neg\exists\Diamond\neg\Phi$ asks which states can reach $s_4$: start with $\{s_4\}$ and add $s_2$, $s_1$, $s_0$ and finally $s_3$. Every state can reach $s_4$, so the satisfaction set is empty and the formula does not hold.

</details>

### Exercise 9.2

A requirement reads: "whenever the pack is low, charging can start in the next step".

1. Write it as a CTL formula $\Phi$.
2. Let $T'$ be the battery pack without $s_4$ and with an additional loop $s_2 \xrightarrow{\mathit{wait}} s_2$. Does $T'$ satisfy $\Phi$? Does it satisfy the LTL formula $\Box(\mathit{low} \to \bigcirc\,\mathit{charging})$?
3. Show that no LTL formula is equivalent to $\Phi$. Remove one transition from $T'$ and argue as in the chapter.

<details>
<summary>Solution</summary>

1. $\Phi = \forall\Box(\mathit{low} \to \exists\bigcirc\,\mathit{charging})$.
2. $T'$ satisfies $\Phi$: the only state with $\mathit{low}$ is $s_2$, and it has the successor $s_3$. The LTL formula fails on the path $s_0 \, s_1 \, s_2 \, s_2 \ldots$, on which the pack is low at position 2 and not charging at position 3. The LTL formula demands charging on every path and has lost the word "can".
3. Let $T''$ be $T'$ without the `plug` transition. Every path of $T''$ is a path of $T'$, so $\mathit{Traces}(T'') \subseteq \mathit{Traces}(T')$. Assume an LTL formula $\varphi$ is equivalent to $\Phi$. Then $T' \models \varphi$, hence all traces of $T''$ satisfy $\varphi$, hence $T'' \models \Phi$. But in $T''$ the state $s_2$ is reachable, is low, and has itself as its only successor, so $\Phi$ fails. This is a contradiction.

</details>

### Exercise 9.3

1. A timed automaton has one clock $x$, compared with constants up to 3. List the clock regions.
2. With two clocks $x$ and $y$ and constants up to 1, are the valuations $(x, y) = (0.2, 0.7)$ and $(0.7, 0.2)$ in the same region? Name a guard that one of them can satisfy after a delay and the other cannot.
3. Explain how a reachability check decides "the siren starts at most 2 time units after smoke is detected".

<details>
<summary>Solution</summary>

1. $\{0\}$, $(0, 1)$, $\{1\}$, $(1, 2)$, $\{2\}$, $(2, 3)$, $\{3\}$ and $(3, \infty)$. All values above 3 are equivalent, because no guard separates them.
2. No. The integer parts agree and no fractional part is zero, but the order of the fractional parts differs. After a delay of $0.3$ the first valuation is $(0.5, 1)$ and satisfies $y = 1 \wedge x < 1$. The second reaches $y = 1$ only after a delay of $0.8$, when $x = 1.5$.
3. Add a clock $z$ and a flag $\mathit{pending}$. When smoke is detected and nothing is pending, reset $z$ and set the flag. When the siren starts, clear the flag. The requirement is violated exactly when a state with $\mathit{pending} \wedge z > 2$ is reachable.

</details>

### Exercise 9.4

The floor of the robot gains a store room $r_4$ with a single action `slow` that leads to the ledge $r_3$.

1. Compute the winning region of the safety game "never on the stairs".
2. Does $r_3$ satisfy $\exists\Box\,\neg\mathit{stairs}$? Why is it not winning?
3. Give a controller for the winning region.

<details>
<summary>Solution</summary>

1. $Z_0 = \mathit{Safe} = \{r_0, r_1, r_2, r_3, r_4, \mathit{dock}\}$. The ledge leaves first, because `slow` may end on the stairs: $Z_1 = \{r_0, r_1, r_2, r_4, \mathit{dock}\}$. Now the only action of $r_4$ leads outside $Z_1$, so $Z_2 = \{r_0, r_1, r_2, \mathit{dock}\}$. In $Z_2$ every state has an action that stays inside, so $Z_3 = Z_2$ is the winning region.
2. Yes. The path $r_3 \, r_2 \, \mathit{dock} \, \mathit{dock} \ldots$ avoids the stairs. $\exists\Box$ asks for one path, with every choice resolved in favour of the robot. In the game the environment resolves the choice between the outcomes of `slow`, and it may pick the stairs.
3. `slow` in $r_0$, $r_1$ and $r_2$, and `stay` in the dock. In $r_0$ the action `fast` is excluded, because one of its outcomes is $r_3$, which lies outside the winning region.

</details>

## Summary

- CTL formulas hold in states and quantify over the paths that start there. Every temporal operator carries a path quantifier.
- LTL and CTL are incomparable. $\forall\Box\,\exists\Diamond\, a$ has no LTL equivalent and $\Diamond\Box\, a$ has no CTL equivalent.
- CTL model checking labels the states with subformulas bottom-up. $\exists\mathsf{U}$ is a smallest and $\exists\Box$ a largest fixed point, and the total time is $O(|T| \cdot |\Phi|)$.
- Timed automata have uncountably many states, but finitely many clock regions. Tools work with zones.
- Synthesis treats control as a game. The winning region is a fixed point of the controllable-predecessor operator, and the controller is read off from it.
- Physical plants need a finite abstraction before these algorithms apply.

## Further reading

- C. Baier and J.-P. Katoen, *Principles of Model Checking*, MIT Press, 2008: Chapter 6 covers CTL, its comparison with LTL and symbolic model checking, Chapter 9 timed automata, and Chapter 10 probabilistic systems.
- E. M. Clarke and E. A. Emerson, "Design and synthesis of synchronization skeletons using branching time temporal logic", Workshop on Logics of Programs 1981, LNCS 131, Springer, introduced CTL model checking.
- R. Alur and D. L. Dill, "A theory of timed automata", Theoretical Computer Science 126(2), 1994, contains the region construction.
- P. Tabuada, *Verification and Control of Hybrid Systems: A Symbolic Approach*, Springer, 2009, develops synthesis through finite abstractions of physical plants.
- L. Lamport, *Specifying Systems*, Addison-Wesley, 2002, is the reference for TLA+.
- R. Bloem, K. Chatterjee and B. Jobstmann, "Graph Games and Reactive Synthesis", in E. M. Clarke, T. A. Henzinger, H. Veith and R. Bloem (eds.), *Handbook of Model Checking*, Springer, 2018, pp. 921-962, develops synthesis from temporal-logic specifications through games on graphs.
- M. Kwiatkowska, G. Norman and D. Parker, "Probabilistic Model Checking and Autonomy", *Annual Review of Control, Robotics, and Autonomous Systems* 5, 2022, pp. 385-410, surveys probabilistic model checking and strategy synthesis with the tools PRISM and PRISM-games.
