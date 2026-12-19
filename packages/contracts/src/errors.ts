import { z } from 'zod';

export const errorCodeSchema = z.enum([
  'VALIDATION_FAILED',
  'UNAUTHENTICATED',
  'INVALID_CREDENTIALS',
  'EMAIL_NOT_VERIFIED',
  'USERNAME_TAKEN',
  'INVALID_OR_EXPIRED_LINK',
  'UNTRUSTED_ORIGIN',
  'RATE_LIMITED',
  'ROOM_NOT_FOUND',
  'ROOM_FULL',
  'INVITE_INVALID',
  'HOST_ONLY',
  'HOST_CANNOT_LEAVE',
  'MEDIA_UNAVAILABLE',
  'MEMBER_NOT_FOUND',
  'REMOVED_FROM_ROOM',
  'MATCH_NOT_FOUND',
  'MATCH_ALREADY_OPEN',
  'MATCH_CHANGED',
  'CHALLENGE_TAKEN',
  'NOT_ENOUGH_PLAYERS',
  'OPPONENT_NOT_IN_ROOM',
  'NOT_YOUR_TURN',
  'ALREADY_PLAYED',
  'WRONG_GAME',
  'ILLEGAL_MOVE',
  'OPENER_ONLY',
  'PLAYER_IN_MATCH',
  'MATCH_IN_PROGRESS',
  'INSUFFICIENT_FUNDS',
  'PAYMENT_NOT_FOUND',
  'PAYMENT_ID_USED',
  'PAYMENT_NOT_SIMULATED',
  'NOT_YOUR_MESSAGE',
  'MESSAGE_ID_USED',
  'PLAYER_BLOCKED',
  'CANNOT_BLOCK_SELF',
  'PLAYER_NOT_FOUND',
  'EVENT_NOT_FOUND',
  'MARKET_NOT_FOUND',
  'MARKET_CLOSED',
  'ODDS_CHANGED',
  'OWN_OFFER',
  'BET_NOT_FOUND',
  'NOTHING_TO_CANCEL',
]);

/** Body of every expected error response. `fields` maps a field name to its problem. */
export const apiErrorSchema = z.object({
  code: errorCodeSchema,
  message: z.string(),
  fields: z.record(z.string(), z.string()).optional(),
});

export type ErrorCode = z.infer<typeof errorCodeSchema>;
export type ApiErrorBody = z.infer<typeof apiErrorSchema>;
