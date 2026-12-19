import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { ENV, type Env } from './config/env.js';
import { configureApp } from './configure-app.js';

// Paystack signs the exact body of a webhook, so the unparsed body is kept too.
const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });
configureApp(app);
app.enableShutdownHooks();
await app.listen(app.get<Env>(ENV).API_PORT);
