import { OtpPurpose, storeOtp } from '../services/redisClient';
import generateOTP from '../services/generateOTP';
import { sendMail } from '../services/sendMail';
import { logger } from '../observability/logger';

interface SendOtpParams {
  email: string;
  name: string;
  purpose: OtpPurpose;
}

const content: Record<
  OtpPurpose,
  (name: string, otp: string) => { subject: string; text: string }
> = {
  signup: (name, otp) => ({
    subject: 'Your VoyaGo verification code',
    text: `Hello ${name},\n\nThank you for registering with VoyaGo! Your verification code is ${otp}.\nIt expires in 10 minutes.\n\nHave a nice day!`,
  }),
  reset: (name, otp) => ({
    subject: 'Reset your VoyaGo password',
    text: `Hello ${name},\n\nYour password reset code is ${otp}.\nIt expires in 10 minutes. If you did not ask to reset your password, you can ignore this email.`,
  }),
};

export const sendOtp = async ({ email, name, purpose }: SendOtpParams): Promise<string> => {
  try {
    const otp = generateOTP();
    await storeOtp(purpose, email, otp);
    const { subject, text } = content[purpose](name, otp);
    await sendMail(email, subject, text);
    return 'success';
  } catch (error) {
    logger.error('Error sending OTP:', (error as Error).message);
    return 'Failed to send OTP.';
  }
};
