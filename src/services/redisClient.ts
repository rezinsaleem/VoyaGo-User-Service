import { randomBytes } from 'crypto';
import { createClient } from 'redis';
import { env } from '../config/env';
import { safeEqual, sha256 } from '../utilities/safeEqual';
import { logger } from '../observability/logger';

const client = createClient({
  url: env.REDIS_URL,
});

client.on('error', (err: unknown) => {
  logger.error('Redis Client Error', err);
});

/** Called once at startup; rejects (so startup fails fast) if Redis is unreachable. */
export const connectRedis = async (): Promise<void> => {
  await client.connect();
  logger.info('Connected to Redis');
};

export const disconnectRedis = async (): Promise<void> => {
  if (client.isOpen) await client.quit();
};

// ---------------------------------------------------------------------------
// One-time passwords
// ---------------------------------------------------------------------------

/** What an OTP was issued for; a sign-up code can't be used to reset a password. */
export type OtpPurpose = 'signup' | 'reset';

export type OtpCheck = 'valid' | 'invalid' | 'expired' | 'too_many_attempts';

const OTP_TTL_SECONDS = 10 * 60;
const MAX_OTP_ATTEMPTS = 5;

const otpKey = (purpose: OtpPurpose, email: string) => `otp:${purpose}:${email.toLowerCase()}`;

/** Stores a fresh OTP, replacing any previous one and resetting the attempt counter. */
export const storeOtp = async (purpose: OtpPurpose, email: string, otp: string): Promise<void> => {
  const key = otpKey(purpose, email);
  await client
    .multi()
    .del(key)
    .hSet(key, { otp, attempts: '0' })
    .expire(key, OTP_TTL_SECONDS)
    .exec();
};

/**
 * Checks an OTP. A correct code is deleted so it can't be reused; each wrong guess
 * counts against MAX_OTP_ATTEMPTS, after which the code is discarded.
 */
export const checkOtp = async (
  purpose: OtpPurpose,
  email: string,
  otp: string,
): Promise<OtpCheck> => {
  const key = otpKey(purpose, email);
  const data = await client.hGetAll(key);
  if (!data.otp) return 'expired';

  if (Number(data.attempts) >= MAX_OTP_ATTEMPTS) {
    await client.del(key);
    return 'too_many_attempts';
  }

  if (!safeEqual(data.otp, String(otp))) {
    const attempts = await client.hIncrBy(key, 'attempts', 1);
    if (attempts >= MAX_OTP_ATTEMPTS) {
      await client.del(key);
      return 'too_many_attempts';
    }
    return 'invalid';
  }

  await client.del(key);
  return 'valid';
};

export const otpCheckMessage: Record<Exclude<OtpCheck, 'valid'>, string> = {
  invalid: 'OTP does not match.',
  expired: 'OTP has expired or was not requested. Please request a new one.',
  too_many_attempts: 'Too many incorrect attempts. Please request a new OTP.',
};

// ---------------------------------------------------------------------------
// Password-reset tokens: issued after the reset OTP is verified, required to set
// the new password. Only a hash is stored.
// ---------------------------------------------------------------------------

const RESET_TTL_SECONDS = 10 * 60;
const resetKey = (email: string) => `pwreset:${email.toLowerCase()}`;

export const issueResetToken = async (email: string): Promise<string> => {
  const token = randomBytes(32).toString('hex');
  await client.set(resetKey(email), sha256(token), { EX: RESET_TTL_SECONDS });
  return token;
};

/** Returns true and invalidates the token if it matches; false otherwise. */
export const consumeResetToken = async (email: string, token: string): Promise<boolean> => {
  if (!token) return false;
  const key = resetKey(email);
  const storedHash = await client.get(key);
  if (!storedHash || !safeEqual(storedHash, sha256(token))) return false;
  await client.del(key);
  return true;
};
