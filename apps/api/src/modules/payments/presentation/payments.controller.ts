import { Body, Controller, Get, Inject, Param, Post, UseFilters, UseGuards } from '@nestjs/common';
import {
  createPaymentSchema,
  type CreatePaymentInput,
  type PaymentResponse,
  type StartedPaymentResponse,
} from '@betaway/contracts';
import { RateLimiter, type RateLimit } from '../../../http/rate-limiter.js';
import { UuidPipe } from '../../../http/uuid.pipe.js';
import { ZodBodyPipe } from '../../../http/zod-body.pipe.js';
import type { Account } from '../../accounts/domain/account.js';
import { CurrentAccount, SessionGuard } from '../../accounts/presentation/session.guard.js';
import { WalletErrorFilter } from '../../wallet/presentation/wallet-error.filter.js';
import { PaymentsService } from '../application/payments.service.js';
import { PaymentError } from '../domain/payment-error.js';
import { PaymentErrorFilter } from './payment-error.filter.js';
import { toPaymentResponse } from './payment.response.js';

const START_PER_USER: RateLimit = { name: 'payment-user', attempts: 20, windowSeconds: 60 };

@Controller('payments')
@UseGuards(SessionGuard)
@UseFilters(PaymentErrorFilter, WalletErrorFilter)
export class PaymentsController {
  constructor(
    @Inject(PaymentsService) private readonly payments: PaymentsService,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
  ) {}

  @Post()
  async start(
    @CurrentAccount() { id: userId }: Account,
    @Body(new ZodBodyPipe(createPaymentSchema)) input: CreatePaymentInput,
  ): Promise<StartedPaymentResponse> {
    await this.limiter.consume(START_PER_USER, userId);
    const { payment, checkoutUrl } = await this.payments.start(userId, input);
    return { payment: toPaymentResponse(payment), checkoutUrl };
  }

  /** The payments that still wait for a result. */
  @Get('pending')
  async pending(@CurrentAccount() { id: userId }: Account): Promise<PaymentResponse[]> {
    return (await this.payments.pending(userId)).map(toPaymentResponse);
  }

  @Get(':id')
  async get(
    @CurrentAccount() { id: userId }: Account,
    @Param('id', new UuidPipe(() => new PaymentError('PAYMENT_NOT_FOUND'))) id: string,
  ): Promise<PaymentResponse> {
    return toPaymentResponse(await this.payments.get(id, userId));
  }
}
