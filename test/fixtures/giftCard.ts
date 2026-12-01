// The gift card that giftCard.qnt describes, written the way one would write it without a model in mind.

export class GiftCard {
  private balance: number;
  private frozen = false;
  private reserved: number | null = null;

  constructor(amount: number) {
    this.balance = amount;
  }

  /** A shop reserves an amount. Throws the reason when the card refuses. */
  reserve(amount: number): void {
    if (this.frozen) throw new Error("frozen");
    if (this.reserved !== null) throw new Error("already-reserved");
    if (amount > this.balance) throw new Error("insufficient");
    this.reserved = amount;
  }

  capture(): void {
    if (this.reserved === null) throw new Error("nothing-reserved");
    this.balance -= this.reserved;
    this.reserved = null;
  }

  release(): void {
    if (this.reserved === null) throw new Error("nothing-reserved");
    this.reserved = null;
  }

  freeze(): void {
    this.frozen = true;
  }

  unfreeze(): void {
    this.frozen = false;
  }

  state(): { balance: number; frozen: boolean; reserved: number | null } {
    return { balance: this.balance, frozen: this.frozen, reserved: this.reserved };
  }
}
