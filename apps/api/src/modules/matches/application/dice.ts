import { randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { Roll } from '../domain/dice-duel.js';

/** Rolls on the server, with a generator that cannot be predicted from earlier rolls. */
@Injectable()
export class Dice {
  roll(): Roll {
    return [randomInt(1, 7), randomInt(1, 7)];
  }
}
