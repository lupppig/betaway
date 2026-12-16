import { HttpException, type HttpStatus } from '@nestjs/common';
import type { ApiErrorBody } from '@betaway/contracts';

/** An error response whose body follows the shared contract. */
export class ApiException extends HttpException {
  constructor(status: HttpStatus, body: ApiErrorBody) {
    super(body, status);
  }
}
