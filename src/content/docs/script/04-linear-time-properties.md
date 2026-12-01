---
title: "4 · Linear-time properties"
description: What a requirement is once the system is a transition system, how invariants, safety properties and liveness properties differ, and why liveness needs fairness assumptions.
---

Chapter 2 turned a design into a transition system. A requirement needs the same treatment before a tool can check it. This chapter defines a requirement as a set of permitted observation sequences, sorts such sets into invariants, safety properties and liveness properties, and shows what kind of evidence refutes each kind.

[Open the slides](../../slides/04-linear-time-properties/) · [Test yourself](../../tests/04-linear-time-properties/)

## A running example: the mixing tank

A mixing tank corrects a batch of liquid by adding reagent through a feed valve while a stirrer distributes it. An operator requests a feed. The controller starts the stirrer, opens the valve, closes it again and lets the stirrer run on to mix the reagent in. Then it either stops the stirrer or serves the next request. We observe three facts: a feed has been requested and has not started yet ($\mathit{req}$), the stirrer runs ($\mathit{stir}$), and the feed valve is open ($\mathit{feed}$).

<section class="slide">

### The mixing tank

```mermaid
flowchart LR
  start(( )) --> s0
  s0(("s0"))
  s1(("s1<br/>req, stir"))
  s2(("s2<br/>stir, feed"))
  s3(("s3<br/>stir"))
  s0 -- request --> s1
  s1 -- open --> s2
  s2 -- close --> s3
  s3 -- stop --> s0
  s3 -- request --> s1
```

$\mathit{AP} = \{\mathit{req}, \mathit{stir}, \mathit{feed}\}$. Each state shows its label, for example $L(s_1) = \{\mathit{req}, \mathit{stir}\}$ and $L(s_0) = \emptyset$.

</section>

Three requirements come to mind.

1. The feed valve is open only while the stirrer runs.
2. The valve opens at most once per request, and never without one.
3. Every request is eventually followed by a feed.

The first judges single states, the second the order of events, and the third demands that something eventually happens.

## Paths and traces

Chapter 2 defined the path of an execution as its sequence of states, and the trace of a path as the sequence of their labels. A path fragment is the state sequence of an execution fragment. Requirements speak only about what is observed, so from here on traces are all that matters.

<section class="slide">

### Paths and traces

- $\mathit{Paths}(T)$: the paths $\pi = s_0 \, s_1 \, s_2 \ldots$ of all executions of $T$.
- $\mathit{trace}(\pi) = L(s_0) \, L(s_1) \, L(s_2) \ldots$
- $\mathit{Traces}(T) = \{\, \mathit{trace}(\pi) \mid \pi \in \mathit{Paths}(T) \,\}$
- $\mathit{Traces}_{\mathit{fin}}(T)$: the traces of all finite path fragments that start in $I$.

**Assumption:** $T$ has no terminal states. Every trace is then an infinite word $\sigma = A_0 \, A_1 \, A_2 \ldots \in (2^{\mathit{AP}})^\omega$.

</section>

Here $(2^{\mathit{AP}})^\omega$ is the set of all infinite sequences of subsets of $\mathit{AP}$, and $(2^{\mathit{AP}})^*$ is the set of all finite ones. The mixing tank has infinitely many paths, because in $s_3$ the controller either stops or takes the next request. The path that stops after every feed is $s_0 \, s_1 \, s_2 \, s_3 \, s_0 \ldots$ Its trace is the following word, in which the exponent $\omega$ stands for infinite repetition:

$$
\big( \emptyset \; \{\mathit{req}, \mathit{stir}\} \; \{\mathit{stir}, \mathit{feed}\} \; \{\mathit{stir}\} \big)^\omega
$$

A terminal state ends an execution after finitely many steps, and its trace is a finite word. Carrying finite and infinite traces side by side would double every definition, so we exclude terminal states. Where stopping is intended, as in a program that terminates, each terminal state gets a self-loop, which reads as "nothing changes any more". Where it is not intended, the terminal state is a deadlock, and the reachability search of Chapter 2 finds it before any other analysis starts.

