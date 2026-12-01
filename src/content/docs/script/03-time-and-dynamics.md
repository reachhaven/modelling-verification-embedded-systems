---
title: "3 · Time and continuous dynamics"
description: How sampled control loops, timed automata and hybrid automata fit the transition-system view, why their state spaces are infinite, and what finite abstractions do about it.
---

The transition systems of Chapter 2 take steps, but a step has no duration, and their data came from small finite sets. An embedded controller meets deadlines measured in milliseconds and steers altitudes, speeds and temperatures. This chapter adds time and physical quantities in three stages: control loops observed at sampling instants, timed automata with clocks, and hybrid automata with differential equations. Each model is given a meaning as a transition system, so every notion of Chapter 2 still applies. The price is a state space that is no longer finite.

[Open the slides](../../slides/03-time-and-dynamics/) · [Test yourself](../../tests/03-time-and-dynamics/)

## Sampled control loops

A digital controller does not watch its process continuously. Every $\tau$ seconds it reads the sensors, computes, and sets the actuators, which hold their value until the next round. The physical process under control is called the **plant**. Its state is a vector of real numbers, and between two readings it follows a differential equation. Seen only at the **sampling instants** $0, \tau, 2\tau, \ldots$ the plant moves in steps,

$$
x_{k+1} = f(x_k, u_k, d_k),
$$

where $x_k \in \mathbb{R}^n$ is the state at time $k\tau$, $u_k \in U$ is the **control input** set by the controller, and $d_k \in D$ is a **disturbance** set by the environment. The function $f$ is obtained by solving the differential equation over one period with the inputs held constant.

<section class="slide">

### A sampled control loop

```mermaid
flowchart LR
  env["Environment"] -- "disturbance d" --> plant["Plant<br/>x' = f(x, u, d)"]
  ctrl["Controller<br/>u = g(x)"] -- "input u" --> plant
  plant -- "state x, read every τ" --> ctrl
```

The controller reads the plant state every $\tau$ seconds and holds its output in between. At these instants the plant moves in steps.

</section>

A step function is all a transition system needs.

<section class="slide">

### The loop as a transition system

For a plant $x_{k+1} = f(x_k, u_k, d_k)$ with $x_k \in \mathbb{R}^n$, $u_k \in U$ and $d_k \in D$:

- $S = \mathbb{R}^n$, and $I \subseteq S$ holds the possible initial states,
- $\mathit{Act} = U \times D$,
- $x \xrightarrow{(u, d)} x'$ exactly when $x' = f(x, u, d)$,
- $\mathit{AP}$ names regions of the state space, and $L(x)$ lists the regions that contain $x$.

A controller $u = g(x)$ closes the loop: then $\mathit{Act} = D$ and $x \xrightarrow{d} f(x, g(x), d)$.

</section>

This transition system behaves as one expects of a physical process. Each action has exactly one result, so the system is action-deterministic when it has a single initial state. No state is terminal, because $f$ gives every state a successor for every input. What is new is the size: $S$ is uncountable, and so is $\mathit{Act}$ when the disturbance ranges over an interval.

The inputs appear as nondeterminism, for the reasons given in Chapter 2. The disturbance is the open environment. The model offers every value in $D$ at every step, and a requirement has to hold for all of them. The control input is a choice as long as the controller is not fixed. A controller $u = g(x)$ resolves it and leaves the disturbance as the only source of branching.

As an example, take the altitude hold of a drone. Every 0.5 s the flight controller reads the altitude $z$, in metres, and commands a climb rate $u$, in metres per second, which the drone holds until the next reading. Gusts push the drone up or down at up to 0.4 m/s, so they displace it by at most 0.2 m per period.

<section class="slide">

### Example: altitude hold of a drone

$$
z_{k+1} = z_k + 0.5\,u_k + d_k, \qquad u_k \in \mathbb{R}, \quad d_k \in [-0.2, 0.2]
$$

