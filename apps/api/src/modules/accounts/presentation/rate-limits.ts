import type { RateLimit } from '../../../http/rate-limiter.js';

const MINUTES = 60;
const HOURS = 60 * MINUTES;

// IP limits are generous because offices and mobile networks share addresses.
export const SIGN_IN_PER_IP: RateLimit = {
  name: 'sign-in-ip',
  attempts: 50,
  windowSeconds: 15 * MINUTES,
};
export const SIGN_IN_PER_EMAIL_AND_IP: RateLimit = {
  name: 'sign-in-email-ip',
  attempts: 10,
  windowSeconds: 15 * MINUTES,
};
/** Slows guessing spread over many addresses. High, so it is hard to lock someone out. */
export const SIGN_IN_PER_EMAIL: RateLimit = {
  name: 'sign-in-email',
  attempts: 100,
  windowSeconds: HOURS,
};
export const REGISTER_PER_IP: RateLimit = {
  name: 'register-ip',
  attempts: 20,
  windowSeconds: HOURS,
};
export const EMAIL_REQUEST_PER_IP: RateLimit = {
  name: 'email-request-ip',
  attempts: 20,
  windowSeconds: HOURS,
};
/** Stops anyone flooding an inbox. Applies whether or not the address has an account. */
export const EMAIL_REQUEST_PER_EMAIL: RateLimit = {
  name: 'email-request-email',
  attempts: 10,
  windowSeconds: HOURS,
};
export const USE_LINK_PER_IP: RateLimit = {
  name: 'use-link-ip',
  attempts: 50,
  windowSeconds: 15 * MINUTES,
};
