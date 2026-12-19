'use client';

import { REPORT_NOTE_MAX, reportFormSchema, type ReportReason } from '@betaway/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { TextField } from '@/components/text-field';
import { useAction } from '@/lib/use-action';
import { useApiForm } from '@/lib/use-api-form';
import { blockPlayer, reportPlayer } from '../api';

const REASONS: { value: ReportReason; label: string }[] = [
  { value: 'ABUSE', label: 'Abuse or threats' },
  { value: 'CHEATING', label: 'Cheating or collusion' },
  { value: 'SPAM', label: 'Spam or scams' },
  { value: 'OTHER', label: 'Something else' },
];

interface PlayerSafetyProps {
  player: { id: string; name: string };
  /** The room it happened in, if any, for whoever reviews the report. */
  roomId?: string;
}

/** Block or report another player. Both ask first, because both affect a real person. */
export function PlayerSafety({ player, roomId }: PlayerSafetyProps) {
  const [open, setOpen] = useState<'block' | 'report' | null>(null);
  const [reported, setReported] = useState(false);

  return (
    <div className="mt-3">
      {open === null && (
        <div className="flex flex-wrap gap-x-4">
          <button
            type="button"
            onClick={() => setOpen('block')}
            aria-label={`Block ${player.name}`}
            className="min-h-11 cursor-pointer text-sm text-muted underline-offset-4 hover:text-ink hover:underline"
          >
            Block
          </button>
          {!reported && (
            <button
              type="button"
              onClick={() => setOpen('report')}
              aria-label={`Report ${player.name}`}
              className="min-h-11 cursor-pointer text-sm text-muted underline-offset-4 hover:text-ink hover:underline"
            >
              Report
            </button>
          )}
        </div>
      )}
      {reported && open === null && (
        <Notice tone="success">Report sent. Only Betaway sees it, not {player.name}.</Notice>
      )}
      {open === 'block' && <BlockConfirm player={player} onCancel={() => setOpen(null)} />}
      {open === 'report' && (
        <ReportForm
          player={player}
          roomId={roomId}
          onCancel={() => setOpen(null)}
          onSent={() => {
            setReported(true);
            setOpen(null);
          }}
        />
      )}
    </div>
  );
}

function BlockConfirm({
  player,
  onCancel,
}: {
  player: PlayerSafetyProps['player'];
  onCancel: () => void;
}) {
  const router = useRouter();
  const block = useAction(async () => {
    await blockPlayer({ userId: player.id });
    router.refresh();
  });
  return (
    <div className="space-y-4">
      <p role="alert">
        Block {player.name}? You stop seeing their chat, and the lobby never pairs the two of you.
        You can unblock them on your account page.
      </p>
      {block.error && <Notice tone="error">{block.error.message}</Notice>}
      <div className="flex flex-wrap gap-3">
        <Button
          variant="danger"
          autoFocus
          pendingLabel={block.pending && 'Blocking…'}
          onClick={block.run}
        >
          Block {player.name}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

interface ReportFormProps extends PlayerSafetyProps {
  onCancel: () => void;
  onSent: () => void;
}

function ReportForm({ player, roomId, onCancel, onSent }: ReportFormProps) {
  const { register, fieldError, isSubmitting, error, submit } = useApiForm({
    schema: reportFormSchema,
    defaultValues: { reason: 'ABUSE', note: '' },
    async onSubmit(values) {
      await reportPlayer({ ...values, userId: player.id, roomId });
      onSent();
    },
  });
  return (
    <form method="post" noValidate onSubmit={submit} className="space-y-4">
      {error && <Notice tone="error">{error.message}</Notice>}
      <fieldset>
        <legend className="font-medium">Report {player.name} for</legend>
        <div className="mt-2 space-y-1">
          {REASONS.map(({ value, label }) => (
            <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3">
              <input type="radio" value={value} className="size-5" {...register('reason')} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <TextField
        label="What happened (optional)"
        hint={`At most ${REPORT_NOTE_MAX} characters. Betaway sees the report; ${player.name} does not.`}
        maxLength={REPORT_NOTE_MAX}
        error={fieldError('note')}
        {...register('note')}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" pendingLabel={isSubmitting && 'Sending…'}>
          Send report
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
