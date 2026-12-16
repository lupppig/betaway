'use client';

import { createRoomSchema } from '@betaway/contracts';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { TextField } from '@/components/text-field';
import { useApiForm } from '@/lib/use-api-form';
import { createRoom } from '../api';

export function CreateRoomForm() {
  const router = useRouter();
  const { register, fieldError, isSubmitting, error, submit } = useApiForm({
    schema: createRoomSchema,
    defaultValues: { name: '' },
    async onSubmit(values) {
      const room = await createRoom(values);
      router.push(`/rooms/${room.id}`);
    },
  });

  return (
    <form method="post" noValidate onSubmit={submit} className="space-y-5">
      {error && <Notice tone="error">{error.message}</Notice>}
      <TextField
        label="Room name"
        hint="Everyone you invite sees this name."
        autoComplete="off"
        error={fieldError('name')}
        {...register('name')}
      />
      <Button type="submit" className="w-full" pendingLabel={isSubmitting && 'Opening room…'}>
        Open room
      </Button>
    </form>
  );
}
