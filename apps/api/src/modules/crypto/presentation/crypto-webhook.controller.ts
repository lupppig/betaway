import {
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  Post,
  Req,
  UnauthorizedException,
  type RawBodyRequest,
} from '@nestjs/common';
import type { Request } from 'express';
import { CryptoService } from '../application/crypto.service.js';

/**
 * The crypto provider reports deposits here, at its own name, such as /crypto/webhooks/breet.
 * Anything but a 2xx makes it send the report again later, so a failure here loses nothing.
 */
@Controller('crypto/webhooks')
export class CryptoWebhookController {
  constructor(@Inject(CryptoService) private readonly crypto: CryptoService) {}

  @Post(':provider')
  @HttpCode(HttpStatus.OK)
  async receive(
    @Param('provider') provider: string,
    @Req() request: RawBodyRequest<Request>,
  ): Promise<void> {
    if (provider !== this.crypto.providerName) throw new NotFoundException();
    const genuine =
      request.rawBody !== undefined &&
      (await this.crypto.webhook(request.headers, request.rawBody, new Date()));
    if (!genuine) throw new UnauthorizedException();
  }
}
