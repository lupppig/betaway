import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  cryptoAddressInputSchema,
  simulateCryptoDepositSchema,
  type CryptoAddressInput,
  type CryptoAddressResponse,
  type CryptoAssetsResponse,
  type CryptoDepositResponse,
  type SimulateCryptoDepositInput,
} from '@betaway/contracts';
import { RateLimiter, type RateLimit } from '../../../http/rate-limiter.js';
import { ZodBodyPipe } from '../../../http/zod-body.pipe.js';
import type { Account } from '../../accounts/domain/account.js';
import { CurrentAccount, SessionGuard } from '../../accounts/presentation/session.guard.js';
import { CryptoService } from '../application/crypto.service.js';
import type { CryptoDeposit } from '../domain/crypto.js';
import { CryptoErrorFilter } from './crypto-error.filter.js';

/** Each address request may reach the provider, which limits Betaway's requests. */
const ADDRESSES_PER_USER: RateLimit = { name: 'crypto-address', attempts: 20, windowSeconds: 60 };

@Controller('crypto')
@UseFilters(CryptoErrorFilter)
export class CryptoController {
  constructor(
    @Inject(CryptoService) private readonly crypto: CryptoService,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
  ) {}

  /** Open to visitors, so the wallet page can say which coins are taken before sign-in. */
  @Get('assets')
  assets(): Promise<CryptoAssetsResponse> {
    return this.crypto.assets();
  }

  /** The player's own address for an asset. Asking again returns the same one. */
  @Post('addresses')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionGuard)
  async address(
    @CurrentAccount() { id: userId }: Account,
    @Body(new ZodBodyPipe(cryptoAddressInputSchema)) { asset }: CryptoAddressInput,
  ): Promise<CryptoAddressResponse> {
    await this.limiter.consume(ADDRESSES_PER_USER, userId);
    return this.crypto.address(userId, asset);
  }

  @Get('deposits')
  @UseGuards(SessionGuard)
  async deposits(@CurrentAccount() { id: userId }: Account): Promise<CryptoDepositResponse[]> {
    return (await this.crypto.deposits(userId)).map(toResponse);
  }

  /** Makes a deposit arrive. Refused unless the provider is simulated. */
  @Post('deposits/simulation')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(SessionGuard)
  async simulate(
    @CurrentAccount() { id: userId }: Account,
    @Body(new ZodBodyPipe(simulateCryptoDepositSchema)) input: SimulateCryptoDepositInput,
  ): Promise<void> {
    await this.limiter.consume(ADDRESSES_PER_USER, userId);
    await this.crypto.simulate(userId, input.asset, input.amountUsd, new Date());
  }
}

function toResponse(deposit: CryptoDeposit): CryptoDepositResponse {
  const { id, asset, cryptoAmount, status, credited, txHash, createdAt } = deposit;
  return {
    id,
    asset,
    cryptoAmount,
    status,
    credited: credited === null ? null : Number(credited),
    txHash,
    createdAt: createdAt.toISOString(),
  };
}
