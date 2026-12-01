---
title: "1 · Why verify?"
description: Why tests and simulations cannot establish that a reactive system is correct, what a model, a specification and a verdict are, and how the chapters of the course fit together.
---

An embedded controller runs for years, reacts to inputs that nobody can list in advance, and shares its processor with tasks whose timing shifts from one run to the next. Trying such a system out, however carefully, leaves most of its behaviour unexamined. This chapter explains why, and what it means to verify the system instead. It introduces model checking, the method this course is built on, states what its verdicts are worth, and ends with a map of the chapters that follow.

[Open the slides](../../slides/01-why-verify/) · [Test yourself](../../tests/01-why-verify/)

## Systems that never finish

A sorting routine takes an input, computes, returns a result and stops. Whether it is correct is a question about pairs of input and output. Programs of this kind are called **transformational**.

A **reactive system** has no final result. It stays in a continuing exchange with its environment: it receives a stimulus, responds, and waits for the next one. A lift controller, a network protocol and an engine control unit are reactive. Whether such a system is correct is a question about its whole behaviour over time: what it must never do, and what it must eventually do.

An **embedded system** is a computer built into the device it controls. It is reactive, and three further features make it hard to get right. Several tasks and interrupt routines share the processor. Answers have deadlines. Sensors and actuators tie the software to a physical process that does not wait.

<section class="slide">

### Reactive and embedded systems

- A **transformational** program maps an input to an output and stops.
- A **reactive system** interacts with its environment without end. Its correctness concerns whole behaviours, not final results.
- An **embedded system** is a reactive system inside a device. It is usually
  - concurrent: tasks and interrupts interleave,
  - timed: a late answer is a wrong answer,
  - physical: it senses and drives a process.

</section>

Errors in such systems are expensive, and some have cost lives. Three cases are documented in public reports.

<section class="slide">

### Three documented failures

| Years | System | Cause |
| --- | --- | --- |
| 1985 to 1987 | Therac-25 radiotherapy machine | A race between operator input and beam set-up. Six patients received massive overdoses |
| 1996 | Ariane 5, first flight | An overflow when a 64-bit floating-point value was converted to a 16-bit integer. The rocket was lost after about 40 seconds |
| 1997 | Mars Pathfinder | Priority inversion blocked a high-priority task until a watchdog reset the computer |

</section>

None of the three was a worn-out part. Each was an error in the design that showed only for particular data, a particular order of events or a particular timing. The Therac-25 fault needed an operator who corrected an entry within a few seconds. The Ariane 5 code had flown for years on Ariane 4, whose trajectory kept the converted value small. The Pathfinder team had seen a reset in tests before launch and could not reproduce it.

## Why trying it out is not enough

**Testing** runs the implemented system on chosen inputs and compares what it does with what was expected. **Simulation** does the same with an executable model in place of the implementation, which makes it available before the product exists. Both examine one run at a time, and a reactive system has too many runs for that, for three reasons.

First, input arrives at every step. A controller that reads one of $k$ possible inputs in each cycle has $k^n$ different input sequences of length $n$.

Second, concurrent tasks interleave. The test engineer chooses the inputs but not the interleaving. The scheduler, the arrival of interrupts and the delays on a bus choose it, and they choose differently in the field than on the bench. The same test can pass a thousand times and fail once.

Third, there is no longest run. An error may need more steps than any test lasts.

<section class="slide">

### A test examines one run

Two tasks of $n$ atomic steps each can interleave in

$$
\binom{2n}{n} = \frac{(2n)!}{(n!)^2}
$$

ways: $184\,756$ for $n = 10$. A third task of ten steps raises the number above $5 \cdot 10^{12}$.

- The tester chooses the inputs. The scheduler chooses the interleaving.
- A controller that reads one of $k$ inputs per step has $k^n$ input sequences of length $n$.
- A passed test shows that one run was fine.

</section>

The consequence is an old observation by Dijkstra: testing can show that errors are present, but never that they are absent. A failed test proves an error. A passed test proves that one run was fine.

## Model, specification, verification

Verification replaces "try some runs" by an argument about all runs. An argument needs precise objects to argue about, and there are two.

A **model** is a mathematical description of the behaviours the system can show. In this course a model is a transition system: a set of states and the steps between them, defined in Chapter 2. A model is an **abstraction**. It leaves out detail on purpose, and what it leaves out decides both what can be checked and what the result is worth.

A **requirement** is an expectation in natural language, such as "the barrier never comes down on a car". A **specification**, or **property**, states the same expectation formally, as a set of allowed behaviours. Whether a given behaviour satisfies a specification follows from definitions and does not depend on who reads it. Most properties belong to one of two families. A **safety** property says that something bad never happens. A **liveness** property says that something good eventually happens.

