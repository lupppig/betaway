'use client';

import { updateProfileSchema, type AccountResponse } from '@betaway/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { TextField } from '@/components/text-field';
import { useApiForm } from '@/lib/use-api-form';
import { updateProfile } from '../api';

export function ProfileForm({ account }: { account: AccountResponse }) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const { register, fieldError, isSubmitting, error, submit } = useApiForm({
    schema: updateProfileSchema,
    defaultValues: { displayName: account.displayName ?? '' },
    async onSubmit(values) {
      setSaved(false);
      await updateProfile(values);
      setSaved(true);
      router.refresh();
    },
  });

  return (
    <form method="post" noValidate onSubmit={submit} className="max-w-md space-y-5">
      {error && <Notice tone="error">{error.message}</Notice>}
      <TextField
        label="Display name"
        hint={`Shown only in rooms where you choose to show your name. Leave empty to use your username, ${account.username}.`}
        autoComplete="nickname"
        error={fieldError('displayName')}
        {...register('displayName', { onChange: () => setSaved(false) })}
      />
      <Button type="submit" pendingLabel={isSubmitting && 'Saving…'}>
        Save display name
      </Button>
      {saved && <Notice tone="success">Display name saved.</Notice>}
    </form>
  );
}
