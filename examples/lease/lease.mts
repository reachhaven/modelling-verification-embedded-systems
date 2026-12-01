// The code under test: a lease service, a store that honours fencing tokens, and the client a worker runs.
// lease.qnt is its specification, and lease.test.mts checks one against the other.

/** Grants a lease to one worker at a time. Every grant carries the next token. */
export class LeaseService {
  protected current: string | null = null;
  protected granted = 0;
  protected readonly limit: number;

  constructor(limit = Number.POSITIVE_INFINITY) {
    this.limit = limit;
  }

  get holder(): string | null {
    return this.current;
  }

  get grants(): number {
    return this.granted;
  }

  /** The token of the new grant, or null while the lease is taken. */
  acquire(worker: string): number | null {
    if (this.current !== null || this.granted >= this.limit) return null;
    this.current = worker;
    return ++this.granted;
  }

  release(worker: string): void {
    if (this.current === worker) this.current = null;
  }

  /** The lease times out. Nobody tells the worker. */
  expire(): boolean {
    if (this.current === null) return false;
    this.current = null;
    return true;
  }
}

/** Accepts a write only if its token is at least as new as the newest one it has seen. */
export class Store {
  protected newest = 0;

  get token(): number {
    return this.newest;
  }

  write(token: number): boolean {
    if (token < this.newest) return false;
    this.newest = token;
    return true;
  }
}

/** What a worker runs. It remembers the token of its grant and presents it with every write. */
export class Worker {
  protected readonly name: string;
  protected readonly service: LeaseService;
  protected readonly store: Store;
  protected held = 0;

  constructor(name: string, service: LeaseService, store: Store) {
    this.name = name;
    this.service = service;
    this.store = store;
  }

  get token(): number {
    return this.held;
  }

  acquire(): boolean {
    if (this.held > 0) return false;
    this.held = this.service.acquire(this.name) ?? 0;
    return this.held > 0;
  }

  release(): boolean {
    if (this.held === 0) return false;
    this.service.release(this.name);
    this.held = 0;
    return true;
  }

  write(): boolean {
    return this.held > 0 && this.store.write(this.held);
  }
}
