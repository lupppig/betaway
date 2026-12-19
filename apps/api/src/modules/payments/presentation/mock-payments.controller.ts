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
 * Lets players decide how their own simulated payment ends. A payment that a real company
 * handles is refused: its result comes from the company, and a player must never decide it.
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
    const payment = await this.payments.get(id, userId, new Date());
    if (!this.payments.simulates(payment)) throw new PaymentError('PAYMENT_NOT_SIMULATED');
    return toPaymentResponse(await this.payments.settle(id, outcome), true);
  }
}
