// -*- mode: Bluespec; -*-

/// Shops hold an amount on a card, one hold at a time. The module breaks its own rule, so that tests can show that
/// walks, stored walks and charts do not depend on whether the invariants hold.
module holds {
  type Hold = Free | Held(int)

  /// The hold on the card, if any.
  var hold: Hold
  /// The amounts held so far.
  var seen: Set[int]
  /// Whether each shop has held an amount.
  var shops: str -> bool

  action init = all { hold' = Free, seen' = Set(), shops' = Set("a", "b").mapBy(_ => false) }

  /// A shop holds an amount while nothing is held.
  action reserve(shop: str, amount: int): bool = all {
    hold == Free,
    hold' = Held(amount),
    seen' = seen.union(Set(amount)),
    shops' = shops.set(shop, true),
  }

  /// The hold is released.
  action release = all { hold != Free, hold' = Free, seen' = seen, shops' = shops }

  action step = any {
    nondet shop = oneOf(Set("a", "b"))
    nondet amount = oneOf(Set(1, 2))
    reserve(shop, amount),
    release,
  }

  /// Only amounts of 1 are ever held, which is false: a shop can hold 2 in the first step.
  invariant onlyOnes = seen.subseteq(Set(1))
}
