import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  simulatePaymentSchema,
  type PaymentResponse,
  type SimulatePaymentInput,
} from '@betaway/contracts';
import { UuidPipe } from '../../../http/uuid.pipe.js';
import { ZodBodyPipe } from '../../../http/zod-body.pipe.js';
import type { Account } from '../../accounts/domain/account.js';
import { CurrentAccount, SessionGuard } from '../../accounts/presentation/session.guard.js';
import { PaymentsService } from '../application/payments.service.js';
import { PaymentError } from '../domain/payment-error.js';
import { PaymentErrorFilter } from './payment-error.filter.js';
import { toPaymentResponse } from './payment.response.js';

/**
 * Lets players decide how their own simulated payment ends. Delete this together with
 * MockPaymentProvider. A real provider reports results through a signed webhook instead, and
 * a player must never be able to do it.
 */
@Controller('payments/:id/simulation')
@UseGuards(SessionGuard)
@UseFilters(PaymentErrorFilter)
export class MockPaymentsController {
  constructor(@Inject(PaymentsService) private readonly payments: PaymentsService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async simulate(
    @CurrentAccount() { id: userId }: Account,
    @Param('id', new UuidPipe(() => new PaymentError('PAYMENT_NOT_FOUND'))) id: string,
    @Body(new ZodBodyPipe(simulatePaymentSchema)) { outcome }: SimulatePaymentInput,
  ): Promise<PaymentResponse> {
    // Throws unless the payment is theirs.
    await this.payments.get(id, userId);
    return toPaymentResponse(await this.payments.settle(id, outcome));
  }
}
