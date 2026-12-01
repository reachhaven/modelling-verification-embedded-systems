// -*- mode: Bluespec; -*-

/// A lease on a shared store, with fencing tokens.
///
/// A lease service grants the lease to one worker at a time and may let it time out without telling the worker.
/// A worker that still believes it holds the lease can therefore write after another worker took over.
/// The store defends itself: every grant carries a larger token, and the store refuses a write whose token is
/// smaller than one it has already accepted.
module lease {
  type Holder = Nobody | HeldBy(str)
  type Outcome = Accepted | Refused

  const Workers: Set[str]
  /// Whether the store compares tokens. The design does. `leaseNoFencing` switches it off.
  const Fencing: bool
  /// The service grants the lease at most this many times, which keeps the model finite.
  const MaxGrants: int

  /// Who holds the lease according to the service.
  var holder: Holder
  /// How many times the lease was granted. Grant number n carries the token n.
  var grants: int
  /// The token each worker believes it holds, 0 for none.
  var token: str -> int
  /// The token of the newest write the store accepted, 0 before the first write.
  var stored: int
  /// Whether the store ever accepted a write with a smaller token than one it had accepted before.
  var overwritten: bool
  /// What the last command was answered with.
  var last: Outcome

  val vars = (holder, grants, token, stored, overwritten, last)

  action init = all {
    holder' = Nobody,
    grants' = 0,
    token' = Workers.mapBy(_ => 0),
    stored' = 0,
    overwritten' = false,
    last' = Accepted,
  }

  // A refused command changes nothing but the answer.
  action refuse = all {
    holder' = holder, grants' = grants, token' = token, stored' = stored, overwritten' = overwritten, last' = Refused,
  }

  /// A worker asks for the lease. It gets the lease when the lease is free and the worker holds no token.
  action acquire(w: str): bool =
    if (holder == Nobody and token.get(w) == 0 and grants < MaxGrants)
      all {
        holder' = HeldBy(w),
        grants' = grants + 1,
        token' = token.set(w, grants + 1),
        stored' = stored,
        overwritten' = overwritten,
        last' = Accepted,
      }
    else refuse

  /// A worker gives its token back. The lease becomes free if that worker still held it.
  action release(w: str): bool =
    if (token.get(w) > 0)
      all {
        holder' = if (holder == HeldBy(w)) Nobody else holder,
        grants' = grants,
        token' = token.set(w, 0),
        stored' = stored,
        overwritten' = overwritten,
        last' = Accepted,
      }
    else refuse

  /// The lease times out at the service. The worker is not told and keeps its token.
  action expire =
    if (holder != Nobody)
      all { holder' = Nobody, grants' = grants, token' = token, stored' = stored, overwritten' = overwritten, last' = Accepted }
    else refuse

  /// A worker that believes it holds the lease writes to the store and presents its token.
  action write(w: str): bool =
    if (token.get(w) > 0 and (not(Fencing) or token.get(w) >= stored))
      all {
        holder' = holder,
        grants' = grants,
        token' = token,
        stored' = token.get(w),
        overwritten' = (overwritten or token.get(w) < stored),
        last' = Accepted,
      }
    else refuse

  action step = any {
    nondet w = oneOf(Workers)
    any { acquire(w), release(w), write(w) },
    expire,
  }

  /// The store never replaces a newer holder's write by an older holder's write.
  invariant noStaleOverwrite = not(overwritten)

  /// Tokens come from grants: the store never holds a token the service has not handed out.
  invariant storedTokenWasGranted = stored <= grants and grants <= MaxGrants

  /// A worker that lost the lease can still hold a token: the situation fencing exists for.
  observation aStaleTokenExists = Workers.exists(w => token.get(w) > 0 and holder != HeldBy(w))

  /// A worker can hold a token older than the newest write. Its next write is the one the store must refuse.
  observation aTokenIsOutdated = Workers.exists(w => token.get(w) > 0 and token.get(w) < stored)

  /// The lease does not stay taken for ever. Without an assumption about the service this is false.
  temporal leaseIsFreedAgain = always(eventually(holder == Nobody))

  /// The same promise under the assumption that a held lease does time out.
  temporal leaseIsFreedAgainIfLeasesExpire = weakFair(expire, vars) implies always(eventually(holder == Nobody))
}

/// The design: two workers, fencing on.
module leaseDesign {
  import lease(Workers = Set("a", "b"), Fencing = true, MaxGrants = 3).*
}

/// A broken variant: the store accepts any write.
module leaseNoFencing {
  import lease(Workers = Set("a", "b"), Fencing = false, MaxGrants = 3).*
}
