import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { createClient } from 'redis';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Capture outgoing mail instead of sending it; tests read OTPs from here.
const mailbox = vi.hoisted(() => [] as { to: string; text: string }[]);
vi.mock('../src/services/sendMail', () => ({
  sendMail: vi.fn(async (to: string, _subject: string, text: string) => {
    mailbox.push({ to, text });
  }),
}));

import { connectDB, disconnectDB } from '../src/config/mongo';
import userModel from '../src/entities/user';
import {
  checkOtp,
  connectRedis,
  consumeResetToken,
  disconnectRedis,
  issueResetToken,
  storeOtp,
} from '../src/services/redisClient';
import LoginUseCase from '../src/useCases/loginUseCase';
import RegisterUseCase from '../src/useCases/registerUseCase';

const login = new LoginUseCase();
const register = new RegisterUseCase();
const redis = createClient({ url: process.env.REDIS_URL });

const lastOtp = (email: string) =>
  mailbox
    .filter((m) => m.to === email)
    .at(-1)
    ?.text.match(/code is (\d{4})/)?.[1];

async function signUp(email: string, password = 'first-password-1') {
  await register.signupOtp('Alice', email);
  return register.registerUser('Alice', email, password, '9876543210', '', lastOtp(email)!);
}

beforeAll(async () => {
  await Promise.all([connectDB(), connectRedis(), redis.connect()]);
  await mongoose.connection.dropDatabase();
  await userModel.syncIndexes();
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await redis.flushDb();
  await Promise.all([disconnectDB(), disconnectRedis(), redis.quit()]);
});

beforeEach(async () => {
  mailbox.length = 0;
  await userModel.deleteMany({});
  await redis.flushDb();
});

describe('OTP store', () => {
  it('accepts the right code once', async () => {
    await storeOtp('signup', 'a@x.io', '1234');
    expect(await checkOtp('signup', 'a@x.io', '1234')).toBe('valid');
    expect(await checkOtp('signup', 'a@x.io', '1234')).toBe('expired'); // single use
  });

  it('keeps sign-up and reset codes apart', async () => {
    await storeOtp('signup', 'a@x.io', '1234');
    expect(await checkOtp('reset', 'a@x.io', '1234')).toBe('expired');
  });

  it('is case-insensitive on the email', async () => {
    await storeOtp('signup', 'Alice@X.io', '1234');
    expect(await checkOtp('signup', 'alice@x.io', '1234')).toBe('valid');
  });

  it('locks the code after 5 wrong guesses, even if the 6th is right', async () => {
    await storeOtp('signup', 'a@x.io', '1234');
    const results = [];
    for (let i = 0; i < 5; i++) results.push(await checkOtp('signup', 'a@x.io', '0000'));
    expect(results).toEqual(['invalid', 'invalid', 'invalid', 'invalid', 'too_many_attempts']);
    expect(await checkOtp('signup', 'a@x.io', '1234')).toBe('expired');
  });

  it('a new code replaces the old one and resets the attempts', async () => {
    await storeOtp('signup', 'a@x.io', '1111');
    await checkOtp('signup', 'a@x.io', '0000');
    await storeOtp('signup', 'a@x.io', '2222');
    expect(await checkOtp('signup', 'a@x.io', '1111')).toBe('invalid');
    expect(await checkOtp('signup', 'a@x.io', '2222')).toBe('valid');
  });

  it('expires after 10 minutes', async () => {
    await storeOtp('signup', 'a@x.io', '1234');
    const ttl = await redis.ttl('otp:signup:a@x.io');
    expect(ttl).toBeGreaterThan(590);
    expect(ttl).toBeLessThanOrEqual(600);
  });
});

describe('reset tokens', () => {
  it('stores only a hash and works once', async () => {
    const token = await issueResetToken('a@x.io');
    expect(await redis.get('pwreset:a@x.io')).not.toBe(token);
    expect(await consumeResetToken('a@x.io', 'wrong')).toBe(false);
    expect(await consumeResetToken('a@x.io', token)).toBe(true);
    expect(await consumeResetToken('a@x.io', token)).toBe(false);
  });
});