**Verification** establishes that every behaviour of the model is allowed by the specification. **Model checking** does this by an algorithm that explores all reachable states of a finite model, with no proof written by hand.

<section class="slide">

### Model, specification, verification

- A **model** $T$ describes every behaviour the system can show, with irrelevant detail left out.
- A **specification** $\varphi$ states precisely which behaviours are allowed.
- **Verification** establishes that every behaviour of $T$ is allowed by $\varphi$:

$$
T \models \varphi
$$

**Model checking** decides this question by an exhaustive search of the states of $T$.

</section>

## A first example

A barrier at the exit of a car park rises when a driver inserts a ticket and comes down again when a timer expires. The requirement is that the barrier never comes down while a car is below it. A model of the design records two facts: the position of the barrier and whether a car is below it.

<section class="slide">

### A barrier model with a flaw

```mermaid
flowchart LR
  start(( )) --> down
  down(("down"))
  upClear(("up<br/>lane clear"))
  upCar(("up<br/>car below"))
  hit(("coming down<br/>car below"))
  down -- ticket --> upClear
  upClear -- enter --> upCar
  upCar -- leave --> upClear
  upClear -- timeout --> down
  upCar -- timeout --> hit
```

Requirement: the barrier never comes down while a car is below it. The rightmost state violates it.

</section>

An exhaustive search starts in `down` and follows every step. After `ticket`, `enter` and `timeout` it reaches the state in which the barrier comes down on a car, and it reports this sequence. The sequence is a **counterexample**: a concrete behaviour of the model that the specification forbids.

Road tests had not shown the error. Every test driver passed the barrier within two seconds, and the timer runs for eight. The counterexample describes a car that stalls below the barrier, a run nobody had tried.

The repair is to lower the barrier only when the timer has expired and the induction loop in the lane reports no car. In the model the `timeout` step out of "up, car below" disappears, the forbidden state becomes unreachable, and the search reports that the property holds.

## The model-checking workflow

<section class="slide">

### The model-checking workflow

```mermaid
flowchart TD
  sys["System or design"] -- "modelling" --> model["Model"]
  req["Requirements"] -- "formalising" --> spec["Specification"]
  model --> mc["Model checker<br/>exhaustive search"]
  spec --> mc
  mc -- "no violation" --> yes["Property holds<br/>for the model"]
  mc -- "violation" --> cex["Counterexample"]
  cex -- "replay, diagnose" --> fix["Repair the design,<br/>the model or the property"]
```

After every repair the check runs again.

</section>

The barrier example went through every stage of the method.

1. **Modelling.** Describe the design as a transition system and decide what to leave out.
2. **Formalising.** Turn each requirement into a property over the facts the model records.
3. **Checking.** The model checker explores the model exhaustively. It answers that the property holds, or it returns a counterexample, or it runs out of memory or time.
4. **Analysing.** Replay the counterexample and find its cause.

A counterexample has one of three causes, and each calls for a different repair. The design may be wrong, as with the barrier. Then the system is fixed, and the model with it. The model may be wrong: it allows a behaviour that the real system cannot show, such as two cars side by side in a lane that fits one. Then the model is refined. Or the property may say more than the requirement means. "The barrier is down whenever no car is below it" fails as soon as the barrier rises for a waiting driver, and here the property needs correcting.

## What a pass means

When the checker reports that a property holds, it has proved a statement about the model. How much this says about the product depends on four things the checker cannot see.

<section class="slide">

### What a pass means

"The property holds" means: every behaviour of **this model** satisfies **this property**, within **the bounds checked**.

It does not mean that

- the product is correct, because the product may differ from the model,
- larger configurations are correct,
- other requirements hold,
- the property was meaningful, because it may hold for an empty reason.

</section>

**The model.** The verdict for the repaired barrier rests on assumptions built into the model: the induction loop always reports correctly, and one car is in the lane at a time. If the real loop misses a motorcycle, the barrier can still come down on it, and the verdict remains true of the model.

**The bounds.** A model checker explores a finite model. Numbers of tasks, buffer sizes and value ranges are fixed to small values, and the result holds for those values. A protocol checked with three participants may fail with four.

**The properties.** Only the stated properties were examined. A design that never raises the barrier also never lowers it onto a car.

**Vacuity.** A property can hold for an empty reason. "Whenever a car is below it, the barrier is up" holds in a model in which no car can ever enter. A simple guard is to ask the checker for a behaviour one expects to exist. The property "no car is ever below the barrier" should fail, and its counterexample shows that the interesting states are reachable.

An honest verification report therefore names the model, its bounds and assumptions, and the properties checked.

## Strengths and limits

<section class="slide">

### Strengths and limits of model checking

