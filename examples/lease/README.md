# Lease with fencing tokens

A second example with more to it than the airlock: several actors, a failure the actors cannot see, a rule that needs a history variable, and a promise about the future.

A lease service grants a lease to one worker at a time and may let it time out without telling the worker. A worker that still believes it holds the lease can write after another worker took over. The store defends itself with fencing tokens: every grant carries a larger token, and the store refuses a write whose token is smaller than one it has already accepted.

| File | What it is |
| --- | --- |
| `lease.qnt` | The model: four commands, two rules, two reachability checks, two temporal properties, and a broken variant whose store ignores tokens. |
| `lease.mts` | The code under test: `LeaseService`, `Store` and `Worker`. |
| `lease.test.mts` | Checks the design (224 states), shows the broken variant overwriting in five steps, shows that the liveness promise needs the assumption that leases expire, replays 2,000 traces against the classes, and shows a store without the token check being caught. |

The test needs Node.js 22.18 or later, and its three model-checking tests need Java 21 or later. How to run it depends on where the files are.

- In a project that installed `@reachhaven/mves-check`, copy the example out of the package and run it from the root of your project: `cp -r node_modules/@reachhaven/mves-check/examples/lease models/lease`, then `node --test models/lease/lease.test.mts`.
- In a clone of this repository, build the package first, because the test imports it by name: run `npm ci` and `npm run build:kit`, then `node --test examples/lease/lease.test.mts`.

## What the model allows

The model has 224 states. The chart shows them through two questions only: who holds the lease, and does a worker that no longer holds it still carry a token. Writes do not change either answer and are not drawn.

<!-- mves:begin chart -->
```mermaid
stateDiagram-v2
    s0: Lease free
    s1: Held by a
    s2: Held by a, a stale token is out
    s3: Held by b
    s4: Held by b, a stale token is out
    s5: Lease free, a stale token is out
    [*] --> s0
    s1 --> s5: expire
    s1 --> s0: release
    s2 --> s5: expire, release
    s2 --> s1: release
    s3 --> s5: expire
    s3 --> s0: release
    s4 --> s5: expire, release
    s4 --> s3: release
    s0 --> s1: acquire
    s0 --> s3: acquire
    s5 --> s2: acquire
    s5 --> s4: acquire
    s5 --> s0: release
```
<!-- mves:end chart -->

<!-- mves:begin transitions -->
| From | Action | To |
| --- | --- | --- |
| Held by a | expire | Lease free, a stale token is out |
| Held by a | release | Lease free |
| Held by a, a stale token is out | expire | Lease free, a stale token is out |
| Held by a, a stale token is out | release | Held by a |
| Held by a, a stale token is out | release | Lease free, a stale token is out |
| Held by b | expire | Lease free, a stale token is out |
| Held by b | release | Lease free |
| Held by b, a stale token is out | expire | Lease free, a stale token is out |
| Held by b, a stale token is out | release | Held by b |
| Held by b, a stale token is out | release | Lease free, a stale token is out |
| Lease free | acquire | Held by a |
| Lease free | acquire | Held by b |
| Lease free, a stale token is out | acquire | Held by a, a stale token is out |
| Lease free, a stale token is out | acquire | Held by b, a stale token is out |
| Lease free, a stale token is out | release | Lease free |
<!-- mves:end transitions -->
