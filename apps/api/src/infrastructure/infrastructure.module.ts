import { Global, Module } from '@nestjs/common';
import { DatabaseService } from './database/database.service.js';
import { UnitOfWork } from './database/unit-of-work.js';
import { Mailer } from './mail/mailer.js';
import { SmtpMailer } from './mail/smtp-mailer.js';
import { RedisService } from './redis/redis.service.js';

@Global()
@Module({
  providers: [
    DatabaseService,
    { provide: UnitOfWork, useExisting: DatabaseService },
    RedisService,
    { provide: Mailer, useClass: SmtpMailer },
  ],
  exports: [DatabaseService, UnitOfWork, RedisService, Mailer],
})
export class InfrastructureModule {}
