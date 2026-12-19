import { createHmac } from 'node:crypto';

/** A new event of each series starts this often. */
export const SLOT_MS = 2 * 60_000;

/** Numbers from 0 up to 1. Each depends only on the seed, the scope and its name. */
export const chances = (seed: string, scope: string) => (name: string) =>
  createHmac('sha256', seed).update(`${scope} ${name}`).digest().readUInt32BE() / 2 ** 32;

/** Tells seeds apart without giving one away. */
export const seedId = (seed: string) =>
  createHmac('sha256', seed).update('id').digest('hex').slice(0, 8);
