import type { BlockInput, ReportInput } from '@betaway/contracts';
import { apiRequest } from '@/lib/api-client';

export const blockPlayer = (body: BlockInput): Promise<void> =>
  apiRequest('/blocks', { method: 'POST', body });

export const unblockPlayer = (userId: string): Promise<void> =>
  apiRequest(`/blocks/${userId}`, { method: 'DELETE' });

export const reportPlayer = (body: ReportInput): Promise<void> =>
  apiRequest('/reports', { method: 'POST', body });