describe('sign-up and login', () => {
  it('registers with a valid OTP and issues an access/refresh pair', async () => {
    const res = await signUp('alice@x.io');
    expect(res.message).toBe('Success');
    const access = jwt.verify(res.token!, process.env.JWT_ACCESS_SECRET!) as jwt.JwtPayload;
    const refresh = jwt.verify(
      res.refreshToken!,
      process.env.JWT_REFRESH_SECRET!,
    ) as jwt.JwtPayload;
    expect(access).toMatchObject({ id: String(res._id), role: 'user', typ: 'access' });
    expect(refresh).toMatchObject({ typ: 'refresh' });
    // The password is stored hashed.
    const stored = await userModel.findOne({ email: 'alice@x.io' }).lean();
    expect(stored!.password).not.toBe('first-password-1');
  });

  it('refuses a wrong OTP and an already registered email', async () => {
    await register.signupOtp('Alice', 'alice@x.io');
    expect(
      (await register.registerUser('Alice', 'alice@x.io', 'first-password-1', '1', '', '0000'))
        .message,
    ).toBe('OTP does not match.');
    expect((await signUp('alice@x.io')).message).toBe('Success');
    expect((await register.signupOtp('Alice', 'alice@x.io')).message).toBe('UserExist');
  });

  it('gives the same answer for an unknown email and a wrong password', async () => {
    await signUp('alice@x.io');
    expect(await login.loginUser('nobody@x.io', 'first-password-1')).toEqual({
      message: 'InvalidCredentials',
    });
    expect(await login.loginUser('alice@x.io', 'wrong-password')).toEqual({
      message: 'InvalidCredentials',
    });
    expect((await login.loginUser('alice@x.io', 'first-password-1')).message).toBe('Success');
  });

  it('blocks blocked accounts', async () => {
    await signUp('alice@x.io');
    await userModel.updateOne({ email: 'alice@x.io' }, { accountStatus: 'Blocked' });
    expect(await login.loginUser('alice@x.io', 'first-password-1')).toEqual({ message: 'blocked' });
  });
});

describe('password reset', () => {
  it('OTP -> reset token -> new password; the old password stops working', async () => {
    await signUp('alice@x.io');
    expect(await login.forgotPassOtp('alice@x.io')).toEqual({ message: 'success' });

    const verified = await login.otpVerify('alice@x.io', lastOtp('alice@x.io')!);
    expect(verified.message).toBe('success');

    expect(
      await login.updatePassword('alice@x.io', 'second-password-2', verified.resetToken!),
    ).toEqual({
      message: 'success',
    });
    expect((await login.loginUser('alice@x.io', 'first-password-1')).message).toBe(
      'InvalidCredentials',
    );
    expect((await login.loginUser('alice@x.io', 'second-password-2')).message).toBe('Success');
    // The reset token was single use.
    expect(
      (await login.updatePassword('alice@x.io', 'third-password-3', verified.resetToken!)).message,
    ).toMatch(/expired/);
  });

  it('cannot set a password without a verified OTP', async () => {
    await signUp('alice@x.io');
    expect((await login.updatePassword('alice@x.io', 'hijacked-password', '')).message).toMatch(
      /expired/,
    );
    expect((await login.loginUser('alice@x.io', 'first-password-1')).message).toBe('Success');
  });

  it('does not reveal whether an email is registered, and sends nothing for unknown ones', async () => {
    expect(await login.forgotPassOtp('nobody@x.io')).toEqual({ message: 'success' });
    expect(mailbox).toHaveLength(0);
  });

  it('a sign-up code cannot be used to reset a password', async () => {
    await signUp('alice@x.io');
    await storeOtp('signup', 'alice@x.io', '4321');
    expect((await login.otpVerify('alice@x.io', '4321')).message).not.toBe('success');
  });
});
