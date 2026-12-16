import {
  accountSchema,
  type AccountResponse,
  type EmailOnlyInput,
  type RegisterInput,
  type ResetPasswordInput,
  type SignInInput,
  type UpdateProfileInput,
  type VerifyEmailInput,
} from '@betaway/contracts';
import { apiRequest } from '@/lib/api-client';

export const register = (body: RegisterInput): Promise<void> =>
  apiRequest('/accounts', { method: 'POST', body });

export const requestVerification = (body: EmailOnlyInput): Promise<void> =>
  apiRequest('/accounts/verification-requests', { method: 'POST', body });

export const verifyEmail = (body: VerifyEmailInput): Promise<void> =>
  apiRequest('/accounts/verifications', { method: 'POST', body });

export const requestPasswordReset = (body: EmailOnlyInput): Promise<void> =>
  apiRequest('/accounts/password-reset-requests', { method: 'POST', body });

export const resetPassword = (body: ResetPasswordInput): Promise<void> =>
  apiRequest('/accounts/password-resets', { method: 'POST', body });

export const signIn = (body: SignInInput): Promise<AccountResponse> =>
  apiRequest('/sessions', { method: 'POST', body, schema: accountSchema });

export const signOut = (): Promise<void> => apiRequest('/sessions/current', { method: 'DELETE' });

export const updateProfile = (body: UpdateProfileInput): Promise<AccountResponse> =>
  apiRequest('/accounts/me', { method: 'PATCH', body, schema: accountSchema });
