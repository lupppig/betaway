export type ReportReason = 'ABUSE' | 'CHEATING' | 'SPAM' | 'OTHER';

export interface NewReport {
  reporterId: string;
  reportedId: string;
  roomId: string | null;
  reason: ReportReason;
  note: string | null;
}
