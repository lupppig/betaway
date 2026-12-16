import type { PipeTransform } from '@nestjs/common';
import { z } from 'zod';
import { RoomError } from '../domain/room-error.js';

const uuid = z.uuid();

/** A malformed ID cannot belong to a room. */
export class RoomIdPipe implements PipeTransform<unknown, string> {
  transform(value: unknown): string {
    const result = uuid.safeParse(value);
    if (!result.success) throw new RoomError('ROOM_NOT_FOUND');
    return result.data;
  }
}
