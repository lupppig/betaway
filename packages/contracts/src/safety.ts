import { z } from 'zod';
import { playerSchema } from './accounts.js';

export const REPORT_REASONS = ['ABUSE', 'CHEATING', 'SPAM', 'OTHER'] as const;
export const REPORT_NOTE_MAX = 500;

/** Blocks another player everywhere: no pairing, no taking each other's challenges, no chat. */
export const blockSchema = z.object({ userId: z.uuid() });

/** The players the signed-in user has blocked, by alias. */
export const blockedPlayersSchema = z.array(playerSchema);

export const reportSchema = z.object({
  userId: z.uuid(),
  /** Where it happened, when it was in a room. */
  roomId: z.uuid().optional(),
  reason: z.enum(REPORT_REASONS),
  /** What happened, in the reporter's words. Empty means none. */
  note: z
    .string()
    .trim()
    .max(REPORT_NOTE_MAX, `Use at most ${REPORT_NOTE_MAX} characters`)
    .optional(),
});

/** The part of a report the reporter fills in. */
export const reportFormSchema = reportSchema.pick({ reason: true, note: true });

export type BlockInput = z.infer<typeof blockSchema>;
export type BlockedPlayersResponse = z.infer<typeof blockedPlayersSchema>;
export type ReportInput = z.infer<typeof reportSchema>;
export type ReportFormInput = z.infer<typeof reportFormSchema>;
export type ReportReason = (typeof REPORT_REASONS)[number];
