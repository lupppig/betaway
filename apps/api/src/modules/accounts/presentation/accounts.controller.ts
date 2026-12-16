import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Ip,
  Patch,
  Post,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  emailOnlySchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
  verifyEmailSchema,
  type AccountResponse,
  type EmailOnlyInput,
  type RegisterInput,
  type ResetPasswordInput,
  type UpdateProfileInput,
  type VerifyEmailInput,
} from '@betaway/contracts';
import { RateLimiter } from '../../../http/rate-limiter.js';
import { ZodBodyPipe } from '../../../http/zod-body.pipe.js';
import { PasswordRecoveryService } from '../application/password-recovery.service.js';
import { ProfileService } from '../application/profile.service.js';
import { RegistrationService } from '../application/registration.service.js';
import type { Account } from '../domain/account.js';
import { AccountErrorFilter } from './account-error.filter.js';
import { toAccountResponse } from './account.response.js';
import {
  EMAIL_REQUEST_PER_EMAIL,
  EMAIL_REQUEST_PER_IP,
  REGISTER_PER_IP,
  USE_LINK_PER_IP,
} from './rate-limits.js';
import { CurrentAccount, SessionGuard } from './session.guard.js';

@Controller('accounts')
@UseFilters(AccountErrorFilter)
export class AccountsController {
  constructor(
    @Inject(RegistrationService) private readonly registration: RegistrationService,
    @Inject(PasswordRecoveryService) private readonly recovery: PasswordRecoveryService,
    @Inject(ProfileService) private readonly profiles: ProfileService,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
  ) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  async register(
    @Ip() ip: string,
    @Body(new ZodBodyPipe(registerSchema)) input: RegisterInput,
  ): Promise<void> {
    await this.limiter.consume(REGISTER_PER_IP, ip);
    await this.limiter.consume(EMAIL_REQUEST_PER_EMAIL, input.email);
    await this.registration.register(input);
  }

  @Post('verification-requests')
  @HttpCode(HttpStatus.ACCEPTED)
  async requestVerification(
    @Ip() ip: string,
    @Body(new ZodBodyPipe(emailOnlySchema)) { email }: EmailOnlyInput,
  ): Promise<void> {
    await this.limitEmailRequests(ip, email);
    this.registration.requestVerification(email);
  }

  @Post('verifications')
  @HttpCode(HttpStatus.NO_CONTENT)
  async verifyEmail(
    @Ip() ip: string,
    @Body(new ZodBodyPipe(verifyEmailSchema)) { token }: VerifyEmailInput,
  ): Promise<void> {
    await this.limiter.consume(USE_LINK_PER_IP, ip);
    await this.registration.verifyEmail(token);
  }

  @Post('password-reset-requests')
  @HttpCode(HttpStatus.ACCEPTED)
  async requestPasswordReset(
    @Ip() ip: string,
    @Body(new ZodBodyPipe(emailOnlySchema)) { email }: EmailOnlyInput,
  ): Promise<void> {
    await this.limitEmailRequests(ip, email);
    this.recovery.requestReset(email);
  }

  @Post('password-resets')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resetPassword(
    @Ip() ip: string,
    @Body(new ZodBodyPipe(resetPasswordSchema)) input: ResetPasswordInput,
  ): Promise<void> {
    await this.limiter.consume(USE_LINK_PER_IP, ip);
    await this.recovery.resetPassword(input);
  }

  @Get('me')
  @UseGuards(SessionGuard)
  me(@CurrentAccount() account: Account): AccountResponse {
    return toAccountResponse(account);
  }

  @Patch('me')
  @UseGuards(SessionGuard)
  async updateProfile(
    @CurrentAccount() account: Account,
    @Body(new ZodBodyPipe(updateProfileSchema)) input: UpdateProfileInput,
  ): Promise<AccountResponse> {
    return toAccountResponse(await this.profiles.update(account.id, input));
  }

  private async limitEmailRequests(ip: string, email: string): Promise<void> {
    await this.limiter.consume(EMAIL_REQUEST_PER_IP, ip);
    await this.limiter.consume(EMAIL_REQUEST_PER_EMAIL, email);
  }
}
