---
title: "Test 1 · Why verify?"
description: Eight questions on testing, models, specifications and what a verdict of a model checker is worth.
---

Each question has one correct answer. Pick an answer to see whether it is right, and open the explanation when you want the reasoning. The questions refer to [Chapter 1](../../script/01-why-verify/).

<quiz-score></quiz-score>

<quiz-question answer="2">

A concurrent controller passes all 5,000 cases of its test suite. What does this establish?

1. The controller is correct for the tested inputs under every schedule
2. The 5,000 runs that were executed showed no failure
3. The controller contains no error that a test could find

<details>
<summary>Explanation</summary>

A test run fixes the inputs, and the scheduler fixes one interleaving for it. The same inputs can fail under another interleaving, so the first answer claims too much. The suite says something about the runs that happened and nothing about the others.

</details>

</quiz-question>

<quiz-question answer="1">

Why is "for every input the output is right" not a suitable notion of correctness for a lift controller?

1. The controller has no final output. What matters is how its responses unfold over time for an unending stream of calls
2. The controller has too many inputs to list them
3. The controller is implemented in hardware and software together

<details>
<summary>Explanation</summary>

A lift controller is reactive. It never returns a result and stops, so there is no input-output pair to judge. Its requirements speak about behaviour over time, such as "the car never moves with an open door" and "every call is eventually served". The number of inputs is a difficulty for testing, but it is not what makes the notion unsuitable.

</details>

</quiz-question>

<quiz-question answer="3">

A model checker reports that mutual exclusion holds for a model of a protocol with three processes. Which statement is justified?

1. The protocol guarantees mutual exclusion for any number of processes
2. The implementation of the protocol guarantees mutual exclusion for three processes
3. In the model with three processes, no reachable state violates mutual exclusion

<details>
<summary>Explanation</summary>

A pass is a statement about the model within the bounds checked. A fourth process may bring behaviour that three cannot show, and the implementation may deviate from the model. Both further claims need further evidence.

</details>

</quiz-question>

<quiz-question answer="1">

A counterexample for a heating controller contains a step in which the room temperature jumps from 18 °C to 60 °C within one control cycle. The engineers confirm that the room cannot heat that fast. What is the right reaction?

1. Refine the model so that the temperature changes by a bounded amount per step, and check again
2. Set the counterexample aside and report that the property holds
3. Weaken the property until the checker accepts the model

<details>
<summary>Explanation</summary>

The counterexample is an artefact of a model that allows more than the system can do, so the model is what needs repair. Setting it aside is not enough: other, real violations may exist, and only a new run on the refined model shows whether the property holds. The property was not at fault.

</details>

</quiz-question>

<quiz-question answer="2">

A model consists of 40 Boolean variables and nothing else. How many states can it have at most?

1. $40^2 = 1600$
2. $2^{40}$, about $10^{12}$
3. $2 \cdot 40 = 80$

<details>
<summary>Explanation</summary>

A state assigns one of two values to each variable, and the choices are independent, so the numbers multiply: $2 \cdot 2 \cdots 2 = 2^{40}$. Each added variable doubles the bound. This growth is the state-space explosion.

</details>

</quiz-question>

<quiz-question answer="3">

The property "every request is eventually granted" is reported to hold. Later it turns out that no state with a pending request is reachable in the model. What is the pass worth?

1. It proves that requests are granted, because the checker examined every reachable state
2. It is an error of the model checker
3. It is correct but vacuous, and it says nothing about how requests are handled

<details>
<summary>Explanation</summary>

A statement about every request is true when there are no requests. The checker did its job on the model it was given. The mistake lies in the model, which cannot issue a request, and a check that a request state is reachable would have revealed it.

</details>

</quiz-question>

<quiz-question answer="1">

Which question is answered better by a test on the real device than by model checking?

1. Whether the interrupt routine, compiled for the target processor, finishes within 200 microseconds
2. Whether two tasks that each acquire the same two locks can block each other under some schedule
3. Whether a retry protocol can deliver a message twice

<details>
<summary>Explanation</summary>

The running time of compiled code depends on the compiler and the hardware, which an abstract model leaves out. The other two questions concern all interleavings of a small piece of control logic. That is where exhaustive search is strong and testing is weak.

</details>

</quiz-question>

<quiz-question answer="2">

Two tasks of ten steps each have 184,756 interleavings. A model that records only how far each task has got is checked completely after visiting 121 states. How is that possible?

1. The checker examines a random sample of the interleavings
2. Many interleavings pass through the same states, and each state is explored once
3. The checker skips interleavings that differ only in their timing

<details>
<summary>Explanation</summary>

Each task has completed between 0 and 10 steps, so there are $11 \cdot 11 = 121$ states. Every interleaving is a path through them. Once a state has been explored, it does not matter along which of the many paths the search arrived there. Nothing is sampled or skipped.

</details>

</quiz-question>
