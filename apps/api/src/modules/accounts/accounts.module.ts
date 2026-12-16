import { Module } from '@nestjs/common';
import { RateLimiter } from '../../http/rate-limiter.js';
import { AccountMailer } from './application/account-mailer.js';
import { AccountRepository } from './application/account.repository.js';
import { PasswordHasher } from './application/password-hasher.js';
import { PasswordRecoveryService } from './application/password-recovery.service.js';
import { ProfileService } from './application/profile.service.js';
import { RegistrationService } from './application/registration.service.js';
import { SessionService } from './application/session.service.js';
import { Argon2PasswordHasher } from './infrastructure/argon2-password-hasher.js';
import { PrismaAccountRepository } from './infrastructure/prisma-account.repository.js';
import { AccountsController } from './presentation/accounts.controller.js';
import { SessionCookie } from './presentation/session-cookie.js';
import { SessionsController } from './presentation/sessions.controller.js';

@Module({
  controllers: [AccountsController, SessionsController],
  providers: [
    { provide: AccountRepository, useClass: PrismaAccountRepository },
    { provide: PasswordHasher, useClass: Argon2PasswordHasher },
    AccountMailer,
    PasswordRecoveryService,
    ProfileService,
    RateLimiter,
    RegistrationService,
    SessionCookie,
    SessionService,
  ],
  // SessionGuard needs SessionCookie and SessionService wherever it is used.
  exports: [ProfileService, RateLimiter, SessionCookie, SessionService],
})
export class AccountsModule {}
