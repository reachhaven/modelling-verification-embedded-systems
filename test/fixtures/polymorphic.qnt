// -*- mode: Bluespec; -*-

/// A step that calls one action with sets of two types. The action picks an element with a `nondet`, whose type Quint
/// infers as polymorphic, so `quint verify --backend veil --mbt` refuses the model.
module polymorphic {
  /// The ticks so far, modulo three.
  var n: int

  action init = n' = 0

  /// Ticks, and picks one of `choices`, whatever their type.
  action tick(choices) = {
    nondet picked = choices.oneOf()
    n' = (n + 1) % 3
  }

  action step = any { tick(Set(1, 2)), tick(Set("a", "b")) }

  /// The count stays below two, which is false.
  invariant belowTwo = n < 2
}
