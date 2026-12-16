import type { PipeTransform } from '@nestjs/common';
import { z } from 'zod';

const uuid = z.uuid();

/** Treats a malformed ID like one that does not exist. `notFound` creates that error. */
export class UuidPipe implements PipeTransform<unknown, string> {
  constructor(private readonly notFound: () => Error) {}

  transform(value: unknown): string {
    const result = uuid.safeParse(value);
    if (!result.success) throw this.notFound();
    return result.data;
  }
}