| Strength | Limit |
| --- | --- |
| Covers every behaviour of the model | State-space explosion: $n$ Boolean variables give up to $2^n$ states |
| Runs without manual proof | Verifies a model, not the product |
| Returns a counterexample | Needs a finite model, or a finite abstraction |
| Works on a design before code exists | Checks only the stated properties |

</section>

The main strength is coverage. Within the model nothing is left to chance, and a rare interleaving counts as much as a common one. The search needs no proof ideas from its user, it works on a design before any code or hardware exists, and a counterexample tells the engineer what to fix.

The main limit is the **state-space explosion**. A model with $n$ Boolean variables has up to $2^n$ states. For $n = 100$ that is about $1.3 \cdot 10^{30}$, more than any machine can store. Compact encodings and reduction techniques move this limit by many orders of magnitude, but they do not remove it.

Models therefore have to stay small, and that turns the second limit, **model fidelity**, into a matter of skill. A model that allows more behaviour than the system errs on the safe side: it may raise false alarms, but a pass still covers the system. A model that omits behaviour the system has can pass while the system fails.

## Verification, testing and simulation together

<section class="slide">

### Three techniques, three jobs

| Technique | Examines | Typical result |
| --- | --- | --- |
| Testing | Selected runs of the implementation | Failures of the built product, including compiler, hardware and timing |
| Simulation | Selected runs of a model | Early, quantitative insight into typical behaviour |
| Model checking | All runs of a model | A proof for the model, or a counterexample |

</section>

The three techniques answer different questions, and a serious project uses all of them. Model checking finds design errors in control logic and concurrency early, when they are cheap to fix. It says nothing about whether the code implements the model. Testing covers that gap and everything else the model left out: the compiler, the hardware, the real timing. The two connect well, because every behaviour of the model, counterexamples included, can be replayed as a test against the implementation. Simulation is fast and handles detailed models with continuous dynamics. It shows how the system behaves in typical scenarios, and it helps to validate a model before the model is used for proofs.

## A map of the course

<section class="slide">

### Map of the course

| Part | Chapters |
| --- | --- |
| Models | 2 Transition systems, 3 Time and continuous dynamics |
| Properties | 4 Linear-time properties, 5 Regular safety properties, 8 Linear temporal logic |
| Algorithms | 6 Büchi automata, 7 Automata-based model checking |
| Outlook | 9 CTL, real time and synthesis |
| Practice | Lab: verify TypeScript with Quint and TLC |

</section>

Chapter 2 defines transition systems and shows how programs, circuits and concurrent components become one. Chapter 3 adds time and physical quantities. Chapter 4 says what a property is, namely a set of observable behaviours, and separates safety from liveness. Chapter 5 treats the safety properties whose violations a finite automaton can detect. Chapter 6 introduces Büchi automata, which read infinite words and are needed for liveness. Chapter 7 combines model and automaton into the model-checking algorithm. Chapter 8 introduces linear temporal logic, the notation in which properties are written in practice.

Chapter 9 looks beyond these: at CTL, a logic that speaks about the branching of behaviours, at model checking with real time, and at synthesis, which constructs a controller from a specification where verification checks a given one. The lab applies the method to software. A workflow is modelled in the Quint specification language and checked with the TLC model checker, and the traces of the model are replayed against TypeScript code.

## Exercises

### Exercise 1.1

Two tasks run on one processor. Each executes a fixed sequence of $n$ atomic steps, and the scheduler may switch between the tasks after every step.

1. How many interleavings are there? Evaluate the number for $n = 4$ and for $n = 10$.
2. For $n = 10$ an error shows in exactly one interleaving. A test rig runs the two tasks 10,000 times. Each run picks one interleaving uniformly at random, independently of the other runs. What is the probability that the error is never seen?
3. A model of the two tasks records only how many steps each task has completed. How many states does it have? Compare with part 1.

<details>
<summary>Solution</summary>

1. An interleaving is a sequence of $2n$ steps in which $n$ positions belong to the first task. There are $\binom{2n}{n}$ ways to choose them: $\binom{8}{4} = 70$ and $\binom{20}{10} = 184\,756$.
2. One run misses the error with probability $1 - \frac{1}{184\,756}$, so all runs miss it with probability $\left(1 - \frac{1}{184\,756}\right)^{10\,000} \approx e^{-0.054} \approx 0.95$. The campaign overlooks the error in about 95 of 100 cases. A real scheduler is not uniform. It favours a few interleavings, and the rare ones are seen even less often.
3. Each task has completed between $0$ and $n$ steps, which gives $(n + 1)^2$ states, or $121$ for $n = 10$. All $184\,756$ interleavings are paths through these $121$ states. A search that visits every state once has covered every interleaving without listing them. If the tasks share data, a state also contains the data values and the number grows, but the argument stays the same: many interleavings pass through the same states.