## Linear-time properties

<section class="slide">

### Linear-time property

A **linear-time property** (LT property) over $\mathit{AP}$ is a set of infinite words $P \subseteq (2^{\mathit{AP}})^\omega$.

$$
T \models P \iff \mathit{Traces}(T) \subseteq P
$$

- The words in $P$ are the permitted behaviours.
- $T$ satisfies $P$ when every trace of $T$ is permitted.
- A single trace outside $P$ refutes $T \models P$.

</section>

A property is the set of observation sequences that the requirement permits. Formulas and automata are notations for such sets, and later chapters introduce them. Requirement 1 of the tank is the set

$$
P_1 = \{\, A_0 \, A_1 \, A_2 \ldots \mid \mathit{feed} \in A_j \text{ implies } \mathit{stir} \in A_j \text{ for all } j \ge 0 \,\}
$$

and the tank satisfies it. Every trace consists of the four state labels, and the only label that contains $\mathit{feed}$ also contains $\mathit{stir}$.

Satisfaction quantifies over all traces. Nondeterminism therefore never helps a model to satisfy a property: every additional behaviour is one more trace that has to lie in $P$. The word "linear" refers to the shape of one behaviour, a single line of states with no record of the alternatives that were available on the way.

## Trace inclusion and trace equivalence

Because satisfaction is a set inclusion, comparing the trace sets of two systems compares the properties they satisfy.

<section class="slide">

### Trace inclusion and trace equivalence

For $T$ and $T'$ over the same $\mathit{AP}$, both without terminal states:

