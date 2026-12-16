import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import type { Redis } from 'ioredis';
import type { Server, ServerOptions } from 'socket.io';
import { ENV, type Env } from '../config/env.js';
import { RedisService } from '../infrastructure/redis/redis.service.js';

/** Configures Socket.IO, and connects the API's instances to each other through Redis. */
export class SocketAdapter extends IoAdapter {
  private readonly origin: string;
  private readonly clients: Redis[];

  constructor(app: INestApplicationContext) {
    super(app);
    this.origin = app.get<Env>(ENV).WEB_ORIGIN;
    const redis = app.get(RedisService);
    this.clients = [redis.duplicate(), redis.duplicate()];
  }

  override createIOServer(port: number, options?: ServerOptions): Server {
    const server = super.createIOServer(port, {
      ...options,
      // The website's proxy redirects paths that end in a slash.
      addTrailingSlash: false,
      // Plain WebSockets need no sticky sessions at the load balancer.
      transports: ['websocket'],
      maxHttpBufferSize: 10_000,
      // Browsers send cookies with WebSockets from any site, so the origin must be ours.
      allowRequest: (request, decide) => decide(null, request.headers.origin === this.origin),
    } as ServerOptions);
    const [publisher, subscriber] = this.clients;
    server.adapter(createAdapter(publisher, subscriber));
    return server;
  }

  override async dispose(): Promise<void> {
    await super.dispose();
    for (const client of this.clients) client.disconnect();
  }
}
