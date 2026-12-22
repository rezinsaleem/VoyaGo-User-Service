import { createHash, timingSafeEqual } from 'crypto';

/**
 * Constant-time string comparison. Both sides are hashed first so inputs of
 * different lengths can be compared without leaking the length through timing.
 */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}
