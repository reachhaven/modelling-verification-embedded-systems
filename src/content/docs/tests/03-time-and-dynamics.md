---
title: "Test 3 · Time and continuous dynamics"
description: Eight questions on sampled control loops, timed automata, hybrid automata and finite abstractions.
---

Each question has one correct answer. Pick an answer to see whether it is right, and open the explanation when you want the reasoning. The questions refer to [Chapter 3](../../script/03-time-and-dynamics/).

<quiz-score></quiz-score>

<quiz-question answer="2">

In the closed-loop drone model $z_{k+1} = 0.5\,z_k + 5 + d_k$ the gust displacement $d_k$ can be any value in $[-0.2, 0.2]$. What is $\mathit{Post}(8)$?

1. $\{9\}$
2. $[8.8, 9.2]$
3. $\{8.8, 9, 9.2\}$

<details>
<summary>Explanation</summary>

Without a gust the successor would be $0.5 \cdot 8 + 5 = 9$. Every real value of $d_k$ between $-0.2$ and $0.2$ is possible, and each gives the successor $9 + d_k$, so the successors fill the whole interval. The disturbance is not limited to its extreme values, and it is not known in advance, so a single successor is too few.

</details>

</quiz-question>

<quiz-question answer="1">

The closed-loop model of a sampled control system has one initial state. Its actions are the disturbance values $d \in D$, with $x \xrightarrow{d} f(x, g(x), d)$. Is it action-deterministic?

1. Yes. Each disturbance value leads to exactly one successor, although a state can have infinitely many successors in total
2. No, because a state has more than one successor
3. No, because the state space is infinite

<details>
<summary>Explanation</summary>

Action-determinism bounds $\vert \mathit{Post}(x, d) \vert$ for each action separately, and $f$ is a function. The branching comes from the choice among infinitely many actions. The size of the state space plays no role in the definition.

</details>

</quiz-question>

<quiz-question answer="3">

A location $\ell$ has the invariant $x \le 4$ and one outgoing edge with the guard $x \ge 2$. Which delay steps are possible in the state $\langle \ell, 3 \rangle$?

1. None, because the edge is enabled and has to be taken at once
2. Every delay $d > 0$, because a guard does not limit waiting
3. Exactly the delays with $0 < d \le 1$

<details>
<summary>Explanation</summary>

A delay step needs $\nu + d \models \mathit{Inv}(\ell)$, here $3 + d \le 4$. An enabled edge is an offer and creates no urgency, so the first answer is wrong. The second answer is right about the guard and forgets the invariant.

</details>

</quiz-question>

<quiz-question answer="1">

A model has to express that a valve is closed at most 10 time units after it starts closing. The clock $x$ is reset when closing starts. Which construction expresses this?

1. The invariant $x \le 10$ on the location `closing`, and an edge to `closed` with the guard $\mathit{true}$
2. No invariant on `closing`, and an edge to `closed` with the guard $x \le 10$
3. No invariant on `closing`, and an edge to `closed` with the guard $x \ge 10$

<details>
<summary>Explanation</summary>

Only an invariant limits how long the automaton may stay in a location. With a guard alone the automaton may remain in `closing` for ever. In the second construction the edge is even disabled for good once $x$ exceeds 10.

</details>

</quiz-question>

<quiz-question answer="2">

A location has the invariant $x \le 3$. Its only outgoing edge has the guard $x \ge 5$. The automaton enters the location with $x = 0$. What happens?

1. The edge is taken at $x = 3$, because the invariant forces the automaton to leave
2. At $x = 3$ neither a delay nor the edge is possible, and the state has a timelock
3. The automaton waits until $x = 5$ and then takes the edge

<details>
<summary>Explanation</summary>

An invariant stops time. It does not enable an edge whose guard is false. Waiting until $x = 5$ would violate the invariant. No time-divergent path starts in this state, which is the definition of a timelock and a sign of a modelling error.

</details>

</quiz-question>

<quiz-question answer="3">

A location with the invariant $\mathit{true}$ has a self-loop with the guard $\mathit{true}$ that resets $x$. One path takes the loop at the times $\frac{1}{2}, \frac{3}{4}, \frac{7}{8}, \ldots$ What kind of path is this, and which change excludes it?

1. A path into a timelock. Remove the reset
2. A time-divergent path. Nothing has to change
3. A Zeno path. Give the loop the guard $x \ge 1$

<details>
<summary>Explanation</summary>

The path performs infinitely many discrete steps before time 1, so its delays add up to a finite value and it is Zeno. With the guard $x \ge 1$ and the reset, two passes through the loop are at least one time unit apart. It is not a timelock: in every state of the path, waiting for ever is possible as well.

</details>

</quiz-question>

<quiz-question answer="2">

A hybrid automaton enters the location `heat` with $\theta = 20$. In `heat` the flow is $\dot{\theta} = 2$, the invariant is $\theta \le 30$, and the only outgoing edge has the guard $\theta \ge 26$. When, measured from entry, can the edge be taken?

1. Only at time 5
2. At any time from 3 to 5
3. At any time from 3 on

<details>
<summary>Explanation</summary>

The flow gives $\theta(t) = 20 + 2t$. The guard holds from $t = 3$, and the invariant ends the flow at $t = 5$. In between the edge may be taken at any moment. The first answer assumes that an edge is taken only when the invariant forces it, and the third forgets the invariant.

</details>

</quiz-question>

<quiz-question answer="3">

A finite abstraction has a step from one class to another whenever some state of the first class can step to some state of the second. A search finds a path to a bad class in the abstraction. What follows for the original system?

1. It can reach a bad state
2. It cannot reach a bad state
3. Nothing yet. The path may be spurious and has to be checked against the original system

<details>
<summary>Explanation</summary>

Such an abstraction contains a counterpart of every original execution and possibly more. It can prove that bad states are unreachable. An abstract path to a bad class may combine steps of different original states, so that no single original execution follows it.

</details>

</quiz-question>
