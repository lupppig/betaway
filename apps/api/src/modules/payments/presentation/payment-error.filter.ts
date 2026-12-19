import { Catch, HttpStatus, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { ApiErrorBody } from '@betaway/contracts';
import type { Response } from 'express';
import { PaymentError, type PaymentErrorCode } from '../domain/payment-error.js';

const RESPONSES: Record<PaymentErrorCode, { status: HttpStatus; message: string }> = {
  PAYMENT_NOT_FOUND: { status: HttpStatus.NOT_FOUND, message: 'This payment does not exist.' },
  PAYMENT_ID_USED: {
    status: HttpStatus.CONFLICT,
    message: 'This payment was already started with other details. Start a new one.',
  },
  PAYMENT_NOT_SIMULATED: {
    status: HttpStatus.CONFLICT,
    message: 'Paystack handles this payment, so its result comes from Paystack.',
  },
};

@Catch(PaymentError)
export class PaymentErrorFilter implements ExceptionFilter<PaymentError> {
  catch(error: PaymentError, host: ArgumentsHost): void {
    const { status, message } = RESPONSES[error.code];
    const response = host.switchToHttp().getResponse<Response>();
    response.status(status).json({ code: error.code, message } satisfies ApiErrorBody);
  }
}