</details>

### Exercise 1.2

A team models the arbitration protocol of a field bus and reports: "Model with 3 nodes and a message queue of capacity 2 per node. Property: no two nodes transmit at the same time. Result: holds, 48,212 states explored." Which of the following claims does the report justify?

1. In the model with 3 nodes and queues of capacity 2, two nodes never transmit together.
2. The protocol excludes simultaneous transmission for any number of nodes.
3. The firmware that implements the protocol never transmits simultaneously on a bus with 3 nodes.
4. Every node that wants to transmit eventually does.

<details>
<summary>Solution</summary>

Only claim 1.

Claim 2 goes beyond the bounds. An error that needs four participants cannot show in a model with three.

Claim 3 is about the firmware, and the checker never saw the firmware. The claim follows only as far as the code is known to behave like the model, which needs separate evidence such as reviews and tests that replay behaviours of the model.

Claim 4 is a liveness property, and it was not checked. A protocol in which no node ever transmits satisfies the property of the report.

</details>

### Exercise 1.3

The repaired barrier model is developed further. For each event decide what has to change: the design, the model or the property.

1. The model now includes the time the barrier needs to come down. The checker finds the behaviour `ticket`, `timeout`, `enter`: a car drives in below the moving barrier.
2. A counterexample contains two `enter` steps with no `leave` between them. The lane below the barrier has room for one car.
3. The property "the barrier is down whenever no car is below it" fails with the behaviour `ticket`.
4. After a clean-up of the model the checker reports that every property holds and that it explored one state.

<details>
<summary>Solution</summary>

1. The design. A late driver is a real situation, and the controller has to handle it, for example by reversing the barrier when the loop detects a car.
2. The model. It allows a behaviour that the physical lane excludes. The `enter` step must be disabled while a car is below the barrier.
3. The property. The barrier has to be up before a car can pass, so the property forbids correct behaviour. The requirement was that the barrier does not come down on a car.
4. The model. With one reachable state the barrier never leaves `down`, most likely because the `ticket` step was lost. The properties hold for an empty reason: nothing ever happens. A check that a car can reach the state "up, car below" would have exposed the mistake.

</details>

### Exercise 1.4

Name the technique that suits each question best: testing, simulation or model checking.

1. Can two tasks that each acquire the same two locks block each other under some schedule?
2. Does the interrupt routine on the target microcontroller finish within 200 microseconds?
3. How far does the temperature of an oven overshoot its set point for a typical load?
4. Can a retry protocol with three participants deliver a message twice?

<details>
<summary>Solution</summary>

1. Model checking. The question concerns all schedules, and a model that records the position of each task and the owner of each lock is small.
2. Testing, in the form of measurements on the target. The answer depends on the compiled code and the hardware, which an abstract model does not contain.
3. Simulation. The question is quantitative and concerns typical behaviour of continuous dynamics.
4. Model checking. The control logic has few states and many interleavings, and a counterexample shows the exact sequence of losses and retries.

</details>

## Summary

- Reactive and embedded systems are judged on their whole behaviour over time, for all inputs, interleavings and timings.
- Testing and simulation examine selected runs. They can show errors, not their absence.
- Verification needs a model and a formal specification. Model checking decides by exhaustive search whether every behaviour of the model satisfies the specification, and it returns a counterexample when one does not.
- A pass is a statement about the model, within its bounds and assumptions, for the properties that were checked.
- State-space explosion and model fidelity are the limits of the method. Testing and simulation cover what the model leaves out.

## Further reading

- C. Baier and J.-P. Katoen, *Principles of Model Checking*, MIT Press, 2008, Chapter 1, describes the model-checking process with its strengths and weaknesses.
- N. G. Leveson and C. S. Turner, "An investigation of the Therac-25 accidents", *Computer* 26(7), 1993, pp. 18-41.
- J. L. Lions et al., *Ariane 5 Flight 501 Failure: Report by the Inquiry Board*, European Space Agency, Paris, 1996.
- E. A. Lee and S. A. Seshia, *Introduction to Embedded Systems: A Cyber-Physical Systems Approach*, second edition, MIT Press, 2017. Chapter 12 treats priority inversion, the fault behind the Mars Pathfinder resets.
- C. Newcombe, T. Rath, F. Zhang, B. Munteanu, M. Brooker and M. Deardeuff, "How Amazon Web Services Uses Formal Methods", *Communications of the ACM* 58(4), 2015, pp. 66-73, reports how engineers specified the designs of distributed services in TLA+ and checked them with TLC.
- M. H. ter Beek, R. Chapman, R. Cleaveland et al., "Formal Methods in Industry", *Formal Aspects of Computing* 37(1), 2024, article 7, surveys industrial applications of formal methods across many domains, with accounts from practitioners.
