// -*- mode: Bluespec; -*-

/// A fan that anyone in the room can set to a speed. Its action takes a variant as an argument, and a variable holds a
/// variant with a value, so that tests can read both in the counterexamples of TLC.
module fan {
  type Speed = Off | Slow | Fast
  type Setter = Nobody | SetBy(str)

  /// Whether the fan refuses the fast speed. `fanDesign` does, `fanUnlimited` does not.
  const Limited: bool

  /// How fast the fan runs.
  var speed: Speed
  /// Who set the speed last, if anyone.
  var setter: Setter

  action init = all { speed' = Off, setter' = Nobody }

  /// A person sets the speed. A limited fan refuses the fast speed.
  action setSpeed(who: str, s: Speed): bool = all {
    not(Limited and s == Fast),
    speed' = s,
    setter' = SetBy(who),
  }

  action step = {
    nondet who = oneOf(Set("ann", "bob"))
    nondet s = oneOf(Set(Off, Slow, Fast))
    setSpeed(who, s)
  }

  /// The fan never runs fast.
  invariant neverFast = speed != Fast
}

/// The design: the fan refuses the fast speed, so every rule holds.
module fanDesign {
  import fan(Limited = true).*
}

/// A broken variant: the fan runs at any speed.
module fanUnlimited {
  import fan(Limited = false).*
}
