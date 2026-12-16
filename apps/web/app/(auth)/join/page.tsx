import type { Metadata } from 'next';
import { ButtonLink } from '@/components/button-link';
import { TextLink } from '@/components/text-link';
import { FormHeading } from '@/features/accounts/components/form-heading';
import { getAccount } from '@/features/accounts/session';
import { JoinRoom } from '@/features/rooms/components/join-room';
import { getInvitePreview } from '@/features/rooms/data';

export const metadata: Metadata = { title: 'Join a room' };

export default async function JoinPage({ searchParams }: PageProps<'/join'>) {
  const { token } = await searchParams;
  if (typeof token !== 'string' || token === '') {
    return (
      <UnusableInvite problem="This invite link is incomplete. Ask the host to send it again." />
    );
  }
  if (!(await getAccount())) {
    const next = `/join?${new URLSearchParams({ token })}`;
    return (
      <>
        <FormHeading title="Sign in to join this room">
          You were invited to a room on Betaway.
        </FormHeading>
        <ButtonLink href={`/sign-in?${new URLSearchParams({ next })}`}>Sign in</ButtonLink>
        <p className="mt-8 text-muted">
          New to Betaway? <TextLink href="/register">Create an account</TextLink>, confirm your
          email, then open this invite link again.
        </p>
      </>
    );
  }

  const preview = await getInvitePreview(token);
  if ('problem' in preview) return <UnusableInvite problem={preview.problem} />;
  return <JoinRoom token={token} preview={preview} />;
}

function UnusableInvite({ problem }: { problem: string }) {
  return (
    <>
      <FormHeading title="You cannot use this invite">{problem}</FormHeading>
      <TextLink href="/rooms">Go to your rooms</TextLink>
    </>
  );
}
