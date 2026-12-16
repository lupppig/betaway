/** Lets application code save changes to several modules together, or none of them. */
export abstract class UnitOfWork {
  /**
   * Every repository call made inside `work` joins one transaction, which rolls back if
   * `work` throws. Contact other systems, such as LiveKit or clients, only after it ends.
   */
  abstract transaction<T>(work: () => Promise<T>): Promise<T>;
}