- Controller for a set point of 10 m: $u_k = 10 - z_k$, which gives $z_{k+1} = 0.5\,z_k + 5 + d_k$.
- $\mathit{Post}(10) = [9.8, 10.2]$. One state has uncountably many successors.
- From $z_0 = 10$ the altitude stays in $[9.6, 10.4]$ at all sampling instants.

</section>

The set $\mathit{Post}(10)$ shows why the search of Chapter 2 does not apply here: one state already has more successors than a search can store. The last claim on the slide can still be proved, by an argument over sets of states. Let $J = [9.6, 10.4]$. For $z \in J$ the value $0.5\,z + 5$ lies in $[9.8, 10.2]$, and adding $d \in [-0.2, 0.2]$ gives a successor in $J$. Every step from $J$ ends in $J$, and $J$ contains the initial state. By induction on the number of steps, $J$ contains $\mathit{Reach}(T)$.

The model speaks about sampling instants only. What happens between two instants needs a separate argument. At a time $t \le 0.5$ s after a reading $z_k$, the commanded climb has moved the drone to $10 + (1 - t)(z_k - 10)$, and the gusts have displaced it by at most $0.4\,t$. For $z_k \in J$ its distance from 10 m is therefore at most $0.4\,(1 - t) + 0.4\,t = 0.4$, and the drone stays in $J$ between the readings as well.

## Timed automata

A sampled model has one rhythm. Many requirements concern durations between events that happen at arbitrary moments: a watchdog resets the processor when it has not been served for 50 ms, a valve has to close within two seconds of an alarm. A **timed automaton** describes such behaviour with a finite graph and a finite set of **clocks**. A clock is a variable with non-negative real values. All clocks advance at the same rate, one unit per unit of time, and an edge of the graph may reset some of them to zero. A clock therefore shows the time since its last reset.

Clocks are tested by **clock constraints**. The set $\mathit{CC}(C)$ of clock constraints over a set $C$ of clocks is given by

$$
g ::= \mathit{true} \mid x < c \mid x \le c \mid x > c \mid x \ge c \mid g \wedge g
$$

with $x \in C$ and $c \in \mathbb{N}$. A **clock valuation** $\nu : C \to \mathbb{R}_{\ge 0}$ gives every clock a value, and $\nu \models g$ means that these values satisfy $g$.

<section class="slide">

### Timed automaton

A timed automaton is a tuple $(\mathit{Loc}, \mathit{Act}, C, \hookrightarrow, \mathit{Loc}_0, \mathit{Inv}, \mathit{AP}, L)$ with

- finite sets of **locations** $\mathit{Loc}$, actions $\mathit{Act}$ and **clocks** $C$,
- **edges** ${\hookrightarrow} \subseteq \mathit{Loc} \times \mathit{CC}(C) \times \mathit{Act} \times 2^C \times \mathit{Loc}$,
- initial locations $\mathit{Loc}_0 \subseteq \mathit{Loc}$,
- an **invariant** $\mathit{Inv} : \mathit{Loc} \to \mathit{CC}(C)$,
- atomic propositions $\mathit{AP}$ and a labelling $L : \mathit{Loc} \to 2^{\mathit{AP}}$.

An edge $\ell \xhookrightarrow{g \,:\, a,\, D} \ell'$ has a **guard** $g$, an action $a$ and a set $D$ of clocks that it resets.

</section>

A clock constraint has two roles. As a guard it says when an edge may be taken. As an invariant it says how long the automaton may stay in a location.

<section class="slide">

### Example: a watchdog timer

```mermaid
flowchart LR
  start(( )) --> armed
  armed(("armed<br/>x ≤ 50"))
  tripped(("tripped"))
  armed -- "true : kick<br/>x := 0" --> armed
  armed -- "x ≥ 50 : expire" --> tripped
```

One clock $x$, in milliseconds. A `kick` from the supervised task restarts the count. After 50 ms without a kick the watchdog expires and holds the processor in reset.

</section>

