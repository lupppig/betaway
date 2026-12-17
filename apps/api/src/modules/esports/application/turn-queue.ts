/**
 * Lets work on the same key run one at a time in this process. The database lock already
 * makes bets on one event happen in turn, but a bet that waits for it holds a connection, and
 * a rush of bets would leave none for anyone else. Waiting here costs nothing.
 */
export class TurnQueue {
  private readonly last = new Map<string, Promise<unknown>>();

  async run<T>(key: string, work: () => Promise<T>): Promise<T> {
    const before = this.last.get(key) ?? Promise.resolve();
    const result = before.then(work, work);
    this.last.set(key, result);
    try {
      return await result;
    } finally {
      if (this.last.get(key) === result) this.last.delete(key);
    }
  }
}