$$
\mathit{Traces}(T) \subseteq \mathit{Traces}(T') \iff \text{for every LT property } P: \; T' \models P \text{ implies } T \models P
$$

- **Trace inclusion**: $T$ shows no behaviour that $T'$ lacks, and inherits every LT property of $T'$.
- **Trace equivalence**: $\mathit{Traces}(T) = \mathit{Traces}(T')$. The two systems satisfy exactly the same LT properties.

</section>

From left to right, $\mathit{Traces}(T) \subseteq \mathit{Traces}(T') \subseteq P$. From right to left, choose $P = \mathit{Traces}(T')$. The system $T'$ satisfies this property trivially, so $T$ satisfies it too, and that is the inclusion.

Trace inclusion is the formal basis of stepwise refinement. A team verifies an abstract design $T'$ and then takes implementation decisions that only remove behaviours. A tank controller that always stops the stirrer after a feed, for example, lacks the transition $s_3 \xrightarrow{\mathit{request}} s_1$. As long as no terminal state arises, every verified LT property survives.

Trace equivalence states what a model may forget. Suppose a second tank controller also stores which of two operators made the request. It has more states than ours, but no atomic proposition observes the operator. Both controllers have the same traces, and no LT property over $\mathit{AP}$ tells them apart.

## Invariants

The simplest requirements judge every state on its own. The judgement is a propositional formula $\Phi$ over $\mathit{AP}$, built from atomic propositions with $\neg$, $\wedge$ and $\vee$. A set $A \subseteq \mathit{AP}$ satisfies $\Phi$, written $A \models \Phi$, when $\Phi$ is true under the assignment that makes exactly the propositions in $A$ true. For $\Phi = \neg\mathit{feed} \vee \mathit{stir}$ we get $\emptyset \models \Phi$ and $\{\mathit{stir}, \mathit{feed}\} \models \Phi$, but $\{\mathit{feed}\} \not\models \Phi$.

<section class="slide">

### Invariant

An LT property $P_{\mathit{inv}}$ is an **invariant** if there is a propositional formula $\Phi$ over $\mathit{AP}$, its **invariant condition**, with

$$
P_{\mathit{inv}} = \{\, A_0 \, A_1 \, A_2 \ldots \in (2^{\mathit{AP}})^\omega \mid A_j \models \Phi \text{ for all } j \ge 0 \,\}
$$

For $T$ without terminal states: $T \models P_{\mathit{inv}}$ if and only if $L(s) \models \Phi$ for every $s \in \mathit{Reach}(T)$.

</section>

Requirement 1 is the invariant with the condition $\neg\mathit{feed} \vee \mathit{stir}$. The last line of the slide makes invariants easy to check. Every reachable state lies on some path, because no state is terminal and every finite path fragment can be continued forever. Conversely, every state on a path is reachable. A statement about infinite traces thus shrinks to a statement about single states, and the search from Chapter 2 decides it.

<section class="slide">

### Invariant checking

```text
reached  := I
frontier := I
while frontier is not empty:
    take some s from frontier
    if L(s) does not satisfy Φ:
        return the remembered path from I to s
    add each unseen successor of s to reached and frontier,
        remembering that it was found from s
return "the invariant holds"
```

- Each reachable state and each of its transitions is handled once.
- With a queue as the frontier, the counterexample is a shortest one.

</section>

Suppose a designer adds an emergency stop for the stirrer and forgets that the valve may be open at that moment. The model then has one more state $s_4$ with $L(s_4) = \{\mathit{feed}\}$ and the transitions $s_2 \xrightarrow{\mathit{stop}} s_4$ and $s_4 \xrightarrow{\mathit{close}} s_0$. The search takes $s_0$, $s_1$ and $s_2$, then $s_3$ and $s_4$, finds $\{\mathit{feed}\} \not\models \Phi$ and returns $s_0 \, s_1 \, s_2 \, s_4$. Its trace $\emptyset \; \{\mathit{req}, \mathit{stir}\} \; \{\mathit{stir}, \mathit{feed}\} \; \{\mathit{feed}\}$ is a finite word, and however the system continues, the damage is done.

## Safety properties

Requirement 2 is not an invariant. A word violates it when the valve opens although $\mathit{req}$ has held at no position since the valve was last open, or at no position at all before the first feed. An example is the finite word

$$
\emptyset \; \{\mathit{req}, \mathit{stir}\} \; \{\mathit{stir}, \mathit{feed}\} \; \{\mathit{stir}\} \; \{\mathit{stir}, \mathit{feed}\}
$$

whose second feed has no request of its own. Every letter of this word is the label of a legitimate state of the tank. An invariant condition that fits the tank accepts all of them and cannot reject the word. What is wrong is the order of the letters. Requirement 2 still shares the decisive feature of an invariant: a violation is complete after finitely many steps, and nothing that happens later can undo it.

<section class="slide">

### Safety property

$P$ is a **safety property** if every word $\sigma \in (2^{\mathit{AP}})^\omega \setminus P$ has a finite prefix $\hat\sigma$ that no continuation can repair:

$$
P \cap \{\, \sigma' \in (2^{\mathit{AP}})^\omega \mid \hat\sigma \text{ is a prefix of } \sigma' \,\} = \emptyset
$$

- Such a $\hat\sigma$ is a **bad prefix** of $P$. $\mathit{BadPref}(P)$ is the set of all bad prefixes.
- A bad prefix is **minimal** if none of its proper prefixes is bad.

</section>

The word displayed above is a minimal bad prefix of requirement 2. Every invariant is a safety property: a word that violates it has a first position $n$ with $A_n \not\models \Phi$, and $A_0 \ldots A_n$ is a minimal bad prefix. Extending a bad prefix gives a bad prefix again, so the minimal ones carry all the information.

<section class="slide">

### Safety and finite traces

For $T$ and $T'$ without terminal states and a safety property $P$:

$$
T \models P \iff \mathit{Traces}_{\mathit{fin}}(T) \cap \mathit{BadPref}(P) = \emptyset
$$

- A counterexample is a finite path fragment whose trace is a bad prefix.
- If $\mathit{Traces}_{\mathit{fin}}(T) \subseteq \mathit{Traces}_{\mathit{fin}}(T')$, every safety property of $T'$ also holds for $T$.

</section>

If some finite trace of $T$ is a bad prefix, the path fragment behind it continues to an infinite path whose trace is not in $P$. Conversely, a trace outside $P$ has a bad prefix, and that prefix is a finite trace of $T$. Checking a safety property therefore never requires an infinite path, and Chapter 5 turns this into an algorithm.

<section class="slide">

### Closure

$\mathit{pref}(\sigma)$ is the set of finite prefixes of $\sigma$, and $\mathit{pref}(P) = \bigcup_{\sigma \in P} \mathit{pref}(\sigma)$.

$$
\mathit{closure}(P) = \{\, \sigma \in (2^{\mathit{AP}})^\omega \mid \mathit{pref}(\sigma) \subseteq \mathit{pref}(P) \,\}
$$

- $P \subseteq \mathit{closure}(P)$ for every $P$.
- $P$ is a safety property if and only if $\mathit{closure}(P) = P$.

</section>

The closure characterises safety without mentioning bad prefixes. It adds to $P$ every word that no finite observation can distinguish from a word in $P$, and a safety property is one to which nothing is added. To see this, let $\mathit{closure}(P) = P$ and take $\sigma \notin P$. Then some prefix $\hat\sigma$ of $\sigma$ is not in $\mathit{pref}(P)$, so no word of $P$ starts with $\hat\sigma$, and $\hat\sigma$ is a bad prefix. Conversely, let $P$ be a safety property and suppose some $\sigma$ lies in the closure but not in $P$. It has a bad prefix $\hat\sigma$, yet $\hat\sigma \in \mathit{pref}(\sigma) \subseteq \mathit{pref}(P)$ means that some word of $P$ starts with $\hat\sigma$, a contradiction.

The property "the valve is open at some point" fails the test. Every finite word is a prefix of a word in it: append a letter that contains $\mathit{feed}$. Its closure is the set of all words, which is larger than the property.

## Liveness properties

A tank whose valve is stuck shut satisfies requirements 1 and 2. Safety properties only forbid, and a system that does nothing useful can obey every prohibition. Requirement 3 rules the stuck valve out. It has the opposite character: no finite observation violates it, because whatever has happened so far, the valve may still open in the next step.

<section class="slide">

### Liveness property

$P$ is a **liveness property** if every finite word can be extended to an infinite word in $P$:

$$
\mathit{pref}(P) = (2^{\mathit{AP}})^*
$$

- No finite prefix is bad. Only an infinite word can violate $P$.
- Typical forms: "eventually", "infinitely often", "every request is eventually answered".

</section>

For requirement 3 the extension is easy. Append $\{\mathit{stir}, \mathit{feed}\}^\omega$ to any finite word, and every position with $\mathit{req}$ is followed by one with $\mathit{feed}$.

The wording of a requirement can mislead. "The valve opens at most ten steps after a request" sounds like a promise of progress, yet a letter with $\mathit{req}$ followed by ten letters without $\mathit{feed}$ refutes it. A deadline turns a liveness property into a safety property.

<section class="slide">

### Safety and liveness compared

| | Safety | Liveness |
| --- | --- | --- |
| Informally | nothing bad ever happens | something good eventually happens |
| A violation | shows in a finite bad prefix | shows only in an infinite word |
| Closure | $\mathit{closure}(P) = P$ | $\mathit{closure}(P) = (2^{\mathit{AP}})^\omega$ |

Only $P = (2^{\mathit{AP}})^\omega$ is both. Many properties are neither.

</section>

The last row restates the definition of liveness. If every finite word lies in $\mathit{pref}(P)$, every infinite word passes the test for the closure, and the converse holds because every finite word is a prefix of some infinite word. A property that is both a safety and a liveness property therefore satisfies $P = \mathit{closure}(P) = (2^{\mathit{AP}})^\omega$. It permits everything.

Write $P_2$ and $P_3$ for the sets of words that satisfy requirements 2 and 3. Their intersection $P_2 \cap P_3$ is neither a safety nor a liveness property. The word $\{\mathit{req}\} \; \emptyset^\omega$ violates it, yet each prefix $\{\mathit{req}\} \; \emptyset^k$ can be continued into the intersection by $\{\mathit{stir}, \mathit{feed}\} \; \emptyset^\omega$. It has no bad prefix, so the intersection is not a safety property. No word that starts with $\{\mathit{feed}\}$ lies in it, so it is not a liveness property either.

<section class="slide">

### Decomposition theorem

Every LT property $P$ is the intersection of a safety property and a liveness property:

$$
P = \mathit{closure}(P) \cap \Big( P \cup \big( (2^{\mathit{AP}})^\omega \setminus \mathit{closure}(P) \big) \Big)
$$

- $\mathit{closure}(P)$ is the smallest safety property that contains $P$.
- The second set is a liveness property.

</section>

The equation is set algebra: the part of the second set outside the closure is cut away, and $\mathit{closure}(P) \cap P = P$ remains. The closure is a safety property, because it has the same finite prefixes as $P$, so closing it again adds nothing. The second set is a liveness property: a finite word in $\mathit{pref}(P)$ extends to a word in $P$, and every extension of a finite word outside $\mathit{pref}(P)$ lies outside the closure.

For $P_2 \cap P_3$ the closure is $P_2$, because every finite word without a violation of requirement 2 can be continued by $\{\mathit{req}\} \; \{\mathit{stir}, \mathit{feed}\} \; \emptyset^\omega$ into a word that satisfies both requirements. The liveness part can be taken to be $P_3$, which is simpler than the set in the theorem. Decompositions are not unique.

## Fairness

Liveness properties often fail for reasons that have nothing to do with the design. Suppose the valve may open only while the batch is inside its temperature window ($\mathit{warm}$), and the heating lets the temperature swing in and out of the window. The model below leaves out the stirrer.

```mermaid
flowchart LR
  start(( )) --> u0
  u0(("u0<br/>req"))
  u1(("u1<br/>req, warm"))
  u2(("u2<br/>warm, feed"))
  u0 -- heat --> u1
  u1 -- cool --> u0
  u1 -- open --> u2
  u2 -- next --> u0
```

The execution $u_0 \; \mathit{heat} \; u_1 \; \mathit{cool} \; u_0 \; \mathit{heat} \; u_1 \ldots$ violates requirement 3, and it is a legitimate execution of the model: the temperature enters the window again and again, and each time it leaves before the valve opens. A transition system says which steps are possible. It does not say that a step which is possible again and again is ever taken. A **fairness assumption** adds this information by excluding some infinite executions from the verdict as unrealistic. An action $a$ is **enabled** in a state $s$ if $\mathit{Post}(s, a) \neq \emptyset$.

<section class="slide">

### Fairness assumptions

Let $A$ be a set of actions. An infinite execution is

- **unconditionally fair** for $A$ if it takes actions from $A$ infinitely often;
- **strongly fair** for $A$ if it takes actions from $A$ infinitely often whenever some action from $A$ is enabled in infinitely many of its states;
- **weakly fair** for $A$ if it takes actions from $A$ infinitely often whenever some action from $A$ is enabled in all of its states from some point on.

$T$ satisfies $P$ **under a fairness assumption** if the trace of every fair execution lies in $P$.

</section>

For the same set $A$, each of the three kinds implies the next.

In this example take $A = \{\mathit{open}\}$. The violating execution enables `open` at every visit to $u_1$ and never takes it, so it is not strongly fair. Every infinite execution returns to $u_1$ again and again, so a strongly fair one takes `open` again and again, and requirement 3 holds under strong fairness. Weak fairness is not enough. In $u_0$ the action `open` is disabled, so there is no point from which it stays enabled, and the violating execution is weakly fair.

Weak fairness fits actions that stay enabled until they are taken. It is the usual assumption about a scheduler: a component that is permanently ready is not ignored forever. Strong fairness is needed where others can take the opportunity away repeatedly, as the heating does with the valve.

A fairness assumption is a claim about the real system and needs a justification from the scheduler, the hardware or the environment. One that is too strong proves a property the real system does not have. Safety properties are not at risk: as long as every finite execution fragment can be continued to a fair execution, the finite traces stay the same, and with them every verdict on a safety property.

## Exercises

### Exercise 4.1

The ventilation of an underground car park is observed through $\mathit{AP} = \{\mathit{smoke}, \mathit{fan}\}$. For each requirement below, find out whether a finite observation can refute it. If one can, give a shortest finite word that no continuation repairs. If none can, say how every finite word is continued so that the requirement holds. Then name the kind of property you have found.

1. The fan runs in every step in which smoke is detected.
2. Once the fan has started, it runs for at least three steps in a row.
3. Every detection of smoke is followed by a later step in which the fan runs.
4. Smoke is detected at some point, and from the first detection on the fan runs in every step.

<details>
<summary>Solution</summary>

1. The one-letter word $\{\mathit{smoke}\}$ cannot be repaired, and every violation shows at such a letter. The requirement judges each letter on its own. It is the invariant with the condition $\neg\mathit{smoke} \vee \mathit{fan}$.
2. The word $\{\mathit{fan}\} \; \emptyset$ cannot be repaired: the fan ran for one step only. No single letter is bad, because a letter with $\mathit{fan}$ can be continued by $\{\mathit{fan}\}^\omega$ and a letter without it by $\emptyset^\omega$. Every violation shows when the fan stops too early, so the requirement is a safety property. It is not an invariant: $\emptyset^\omega$ and $\{\mathit{fan}\}^\omega$ satisfy it, so an invariant condition would accept both letters, and with them the violating word $\{\mathit{fan}\} \; \emptyset^\omega$.
3. No finite observation refutes it. Continue any finite word by $\{\mathit{fan}\}^\omega$. The requirement is a liveness property.
4. The one-letter word $\{\mathit{smoke}\}$ cannot be repaired, because the first detection comes without the fan. Yet not every violation shows in finite time: $\emptyset^\omega$ violates the requirement, and each of its prefixes can be continued by $\{\mathit{smoke}, \mathit{fan}\}^\omega$. The requirement is neither a safety nor a liveness property. Its closure is the safety property "if smoke is detected, the fan runs from the first detection on", and its liveness part is "smoke is detected at some point".

</details>

### Exercise 4.2

A battery charger must never charge a hot battery. Its model has $\mathit{AP} = \{\mathit{charging}, \mathit{hot}\}$. Each state shows its label, and $L(t_0) = L(t_3) = \emptyset$.

```mermaid
flowchart LR
  start(( )) --> t0
  t0(("t0"))
  t1(("t1<br/>charging"))
  t2(("t2<br/>hot"))
  t3(("t3"))
  t4(("t4<br/>hot"))
  t5(("t5<br/>charging, hot"))
  t0 -- plug --> t1
  t0 -- warm --> t4
  t1 -- overheat --> t2
  t1 -- done --> t3
  t2 -- cool --> t0
  t2 -- resume --> t5
  t3 -- unplug --> t0
  t4 -- cool --> t0
  t4 -- plug --> t5
  t5 -- cut --> t2
```

1. Run the invariant check for $\Phi = \neg(\mathit{charging} \wedge \mathit{hot})$ with a queue as the frontier, adding successors in the order of their indices. In which order does the search take the states from the queue, and what does it return?
2. The designer removes the transition $t_4 \xrightarrow{\mathit{plug}} t_5$. Does the invariant hold now?

<details>
<summary>Solution</summary>

1. The search takes $t_0$, $t_1$, $t_4$, $t_2$, $t_3$, $t_5$. From $t_0$ it finds $t_1$ and $t_4$, from $t_1$ it finds $t_2$ and $t_3$, and from $t_4$ it finds $t_5$. When $t_5$ is taken, $\{\mathit{charging}, \mathit{hot}\} \not\models \Phi$. The remembered predecessors are $t_4$ for $t_5$ and $t_0$ for $t_4$, so the search returns $t_0 \, t_4 \, t_5$. Its trace $\emptyset \; \{\mathit{hot}\} \; \{\mathit{charging}, \mathit{hot}\}$ is a minimal bad prefix of the invariant.
2. No. The state $t_5$ is still reachable by $t_0 \, t_1 \, t_2 \, t_5$, with the trace $\emptyset \; \{\mathit{charging}\} \; \{\mathit{hot}\} \; \{\mathit{charging}, \mathit{hot}\}$. A counterexample shows one defect, and after each repair the check has to run again.

</details>

### Exercise 4.3

A sender transmits packets over a link that may lose them. The model has the states $\mathit{ready}$, $\mathit{sent}$ and $\mathit{acked}$ with the labels $\emptyset$, $\{\mathit{sent}\}$ and $\{\mathit{acked}\}$, the initial state $\mathit{ready}$, and the transitions

$$
\mathit{ready} \xrightarrow{\mathit{send}} \mathit{sent}, \qquad \mathit{sent} \xrightarrow{\mathit{lose}} \mathit{ready}, \qquad \mathit{sent} \xrightarrow{\mathit{ack}} \mathit{acked}, \qquad \mathit{acked} \xrightarrow{\mathit{next}} \mathit{ready}
$$

The property $P$ says that $\mathit{acked}$ holds infinitely often.

1. Show that the model does not satisfy $P$.
2. Does $P$ hold under weak fairness for $\{\mathit{ack}\}$? Does it hold under strong fairness for $\{\mathit{ack}\}$?
3. The sender gets the additional transition $\mathit{ready} \xrightarrow{\mathit{idle}} \mathit{ready}$. Which assumptions are needed now?

<details>
<summary>Solution</summary>

1. The path $\mathit{ready} \; \mathit{sent} \; \mathit{ready} \; \mathit{sent} \ldots$ loses every packet. Its trace $(\emptyset \; \{\mathit{sent}\})^\omega$ contains no $\{\mathit{acked}\}$.
2. Weak fairness does not help. The action `ack` is enabled only in $\mathit{sent}$, so on the losing execution it never stays enabled, and the execution is weakly fair. Strong fairness is enough. Every infinite execution visits $\mathit{sent}$ infinitely often, because every other state leads back to it within two steps, so a strongly fair execution takes `ack` infinitely often.
3. The execution that repeats `idle` forever never enables `ack`, so it is strongly fair for $\{\mathit{ack}\}$ and violates $P$. The action `send` is enabled in each of its states, so weak fairness for $\{\mathit{send}\}$ excludes it. Both assumptions together suffice. An execution that takes `ack` only finitely often visits $\mathit{sent}$ only finitely often, by strong fairness for $\{\mathit{ack}\}$. It then stays in $\mathit{ready}$ forever, which contradicts weak fairness for $\{\mathit{send}\}$.

</details>

## Summary

- An LT property is a set of infinite words over $2^{\mathit{AP}}$. A system satisfies it when all of its traces lie in the set.
- Trace inclusion carries every LT property from the larger system to the smaller one.
- An invariant demands a condition in every reachable state. A reachability search decides it and returns a shortest counterexample.
- A safety property is violated by a finite bad prefix, and it equals its closure.
- A liveness property rules out no finite prefix. Every LT property is the intersection of a safety and a liveness property.
- Fairness assumptions exclude unrealistic infinite executions and have to be justified by the real system.

## Further reading

- C. Baier and J.-P. Katoen, *Principles of Model Checking*, MIT Press, 2008, Chapter 3, covers the topics of this chapter with full proofs.
- L. Lamport, "Proving the correctness of multiprocess programs", *IEEE Transactions on Software Engineering* SE-3(2), 1977, introduced the distinction between safety and liveness.
- B. Alpern and F. B. Schneider, "Defining liveness", *Information Processing Letters* 21(4), 1985, gave the formal definition of liveness and proved the decomposition theorem.
