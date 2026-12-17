import 'server-only';
import {
  profitQuerySchema,
  profitSchema,
  type ProfitPeriod,
  type ProfitResponse,
} from '@betaway/contracts';
import { fetchApi } from '@/lib/api-server';

export async function getProfit(period: ProfitPeriod): Promise<ProfitResponse> {
  const response = await fetchApi(`/profit?period=${period}`);
  if (!response.ok) throw new Error(`Loading the profit failed with ${response.status}`);
  return profitSchema.parse(await response.json());
}

/** The period asked for in the address. An address that was typed wrongly gives the usual one. */
export function readPeriod(
  searchParams: Record<string, string | string[] | undefined>,
): ProfitPeriod {
  return (profitQuerySchema.safeParse(searchParams).data ?? profitQuerySchema.parse({})).period;
}
