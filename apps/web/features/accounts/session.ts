import 'server-only';
import { accountSchema, type AccountResponse } from '@betaway/contracts';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { fetchApi } from '@/lib/api-server';

/** The signed-in account, or null. Asks the API once per page render. */
export const getAccount = cache(async (): Promise<AccountResponse | null> => {
  if ((await cookies()).size === 0) return null;

  const response = await fetchApi('/accounts/me');
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(`Loading the account failed with ${response.status}`);
  return accountSchema.parse(await response.json());
});

/** For pages that need a signed-in user. */
export async function requireAccount(): Promise<AccountResponse> {
  return (await getAccount()) ?? redirect('/sign-in');
}

/** For pages that make no sense once signed in. */
export async function redirectIfSignedIn(destination = '/home'): Promise<void> {
  if (await getAccount()) redirect(destination);
}
