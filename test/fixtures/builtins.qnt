// -*- mode: Bluespec; -*-

/// A small model that uses the four built-ins Quint 0.35.0-haven.4 defines for Apalache and TLC: `allListsUpTo`,
/// `getOnlyElement`, `foldr` and `q::debug`.
module builtins {
  /// A list of up to one element from `{1, 2}`.
  var xs: List[int]

  action init = xs' = []

  action step = {
    nondet l = Set(1, 2).allListsUpTo(1).oneOf()
    xs' = q::debug("xs", l)
  }

  /// Every reachable list has at most one element, and the built-ins give their expected values.
  invariant builtinsHold = and {
    xs.length() <= 1,
    Set(1).getOnlyElement() == 1,
    Set(Set(1), Set(2)).map(getOnlyElement) == Set(1, 2),
    [1, 2, 3].foldr(0, (e, acc) => e - acc) == 2,
    [1, 2, 3].foldr([], (e, acc) => acc.append(e)) == [3, 2, 1],
  }

  /// The list `[2]` is reachable.
  observation reachesTwo = xs == [2]
}
