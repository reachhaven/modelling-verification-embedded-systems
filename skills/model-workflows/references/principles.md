# Modelling principles

The ideas behind the workflow, in the order in which a model raises them. The open course at <https://reachhaven.github.io/modelling-verification-embedded-systems/> treats each in depth.

## A model is a transition system

A model fixes the states a system can be in, the steps between them, where it starts, and which facts about a state are observable. A property is a statement about the sequences of observable facts the system can produce. Everything else follows from this.

- Choose the observable facts from the rule. "The doors are never open together" needs both doors in the state and nothing about who pressed the button.
- A state must hold everything the next step depends on. If a retry behaves differently from a first attempt, the attempt count is state.
- A rule about the past ("a release only after an approval") becomes a rule about states once the state remembers the relevant part of the past. Add a variable that exists only for the rule, and keep it out of the comparison with the code.

## Steps are as large as the code makes them

A model step is one indivisible change. If the code reads, awaits and then writes, another actor can act between the read and the write, and the model needs two steps. Merging them hides exactly the interleavings that lose an update. Split at every transaction boundary, awaited call and message. A step may be merged only where a lock, a transaction or a compare-and-set truly rules out interference, and the model should say which.

## Nondeterminism is how a model says "any of these"

Use it for three things: the order in which independent actors act, what the environment does (an input, a timeout, a lost or late message, a crash), and details the model leaves out. A model checker tries every choice. If a behaviour is possible in production and the model has no action for it, the check says nothing about it.

## Model inputs in every state

A user can press any button at any time, and a client can call any endpoint in any state. Make each input an action that is always possible and is either carried out or refused. The interesting bugs are inputs arriving in a state that nobody expected.

## Safety, reachability, liveness

- A **safety** property says something bad never happens. It is refuted by a finite sequence of steps, and an invariant is its simplest form.
- **Reachability** says something good can happen. Pair every safety property with one: a system that does nothing is perfectly safe.
- A **liveness** property says something good eventually happens. It is refuted only by an infinite behaviour: a loop in which the good thing never comes. Reachability does not imply liveness. "A path to completion exists" is weaker than "every run completes".

## Fairness is an assumption, so write it down

Most liveness properties are false without an assumption about scheduling: a model may let a timeout wait for ever. Weak fairness for an action says that it is not ignored for ever while it stays possible. Strong fairness says the same for an action that becomes possible again and again. State the assumption inside the property, and be able to name what in the real system justifies it (a timer, a retry job, a queue that drains).

## Keep the model small on purpose

The number of states grows as the product of the components and of the values of each variable. Two participants and three attempts usually show every ordering bug that two hundred would. Bound the model by constants, state the bounds in the report, and say why larger values add nothing new or why you could not check them.

## Time

If only the order of events matters, model a timeout as an action that may happen once it is possible, with no clock. If durations matter ("the lease times out before the worker's write reaches the store"), model the relation between the two durations as a constant with the cases that can occur, and check each. Reach for a timed-automata tool only when the property itself is about quantities of time.

## The model and the code are two descriptions of one thing

A passing check is about the model. Three things connect it to the code: names taken from the code, a replay test that drives the real code through the model's traces, and a record of which code the model describes and when that was last confirmed. When a counterexample appears, replay it against the code before believing either side.
