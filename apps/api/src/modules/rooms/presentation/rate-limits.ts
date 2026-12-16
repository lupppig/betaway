import type { RateLimit } from '../../../http/rate-limiter.js';

const MINUTES = 60;

export const CREATE_ROOM_PER_USER: RateLimit = {
  name: 'create-room-user',
  attempts: 20,
  windowSeconds: 60 * MINUTES,
};
export const USE_INVITE_PER_USER: RateLimit = {
  name: 'use-invite-user',
  attempts: 60,
  windowSeconds: 15 * MINUTES,
};
/** Each request also calls the media server. High enough for someone with a poor connection. */
export const JOIN_CALL_PER_USER: RateLimit = {
  name: 'join-call-user',
  attempts: 60,
  windowSeconds: 5 * MINUTES,
};
