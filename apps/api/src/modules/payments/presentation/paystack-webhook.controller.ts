import {
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  UnauthorizedException,
  type RawBodyRequest,
} from '@nestjs/common';
import type { Request } from 'express';
import { PaymentProvider } from '../application/payment-provider.js';
import { PaymentsService } from '../application/payments.service.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Paystack reports here when a payment changes. Only the signature is trusted: Betaway then asks
 * Paystack for the payment itself. Paystack retries anything but a 200.
 */
@Controller('payments/paystack/webhooks')
export class PaystackWebhookController {
  constructor(
    @Inject(PaymentProvider) private readonly provider: PaymentProvider,
    @Inject(PaymentsService) private readonly payments: PaymentsService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async receive(
    @Req() request: RawBodyRequest<Request>,
    @Headers('x-paystack-signature') signature: string | undefined,
  ): Promise<void> {
    const webhook = request.rawBody ? this.provider.readWebhook(request.rawBody, signature) : null;
    if (!webhook) throw new UnauthorizedException();
    if (webhook.paymentId && UUID.test(webhook.paymentId)) {
      await this.payments.notified(webhook.paymentId, new Date());
    }
  }
}
