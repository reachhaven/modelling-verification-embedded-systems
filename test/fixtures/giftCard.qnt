// -*- mode: Bluespec; -*-

/// A gift card: a balance, at most one reservation held by a shop, and a freeze switch for support staff.
/// Every command can be sent in every state. The card carries it out or refuses it with a reason.
/// This is the gift card of the skill's conformance notes. test/giftCard.test.ts checks the numbers they give.
module giftCard {
  /// The reservation a shop holds on the card, if any.
  type Hold = Free | Held(int)

  /// The balance of a new card.
  const Initial: int
  /// The amounts a shop may try to reserve.
  const Amounts: Set[int]

  /// What the card holds for the customer.
  var balance: int
  /// Whether support staff froze the card.
  var frozen: bool
  /// The reservation, if any.
  var reserved: Hold
  /// The answer to the last command: "ok", or the reason it was refused, which the code throws as the error message.
  var last: str
  /// Only for the rule that a frozen card keeps its balance: whether a step changed the balance of a frozen card.
  var movedWhileFrozen: bool

  action init = all {
    balance' = Initial,
    frozen' = false,
    reserved' = Free,
    last' = "ok",
    movedWhileFrozen' = false,
  }

  // A refused command changes nothing but the answer.
  action refuse(reason: str): bool = all {
    balance' = balance,
    frozen' = frozen,
    reserved' = reserved,
    last' = reason,
    movedWhileFrozen' = movedWhileFrozen,
  }

  /// A shop reserves an amount. Refused on a frozen card, while another reservation is held, and above the balance.
  action reserve(amount: int): bool =
    if (frozen) refuse("frozen")
    else if (reserved != Free) refuse("already-reserved")
    else if (amount > balance) refuse("insufficient")
    else all {
      balance' = balance,
      frozen' = frozen,
      reserved' = Held(amount),
      last' = "ok",
      movedWhileFrozen' = movedWhileFrozen,
    }

  /// The shop captures its reservation: the amount leaves the balance. Like the code, it does not look at the freeze.
  action capture =
    match reserved {
      | Free => refuse("nothing-reserved")
      | Held(amount) => all {
        balance' = balance - amount,
        frozen' = frozen,
        reserved' = Free,
        last' = "ok",
        movedWhileFrozen' = (movedWhileFrozen or (frozen and amount != 0)),
      }
    }

  /// The shop releases its reservation: the balance stays as it was.
  action release =
    match reserved {
      | Free => refuse("nothing-reserved")
      | Held(_) => all {
        balance' = balance,
        frozen' = frozen,
        reserved' = Free,
        last' = "ok",
        movedWhileFrozen' = movedWhileFrozen,
      }
    }

  /// Support staff freeze the card. Freezing a frozen card changes nothing.
  action freeze = all {
    balance' = balance,
    frozen' = true,
    reserved' = reserved,
    last' = "ok",
    movedWhileFrozen' = movedWhileFrozen,
  }

  /// Support staff unfreeze the card. Unfreezing a card that is not frozen changes nothing.
  action unfreeze = all {
    balance' = balance,
    frozen' = false,
    reserved' = reserved,
    last' = "ok",
    movedWhileFrozen' = movedWhileFrozen,
  }

  action step = any {
    nondet amount = oneOf(Amounts)
    reserve(amount),
    capture,
    release,
    freeze,
    unfreeze,
  }

  /// The steps of `step` at other odds, for random walks: a reservation of 1 is three times as likely as one of 2.
  action walk = any {
    nondet amount = oneOf(Amounts)
    reserve(amount),
    { nondet amount = oneOf(Set(1)) reserve(amount) },
    capture,
    release,
    freeze,
    unfreeze,
  }

  /// The same odds with fixed amounts. These reservations make no pick, so they reach a driver without `amount`.
  action walkWithFixedAmounts = any { reserve(1), reserve(1), reserve(1), reserve(2), capture, release, freeze, unfreeze }

  /// The balance never goes below zero.
  invariant balanceNeverNegative = balance >= 0

  /// A reservation is never more than the balance.
  invariant reservationWithinBalance = match reserved {
    | Free => true
    | Held(amount) => amount <= balance
  }

  /// While a card is frozen its balance does not change. The code breaks this rule: `capture` ignores the freeze.
  invariant frozenCardKeepsItsBalance = not(movedWhileFrozen)

  /// A shop can capture a reservation: the rules do not hold merely because nothing ever moves.
  observation balanceCanFall = balance < Initial

  /// A card can be spent to zero.
  observation cardCanBeEmptied = balance == 0

  /// Support staff can freeze a card.
  observation cardCanBeFrozen = frozen

  /// The card does refuse commands.
  observation aCommandIsRefused = last != "ok"
}

/// The card as `giftCard.ts` implements it: a balance of 2, and reservations of 1 or 2.
module giftCardDesign {
  import giftCard(Initial = 2, Amounts = Set(1, 2)).*
}
