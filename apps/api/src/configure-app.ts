import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { ENV, type Env } from './config/env.js';

/** HTTP settings shared by the running server and the integration tests. */
export function configureApp(app: NestExpressApplication): void {
  app.disable('x-powered-by');
  app.set('trust proxy', app.get<Env>(ENV).TRUSTED_PROXIES);
  app.use(cookieParser());
}