The meaning of a timed automaton $\mathit{TA}$ is a transition system $\mathit{TS}(\mathit{TA})$. Its states are the pairs $\langle \ell, \nu \rangle$ of a location and a clock valuation with $\nu \models \mathit{Inv}(\ell)$. Its initial states have a location in $\mathit{Loc}_0$ and all clocks at zero. Its actions are $\mathit{Act} \cup \mathbb{R}_{>0}$, and the label of $\langle \ell, \nu \rangle$ is $L(\ell)$. There are two kinds of steps.

<section class="slide">

### Semantics: discrete steps and delay steps

$$
\begin{gathered}
\frac{\ell \xhookrightarrow{g \,:\, a,\, D} \ell' \qquad \nu \models g \qquad \nu[D := 0] \models \mathit{Inv}(\ell')}{\langle \ell, \nu \rangle \xrightarrow{a} \langle \ell', \nu[D := 0] \rangle} \\[2ex]
\frac{d \in \mathbb{R}_{>0} \qquad \nu + d \models \mathit{Inv}(\ell)}{\langle \ell, \nu \rangle \xrightarrow{d} \langle \ell, \nu + d \rangle}
\end{gathered}
$$

- $\nu + d$ adds $d$ to every clock.
- $\nu[D := 0]$ sets the clocks in $D$ to zero and keeps the others.

</section>

A **discrete step** follows an edge whose guard holds, and it is possible only if the state it ends in satisfies the invariant of the target location. A **delay step** lets time pass in a location as far as the invariant allows. Writing a state with the value of $x$ in place of $\nu$, one execution fragment of the watchdog is

$$
\langle \mathit{armed}, 0 \rangle \xrightarrow{30} \langle \mathit{armed}, 30 \rangle \xrightarrow{\mathit{kick}} \langle \mathit{armed}, 0 \rangle \xrightarrow{50} \langle \mathit{armed}, 50 \rangle \xrightarrow{\mathit{expire}} \langle \mathit{tripped}, 50 \rangle.
$$

### Guards permit, invariants force

In the state $\langle \mathit{armed}, 50 \rangle$ no delay step exists, because $50 + d$ violates $x \le 50$ for every $d > 0$. The only ways on are `expire` and `kick`. This is how a timed automaton expresses that something has to happen.

A guard cannot do this. Remove the invariant of `armed` and keep the guard $x \ge 50$ on `expire`. The delay rule then allows $\langle \mathit{armed}, 0 \rangle \xrightarrow{1000} \langle \mathit{armed}, 1000 \rangle$. The edge has been enabled for a long time, and nothing obliges the automaton to take it. That model describes a watchdog that may sleep for ever.

<section class="slide">

### Guards permit, invariants force

| | Guard of an edge | Invariant of a location |
| --- | --- | --- |
| Says | when the edge may be taken | how long time may pass |
| Restricts | discrete steps | delay steps, and entry into the location |
| If it is $\mathit{true}$ | the edge is always enabled | the automaton may stay for ever |

To make a step happen by a deadline, put the deadline in the invariant and enable an edge no later than that.

</section>

### Time divergence, timelock and Zeno behaviour

Forcing progress by stopping time has side effects, and they show in paths that no real system can produce. An infinite path of $\mathit{TS}(\mathit{TA})$ is **time-divergent** when the sum of its delays is infinite, and **time-convergent** otherwise. Real time grows beyond every bound, so only time-divergent paths describe real behaviour, and timed properties are judged on them alone.

A state has a **timelock** when no time-divergent path starts in it. Suppose the invariant $x \le 50$ is copied to `tripped` by mistake. In $\langle \mathit{tripped}, 50 \rangle$ the invariant forbids every delay and there is no edge to take, so time stops. A timelock is always an error of the model. It is dangerous because it hides behaviour: whatever the real system does after that moment is missing from the model, and a property may hold only because the paths that violate it have been cut off.

A path is **Zeno** when it performs infinitely many discrete steps and is still time-convergent. The watchdog has such paths. The task can kick after $\frac{1}{2}$ ms, again after a further $\frac{1}{4}$ ms, then after $\frac{1}{8}$ ms, and so on: infinitely many kicks in less than 1 ms. No processor can do that. The usual cure is a lower bound on the duration of every cycle of the graph. With the guard $x \ge 1$ on `kick`, every discrete step of the watchdog comes at least 1 ms after the previous one, and every path with infinitely many discrete steps is time-divergent.

<section class="slide">

### Time divergence, timelock, Zeno

- A path is **time-divergent** when its delays add up to infinity. Only such paths describe real behaviour.
- A state has a **timelock** when no time-divergent path starts in it. Typical cause: an invariant stops time while no edge is enabled.
- A path is **Zeno** when it takes infinitely many discrete steps in bounded time. Typical cause: a cycle without a minimum duration.

Both are flaws of a model. No implementation can stop time or act infinitely fast.

</section>

## Hybrid automata

In a timed automaton every variable is a clock. A **hybrid automaton** lifts this restriction. Its variables are arbitrary real quantities, and each location has its own differential equation, called its **flow**. The locations stand for the discrete modes of the controller or of the physics, such as a compressor that is on or off.

<section class="slide">

### Hybrid automaton

A hybrid automaton consists of

- finitely many **locations** and real-valued **variables** $x = (x_1, \ldots, x_n)$,
- for every location $\ell$ a **flow** $\dot{x} = f_\ell(x)$ and an **invariant** $\mathit{Inv}(\ell) \subseteq \mathbb{R}^n$,
- **edges** between locations, each with an action, a **guard** $G \subseteq \mathbb{R}^n$ and a **jump** $x := r(x)$,
- a set of initial states.

A state is a pair $\langle \ell, \nu \rangle$ of a location and a valuation $\nu \in \mathit{Inv}(\ell)$.

</section>

The semantics repeats the pattern of timed automata, with the flow in place of the uniform advance of the clocks.

<section class="slide">

### Flows and jumps

- **Flow step** $\langle \ell, \nu \rangle \xrightarrow{d} \langle \ell, \xi(d) \rangle$ for $d > 0$, where $\xi$ solves $\dot{\xi} = f_\ell(\xi)$ with $\xi(0) = \nu$ and stays in $\mathit{Inv}(\ell)$ on all of $[0, d]$.
- **Jump** $\langle \ell, \nu \rangle \xrightarrow{a} \langle \ell', r(\nu) \rangle$ for an edge from $\ell$ to $\ell'$ with action $a$, guard $G$ and jump $r$, if $\nu \in G$ and $r(\nu) \in \mathit{Inv}(\ell')$.

A timed automaton is a special case: every flow is $\dot{x} = 1$, jumps only reset variables to zero, and guards and invariants are clock constraints.

</section>

### A worked example: the cold store

A cold store has one variable, its temperature $\theta$ in °C. Time is measured in minutes. With the compressor off, the store warms towards the ambient 20 °C. With the compressor on, it cools towards $-10$ °C. The thermostat has a tolerance, which the model expresses by guards that open before the invariants close.

<section class="slide">

### Example: a cold store

```mermaid
flowchart LR
  start(( )) --> off
  off(("off<br/>dθ/dt = 0.1 (20 - θ)<br/>θ ≤ 5"))
  on(("on<br/>dθ/dt = 0.1 (-10 - θ)<br/>θ ≥ 2"))
  off -- "θ ≥ 4 : start" --> on
  on -- "θ ≤ 3 : stop" --> off
```

The compressor may start from 4 °C and has to start by 5 °C. It may stop from 3 °C and has to stop by 2 °C. No jump changes $\theta$. The initial state is $\langle \mathit{off}, 2 \rangle$.

</section>

Both flows are linear differential equations. If $\theta_0$ is the temperature on entering a location, their solutions are

$$
\theta(t) = 20 - (20 - \theta_0)\,e^{-0.1t} \ \text{ in } \mathit{off}, \qquad \theta(t) = -10 + (\theta_0 + 10)\,e^{-0.1t} \ \text{ in } \mathit{on}.
$$

Start in $\langle \mathit{off}, 2 \rangle$. The temperature reaches 4 °C after $10 \ln \frac{18}{16} \approx 1.18$ minutes, and from then on `start` is enabled. It reaches 5 °C after $10 \ln \frac{18}{15} \approx 1.82$ minutes. There the invariant ends the flow, and `start` has to be taken. If the compressor starts at 5 °C, the store cools to 3 °C in $10 \ln \frac{15}{13} \approx 1.43$ minutes and to 2 °C in $10 \ln \frac{15}{12} \approx 2.23$ minutes, and `stop` is possible in between. The slowest cycle,

$$
\langle \mathit{off}, 2 \rangle \xrightarrow{1.82} \langle \mathit{off}, 5 \rangle \xrightarrow{\mathit{start}} \langle \mathit{on}, 5 \rangle \xrightarrow{2.23} \langle \mathit{on}, 2 \rangle \xrightarrow{\mathit{stop}} \langle \mathit{off}, 2 \rangle,
$$

takes about 4.05 minutes.

The requirement $2 \le \theta \le 5$ holds in every reachable state. In `off` the temperature rises, the invariant keeps it at or below 5, and it was at 2 or above on entry. In `on` the argument is the mirror image. The proof leans on the invariants, and an invariant is an assumption: it asserts that the compressor reacts by 5 °C. Whether the real controller is fast enough is a question for a more detailed model, or for a test.

## Infinite state spaces and finite abstractions

All three models have infinitely many states, because a state contains real numbers. A delay or a disturbance gives a single state uncountably many successors. The search of Chapter 2 cannot list them, let alone terminate.

The remedy is **abstraction**. Partition the states into finitely many classes and build an abstract transition system whose states are the classes, with a step from class $A$ to class $B$ whenever some state in $A$ has a step to some state in $B$. Every execution of the original system then has a counterpart in the abstraction. If no class that contains a bad state is reachable in the abstraction, no bad state is reachable in the original. The converse can fail. An abstract path may run through classes without any single execution of the original following it. Such a counterexample is called **spurious**.

**Sampling and quantisation.** For a control loop, sampling has already made time discrete. Quantisation does the same for values: the region of interest is cut into a grid of cells, and the inputs are restricted to finitely many values. The abstract successors of a cell are all cells that $f$ can reach from some point of the cell, computed from bounds on $f$. In the drone example with cells of 0.1 m, the cell $[9.6, 9.7)$ leads into $[9.6, 10.05)$, which meets five cells. The result is conservative. A finer grid gives fewer spurious paths, and the number of cells grows exponentially with the dimension $n$.

**Clock regions and zones.** For timed automata an exact finite abstraction exists, because guards and invariants compare clocks with integers only. Two clock valuations are treated as equivalent when they agree on the integer part of every clock, on which clocks have an integer value, and on the order of the fractional parts. Values above the largest constant in the automaton are not told apart. For one clock and the largest constant $c$, the classes are $\{0\}, (0, 1), \{1\}, \ldots, \{c\}, (c, \infty)$. These are $2c + 2$ **clock regions**, 102 for the watchdog. Equivalent valuations satisfy the same constraints and can take matching steps, so the finite graph of locations and regions answers reachability questions exactly. The number of regions grows exponentially with the number of clocks, and tools work with **zones** instead, larger sets of valuations described by bounds on clocks and on their differences.

For hybrid automata no such result holds in general: reachability is undecidable even for simple flows. Tools compute over-approximations of the reachable states, or they bound the time horizon.

<section class="slide">

### Infinite state spaces, finite abstractions

| Model | A state contains | Finite abstraction |
| --- | --- | --- |
| Sampled control loop | $x \in \mathbb{R}^n$ | Grid of cells, conservative |
| Timed automaton | A location and $\nu \in \mathbb{R}_{\ge 0}^{\vert C \vert}$ | Clock regions, exact for reachability |
| Hybrid automaton | A location and $\nu \in \mathbb{R}^n$ | Over-approximation, reachability is undecidable in general |

A conservative abstraction can prove that bad states are unreachable. Its counterexamples may be spurious.

</section>

## Exercises

### Exercise 3.1

A cruise controller reads the speed $v$ of a car, in metres per second, once per second. From one reading to the next the speed follows $v_{k+1} = 0.9\,v_k + u_k$, where the throttle setting $u_k \in \{0, 1, 2, 3\}$ is the control input. There is no disturbance.

1. Give $S$, $\mathit{Act}$ and the transition relation of the corresponding transition system, and compute $\mathit{Post}(20)$.
2. A controller sets $u = 3$ when $v < 20$ and $u = 1$ otherwise. Give the first four states of the execution of the closed loop from $v_0 = 20$.
3. Show that the closed loop never leaves the interval $[19, 21]$ when it starts at $v_0 = 20$.

<details>
<summary>Solution</summary>

1. $S = \mathbb{R}$, $\mathit{Act} = \{0, 1, 2, 3\}$, and $v \xrightarrow{u} v'$ exactly when $v' = 0.9\,v + u$. Since $0.9 \cdot 20 = 18$, we get $\mathit{Post}(20) = \{18, 19, 20, 21\}$.
2. $20 \xrightarrow{1} 19 \xrightarrow{3} 20.1 \xrightarrow{1} 19.09$. The closed loop has no choice left, so this is its only execution.
3. For $v \in [19, 20)$ the next speed is $0.9\,v + 3 \in [20.1, 21)$. For $v \in [20, 21]$ it is $0.9\,v + 1 \in [19, 19.9]$. Both lie in $[19, 21]$. The interval contains the initial state and is closed under steps, so it contains every reachable state.

</details>

### Exercise 3.2

A press may close only while its operator holds down two buttons, one for each hand. The control is modelled by the timed automaton below, with one clock $x$ in milliseconds. The action `press` means that a button goes down, `release` that a button goes up, and `clear` that both buttons are up again. The press closes in the location `run`.

```mermaid
flowchart LR
  start(( )) --> idle
  idle(("idle"))
  one(("one<br/>x ≤ 500"))
  run(("run<br/>x ≤ 800"))
  lock(("lock"))
  idle -- "true : press<br/>x := 0" --> one
  one -- "x < 500 : press<br/>x := 0" --> run
  one -- "x ≥ 500 : late" --> lock
  one -- "true : release" --> idle
  run -- "x ≥ 800 : done" --> lock
  run -- "true : release" --> lock
  lock -- "true : clear" --> idle
```

1. Which state does the automaton reach from its initial state by `press`, a delay of 300, `press` and a delay of 800? Which steps are possible there?
2. Which steps are possible in $\langle \mathit{one}, 500 \rangle$?
3. The press must close only if the second button follows the first within 500 ms. Does this still hold when the invariant of `one` is removed? What does the invariant add?
4. By mistake the invariant of `run` is entered as $x \le 600$. Does any state get a timelock? What is wrong with this model?

<details>
<summary>Solution</summary>

1. $\langle \mathit{idle}, 0 \rangle \xrightarrow{\mathit{press}} \langle \mathit{one}, 0 \rangle \xrightarrow{300} \langle \mathit{one}, 300 \rangle \xrightarrow{\mathit{press}} \langle \mathit{run}, 0 \rangle \xrightarrow{800} \langle \mathit{run}, 800 \rangle$. There no delay is possible, because the invariant ends at $x = 800$. The steps `done` and `release` are possible, and both lead to $\langle \mathit{lock}, 800 \rangle$.
2. Only `late` and `release`. Every delay would violate the invariant, and the second `press` needs $x < 500$.
3. Yes. The only edge into `run` has the guard $x < 500$, and $x$ measures the time since the first press. The guard alone carries the requirement. The invariant adds progress: with it the control stops waiting for the second button after 500 ms at the latest, and without it the automaton may stay in `one` for ever.
4. No. The edge `release` is enabled in every state of `run`, and after it time can pass in `lock` without limit. The error is a different one. The edge `done` needs $x \ge 800$ and can never be taken, so every time-divergent path leaves `run` by `release` within 600 ms. The invariant now forces an action of the operator, which no control can guarantee.

</details>

### Exercise 3.3

A charger keeps a battery between 90 and 100 per cent of its capacity. The charge $q$, in per cent, is the only variable, and time is measured in minutes.

- Location `charge`: flow $\dot{q} = 2$, invariant $q \le 100$.
- Location `rest`: flow $\dot{q} = -0.5$, invariant $q \ge 90$.
- An edge `full` from `charge` to `rest` with the guard $q \ge 100$, and an edge `resume` from `rest` to `charge` with the guard $q \le 95$. Neither changes $q$.

The initial state is $\langle \mathit{charge}, 90 \rangle$.

1. Describe the execution up to the first moment at which `resume` is enabled. When is `resume` forced?
2. Give the shortest and the longest time from one entry into `rest` to the next.
3. The invariant of `rest` is replaced by $\mathit{true}$. Which behaviour becomes possible?

<details>
<summary>Solution</summary>

1. In `charge` the solution is $q(t) = 90 + 2t$, so $\langle \mathit{charge}, 90 \rangle \xrightarrow{5} \langle \mathit{charge}, 100 \rangle$. There the invariant ends the flow, and `full` leads to $\langle \mathit{rest}, 100 \rangle$. In `rest`, $q(t) = 100 - 0.5t$. The edge `resume` is enabled from $q = 95$, which is 10 minutes after entering `rest`, and it is forced at $q = 90$, after 20 minutes.
2. The shortest cycle rests for 10 minutes and charges from 95 to 100 in 2.5 minutes, which gives 12.5 minutes. The longest rests for 20 minutes and charges from 90 to 100 in 5 minutes, which gives 25 minutes.
3. The automaton may stay in `rest` for ever, and $q$ falls below 90 and keeps falling. The guard $q \le 95$ permits `resume` but does not force it. The requirement $q \ge 90$ no longer holds.

</details>

## Summary

- A sampled control loop is a transition system over $\mathbb{R}^n$, with disturbances and open control inputs as nondeterminism.
- A timed automaton adds clocks to a finite graph. Its transition system has delay steps and discrete steps.
- A guard permits a step, and an invariant forces progress. Careless invariants cause timelocks, and cycles without a minimum duration cause Zeno paths.
- A hybrid automaton gives every location its own differential equation.
- The state spaces are infinite. Finite abstractions make them searchable, exactly for timed automata and conservatively otherwise.

## Further reading

- C. Baier and J.-P. Katoen, *Principles of Model Checking*, MIT Press, 2008, Chapter 9, treats timed automata and the region construction in full.
- R. Alur and D. L. Dill, "A theory of timed automata", *Theoretical Computer Science* 126(2), 1994, pp. 183-235, introduces timed automata and clock regions.
- T. A. Henzinger, "The theory of hybrid automata", *Proceedings of the 11th Annual IEEE Symposium on Logic in Computer Science*, 1996, pp. 278-292, defines hybrid automata and surveys what can be decided about them.
- E. A. Lee and S. A. Seshia, *Introduction to Embedded Systems: A Cyber-Physical Systems Approach*, second edition, MIT Press, 2017, Chapters 2 and 4, covers continuous dynamics and hybrid systems.
- P. Tabuada, *Verification and Control of Hybrid Systems: A Symbolic Approach*, Springer, 2009, develops finite abstractions of control systems.
- P. Bouyer, U. Fahrenberg, K. G. Larsen, N. Markey, J. Ouaknine and J. Worrell, "Model Checking Real-Time Systems", in E. M. Clarke, T. A. Henzinger, H. Veith and R. Bloem (eds.), *Handbook of Model Checking*, Springer, 2018, pp. 1001-1046, surveys model checking for real-time systems.
- M. Althoff, G. Frehse and A. Girard, "Set Propagation Techniques for Reachability Analysis", *Annual Review of Control, Robotics, and Autonomous Systems* 4, 2021, pp. 369-395, surveys how tools over-approximate the reachable states of linear, nonlinear and hybrid systems.
