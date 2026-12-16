export abstract class PasswordHasher {
  abstract hash(password: string): Promise<string>;
  /** With no hash, does equal work and returns false, so timing does not reveal accounts. */
  abstract verify(hash: string | null, password: string): Promise<boolean>;
}
