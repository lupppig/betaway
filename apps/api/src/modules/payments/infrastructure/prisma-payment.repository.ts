import { Inject, Injectable } from '@nestjs/common';
import { CURRENCY } from '@betaway/contracts';
import { DatabaseService } from '../../../infrastructure/database/database.service.js';
import { PaymentRepository, type NewPayment } from '../application/payment.repository.js';
import type { Payment, PaymentDirection, PaymentOutcome } from '../domain/payment.js';

@Injectable()
export class PrismaPaymentRepository extends PaymentRepository {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {
    super();
  }

  private get payments() {
    return this.database.client.payment;
  }

  async create(payment: NewPayment): Promise<boolean> {
    const { count } = await this.payments.createMany({
      data: [{ ...payment, currency: CURRENCY }],
      skipDuplicates: true,
    });
    return count === 1;
  }

  find(id: string): Promise<Payment | null> {
    return this.payments.findUnique({ where: { id } });
  }

  findPending(userId: string, limit: number): Promise<Payment[]> {
    return this.payments.findMany({
      where: { userId, status: 'PENDING' },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: limit,
    });
  }

  findToCheck(direction: PaymentDirection, before: Date, limit: number): Promise<Payment[]> {
    return this.payments.findMany({
      where: { status: 'PENDING', direction, createdAt: { lt: before } },
      orderBy: [{ checkedAt: { sort: 'asc', nulls: 'first' } }, { id: 'asc' }],
      take: limit,
    });
  }

  async markChecked(ids: string[], at: Date): Promise<void> {
    if (ids.length)
      await this.payments.updateMany({ where: { id: { in: ids } }, data: { checkedAt: at } });
  }

  async saveCheckoutUrl(id: string, checkoutUrl: string): Promise<void> {
    await this.payments.updateMany({ where: { id, checkoutUrl: null }, data: { checkoutUrl } });
  }

  async finish(id: string, outcome: PaymentOutcome): Promise<Payment | null> {
    const [finished] = await this.payments.updateManyAndReturn({
      where: { id, status: 'PENDING' },
      data: { status: outcome, finishedAt: new Date() },
    });
    return finished ?? null;
  }
}
