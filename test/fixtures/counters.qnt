// -*- mode: Bluespec; -*-

/// A counter that stops at its limit.
module counter {
  const Limit: int

  /// The count.
  var count: int

  action init = count' = 0
  action step = if (count < Limit) count' = count + 1 else count' = count

  /// The count never passes the limit.
  invariant withinLimit = count <= Limit
  /// The count reaches the limit.
  observation reachesLimit = count == Limit
  /// The count passes the limit, which it cannot.
  observation passesLimit = count > Limit
}

/// Two counters with different limits that count together.
module pair {
  import counter(Limit = 2) as a
  import counter(Limit = 3) as b

  action init = all { a::init, b::init }
  action step = all { a::step, b::step }

  /// The two counts are equal.
  observation equal = a::count == b::count
}

/// A tick count with one state variable and a rule that breaks.
module ticker {
  /// The ticks so far, modulo three.
  var n: int

  action init = n' = 0
  action step = n' = (n + 1) % 3

  /// The count stays below two, which is false.
  invariant belowTwo = n < 2
  /// The count reaches two.
  observation reachesTwo = n == 2
  /// The count stays below two for ever, which is false.
  temporal alwaysBelowTwo = always(n < 2)
}
