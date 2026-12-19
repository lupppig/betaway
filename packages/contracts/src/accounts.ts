import { z } from 'zod';

// The database enforces the same email and username formats with check constraints.
const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'Enter a shorter email address')
  .pipe(z.email('Enter a valid email address'));

const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,20}$/, 'Use 3 to 20 letters, numbers or underscores');

const newPassword = z
  .string()
  .min(12, 'Use at least 12 characters')
  .max(128, 'Use at most 128 characters');

const token = z.string().min(1).max(128);

export const registerSchema = z.object({ email, username, password: newPassword });
export const signInSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password').max(128, 'Use at most 128 characters'),
});
export const emailOnlySchema = z.object({ email });
export const verifyEmailSchema = z.object({ token });
export const resetPasswordSchema = z.object({ token, password: newPassword });
export const updateProfileSchema = z.object({
  /** An empty name clears it, and the username is shown instead. */
  displayName: z.string().trim().max(50, 'Use at most 50 characters'),
});

/**
 * Another player, as the viewer may see them. `name` is their alias, or their display name or
 * username in a room where they chose to show it. Usernames never reach other players otherwise.
 */
export const playerSchema = z.object({ id: z.uuid(), name: z.string() });

/** The signed-in user's own account. Not for showing to other users: it has an email. */
export const accountSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  username: z.string(),
  displayName: z.string().nullable(),
  /** What other players see, unless the user shows their name in a room. */
  alias: z.string(),
  createdAt: z.iso.datetime(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type SignInInput = z.infer<typeof signInSchema>;
export type EmailOnlyInput = z.infer<typeof emailOnlySchema>;
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type AccountResponse = z.infer<typeof accountSchema>;
