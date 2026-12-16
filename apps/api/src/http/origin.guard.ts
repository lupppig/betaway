import {
  HttpStatus,
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import { ENV, type Env } from '../config/env.js';
import { ApiException } from './api-exception.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF protection, in addition to SameSite cookies. Browsers always send Origin on
 * cross-site writes. Clients that send none are not browsers acting for a victim.
 */
@Injectable()
export class OriginGuard implements CanActivate {
  constructor(@Inject(ENV) private readonly env: Env) {}

  canActivate(context: ExecutionContext): boolean {
    // SocketAdapter checks the origin once, when a WebSocket connects.
    if (context.getType() !== 'http') return true;
    const { method, headers } = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(method) || !headers.origin || headers.origin === this.env.WEB_ORIGIN) {
      return true;
    }
    throw new ApiException(HttpStatus.FORBIDDEN, {
      code: 'UNTRUSTED_ORIGIN',
      message: 'This request came from an unrecognised site.',
    });
  }
}
