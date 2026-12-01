// The code under test: an airlock controller written the way one would write it without a model in mind.
// airlock.qnt is its specification, and airlock.test.mts checks one against the other.

export type Door = "Closed" | "Open";
export type Chamber = "Cabin" | "Vacuum";

export class AirlockController {
  protected innerDoor: Door = "Closed";
  protected outerDoor: Door = "Closed";
  protected pressure: Chamber = "Cabin";

  get inner(): Door {
    return this.innerDoor;
  }

  get outer(): Door {
    return this.outerDoor;
  }

  get chamber(): Chamber {
    return this.pressure;
  }

  /** Each command answers whether it was carried out. A refused command changes nothing. */
  openInner(): boolean {
    if (this.innerDoor === "Open" || this.outerDoor === "Open" || this.pressure !== "Cabin") return false;
    this.innerDoor = "Open";
    return true;
  }

  closeInner(): boolean {
    if (this.innerDoor === "Closed") return false;
    this.innerDoor = "Closed";
    return true;
  }

  openOuter(): boolean {
    if (this.outerDoor === "Open" || this.innerDoor === "Open" || this.pressure !== "Vacuum") return false;
    this.outerDoor = "Open";
    return true;
  }

  closeOuter(): boolean {
    if (this.outerDoor === "Closed") return false;
    this.outerDoor = "Closed";
    return true;
  }

  vent(): boolean {
    if (!this.sealed() || this.pressure === "Vacuum") return false;
    this.pressure = "Vacuum";
    return true;
  }

  fill(): boolean {
    if (!this.sealed() || this.pressure === "Cabin") return false;
    this.pressure = "Cabin";
    return true;
  }

  private sealed(): boolean {
    return this.innerDoor === "Closed" && this.outerDoor === "Closed";
  }
}
