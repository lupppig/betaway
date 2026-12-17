import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Query,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  walletEntriesQuerySchema,
  type WalletEntriesQuery,
  type WalletEntryPageResponse,
  type WalletResponse,
} from '@betaway/contracts';
import { ZodBodyPipe } from '../../../http/zod-body.pipe.js';
import type { Account } from '../../accounts/domain/account.js';
import { CurrentAccount, SessionGuard } from '../../accounts/presentation/session.guard.js';
import { WalletService } from '../application/wallet.service.js';
import { WalletErrorFilter } from './wallet-error.filter.js';

@Controller('wallet')
@UseGuards(SessionGuard)
@UseFilters(WalletErrorFilter)
export class WalletController {
  constructor(@Inject(WalletService) private readonly wallet: WalletService) {}

  @Get()
  get(@CurrentAccount() { id }: Account): Promise<WalletResponse> {
    return this.wallet.get(id);
  }

  @Get('entries')
  entries(
    @CurrentAccount() { id }: Account,
    @Query(new ZodBodyPipe(walletEntriesQuerySchema)) { before }: WalletEntriesQuery,
  ): Promise<WalletEntryPageResponse> {
    return this.wallet.entries(id, before);
  }

  @Post('top-ups')
  @HttpCode(HttpStatus.OK)
  topUp(@CurrentAccount() { id }: Account): Promise<WalletResponse> {
    return this.wallet.topUp(id);
  }
}
