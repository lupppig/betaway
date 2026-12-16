import { AsyncLocalStorage } from 'node:async_hooks';
import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { ENV, type Env } from '../../config/env.js';
import { PrismaClient, type Prisma } from '../../generated/prisma/client.js';
import { UnitOfWork } from './unit-of-work.js';

@Injectable()
export class DatabaseService extends UnitOfWork implements OnModuleDestroy {
  private readonly root: PrismaClient;
  private readonly current = new AsyncLocalStorage<Prisma.TransactionClient>();

  constructor(@Inject(ENV) env: Env) {
    super();
    this.root = new PrismaClient({
      adapter: new PrismaPg({
        connectionString: env.DATABASE_URL,
        connectionTimeoutMillis: 2_000,
      }),
    });
  }

  /** The transaction in progress, if there is one. Read it for each query, and never keep it. */
  get client(): Prisma.TransactionClient {
    return this.current.getStore() ?? this.root;
  }

  /** Joins the transaction in progress, or starts one. */
  async transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    const current = this.current.getStore();
    if (current) return work(current);
    return this.root.$transaction((tx) => this.current.run(tx, () => work(tx)));
  }

  async ping(): Promise<void> {
    await this.root.$queryRaw`SELECT 1`;
  }

  async onModuleDestroy(): Promise<void> {
    await this.root.$disconnect();
  }
}
