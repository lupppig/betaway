import { apiErrorSchema, type ApiErrorBody } from '@betaway/contracts';
import type { z } from 'zod';

export class ApiError extends Error {
  readonly code: ApiErrorBody['code'] | 'UNAVAILABLE';
  readonly fields: Record<string, string>;

  constructor(body?: ApiErrorBody) {
    super(body?.message ?? 'We could not reach Betaway. Check your connection and try again.');
    this.code = body?.code ?? 'UNAVAILABLE';
    this.fields = body?.fields ?? {};
  }
}

interface ApiRequest<T> {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Parses the response. Leave out when the endpoint returns nothing. */
  schema?: z.ZodType<T>;
}

/** Calls the API from the browser. Every failure is an ApiError with a displayable message. */
export async function apiRequest<T = void>(path: string, request: ApiRequest<T>): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: request.method,
      ...(request.body !== undefined && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request.body),
      }),
    });
  } catch {
    throw new ApiError();
  }

  if (!response.ok) {
    const body = apiErrorSchema.safeParse(await response.json().catch(() => null));
    throw new ApiError(body.data);
  }
  return request.schema ? request.schema.parse(await response.json()) : (undefined as T);
}
