import { randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { Roll } from '../domain/dice-duel.js';

/** All chance in games, from a generator that cannot be predicted from its earlier results. */
@Injectable()
export class Dice {
  /** One die. */
  die(): number {
    return randomInt(1, 7);
  }

  /** Two dice. */
  roll(): Roll {
    return [this.die(), this.die()];
  }

  /** Every order is equally likely. */
  shuffle<T>(items: T[]): T[] {
    const shuffled = [...items];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
    }
    return shuffled;
  }
}
