import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { PaymentsService } from './payments.service.js';

const INTERVAL_MS = 30_000;

/**
 * Asks the payment company about pending payments, in case a webhook was lost. In local
 * development no webhook can reach the API, so this and the player's return to the payment
 * page are how deposits end. Each round starts after the one before it has ended.
 */
@Injectable()
export class PaymentClock implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(PaymentClock.name);
  private timer: NodeJS.Timeout | undefined;
  private running: Promise<void> = Promise.resolve();
  private stopped = false;

  constructor(@Inject(PaymentsService) private readonly payments: PaymentsService) {}

  onApplicationBootstrap(): void {
    this.schedule();
  }

  async onModuleDestroy(): Promise<void> {
    this.stopped = true;
    clearTimeout(this.timer);
    await this.running;
  }

  private schedule(): void {
    if (this.stopped) return;
    this.timer = setTimeout(() => {
      this.running = this.tick().finally(() => this.schedule());
    }, INTERVAL_MS);
  }

  private async tick(): Promise<void> {
    try {
      await this.payments.checkPending(new Date());
    } catch (error) {
      this.logger.error(`Payment checks: ${error instanceof Error ? error.message : 'unknown'}`);
    }
  }
}
