import { Global, Module } from '@nestjs/common';
import { DatabaseService } from './database/database.service.js';
import { Mailer } from './mail/mailer.js';
import { SmtpMailer } from './mail/smtp-mailer.js';
import { RedisService } from './redis/redis.service.js';

@Global()
@Module({
  providers: [DatabaseService, RedisService, { provide: Mailer, useClass: SmtpMailer }],
  exports: [DatabaseService, RedisService, Mailer],
})
export class InfrastructureModule {}
