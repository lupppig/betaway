import { z } from 'zod';

/** An amount in the smallest unit of its currency: kobo for naira. Never a fraction. */
export const amountSchema = z.int();

/** Test money only. Deposits and withdrawals are simulated, and it never mixes with real money. */
export const CURRENCY = 'TEST_NGN';
export const MINOR_UNITS = 100;

/** What a player starts with. */
export const TEST_MONEY_GRANT = 10_000 * MINOR_UNITS;
export const WALLET_PAGE_SIZE = 20;

export const walletEntrySchema = z.object({
  id: z.uuid(),
  kind: z.enum([
    'GRANT',
    'STAKE',
    'RETURN',
    'PRIZE',
    'WINNINGS',
    'DEPOSIT',
    'WITHDRAWAL',
    'WITHDRAWAL_RETURN',
  ]),
  /** Negative when it left the wallet. */
  amount: amountSchema,
  createdAt: z.iso.datetime(),
});

export const walletSchema = z.object({
  currency: z.literal(CURRENCY),
  available: amountSchema,
  /** Held in matches that have not ended and in bets that are not settled. */
  staked: amountSchema,
});

/** Asks for the entries that came before this one, or for the newest. */
export const walletEntriesQuerySchema = z.object({ before: z.uuid().optional() });

export const walletEntryPageSchema = z.object({
  /** Newest first. */
  entries: z.array(walletEntrySchema),
  next: z.uuid().nullable(),
});

export type WalletResponse = z.infer<typeof walletSchema>;
export type WalletEntryResponse = z.infer<typeof walletEntrySchema>;
export type WalletEntriesQuery = z.infer<typeof walletEntriesQuerySchema>;
export type WalletEntryPageResponse = z.infer<typeof walletEntryPageSchema>;
