import { createClient } from 'redis';
import { env } from '../config/env';

const client = createClient({
  url: env.REDIS_URL,
});


client.on('error', (err: any) => {
  console.error('Redis Client Error', err);
});


/** Called once at startup; rejects (so startup fails fast) if Redis is unreachable. */
export const connectRedis = async (): Promise<void> => {
  await client.connect();
  console.log('Connected to Redis');
};

export const disconnectRedis = async (): Promise<void> => {
  if (client.isOpen) await client.quit();
};


export const otpSetData = async (email: string, otp: string): Promise<void> => {
  try {
    await client.del(`${email}`);

    await Promise.all([
      client.hSet(`${email}`, { otp }),
      client.expire(`${email}`, 3000),
    ]);
    console.log('OTP set on redis for user:', email);
  } catch (error) {
    console.log('Error setting OTP:', error);
  }
};


export const getOtpByEmail = async (email: string): Promise<string | null> => {
  try {
    const userData = await client.hGetAll(`${email}`);
    console.log(userData, 'userData');
    if (!userData.otp) {
      console.log('No OTP found for this email');
      return null;
    }

    return userData.otp; 
  } catch (error: unknown) {
    console.error('Error retrieving OTP:', error);
    return null;
  }
};