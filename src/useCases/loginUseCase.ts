import { issueUserTokens } from '../middleware/auth';
import UserRepository from '../repositories/userRepo';
import bcrypt from '../services/bcrypt';
import { verifyGoogleCredential } from '../services/googleAuth';
import {
  checkOtp,
  consumeResetToken,
  issueResetToken,
  otpCheckMessage,
} from '../services/redisClient';
import { UserInterface } from '../utilities/interface';
import { comparePassword } from '../utilities/passwordCompare';
import { sendOtp } from '../utilities/sendOtp';
import { validatePassword } from '../utilities/validation';
import { logger } from '../observability/logger';

const userRepository = new UserRepository();

function sessionResponse(user: UserInterface) {
  const { token, refreshToken } = issueUserTokens(user._id.toString());
  return {
    message: 'Success',
    name: user.name,
    token,
    _id: user._id,
    refreshToken,
    image: user.userImage,
    email: user.email,
    phoneNumber: user.phoneNumber,
    isVerified: user.isVerified,
  };
}

export default class LoginUseCase {
  loginUser = async (email: string, password: string) => {
    try {
      const user = (await userRepository.findByEmail(email)) as UserInterface | null;
      // Same answer for unknown email and wrong password, so the endpoint can't be
      // used to discover which emails are registered.
      if (!user || !(await comparePassword(password, user.password))) {
        return { message: 'InvalidCredentials' };
      }
      if (user.accountStatus === 'Blocked') {
        return { message: 'blocked' };
      }
      return sessionResponse(user);
    } catch (error) {
      return { message: (error as Error).message };
    }
  };

  googleLoginUser = async (credential: string) => {
    try {
      if (!credential) return { message: 'Google credential is required' };
      const email = await verifyGoogleCredential(credential);
      const user = (await userRepository.findByEmail(email)) as UserInterface | null;
      if (!user) {
        return { message: 'UserNotFound' };
      }
      if (user.accountStatus === 'Blocked') {
        return { message: 'blocked' };
      }
      return sessionResponse(user);
    } catch (error) {
      logger.error('Google sign-in failed:', (error as Error).message);
      return { message: 'Google sign-in failed' };
    }
  };

  forgotPassOtp = async (email: string) => {
    try {
      const user = (await userRepository.findByEmail(email)) as UserInterface | null;
      if (user) {
        const result = await sendOtp({ email, name: user.name, purpose: 'reset' });
        if (result !== 'success') return { message: result };
      }
      // Respond the same whether or not the account exists (no email enumeration).
      return { message: 'success' };
    } catch (error) {
      return { message: (error as Error).message };
    }
  };

  /** Verifies the reset OTP and hands back a short-lived token for updatePassword. */
  otpVerify = async (email: string, otp: string) => {
    try {
      const check = await checkOtp('reset', email, otp);
      if (check !== 'valid') {
        return { message: otpCheckMessage[check] };
      }
      const resetToken = await issueResetToken(email);
      return { message: 'success', resetToken };
    } catch (error) {
      return { message: (error as Error).message };
    }
  };

  updatePassword = async (email: string, password: string, resetToken: string) => {
    try {
      const invalid = validatePassword(password);
      if (invalid) return { message: invalid };

      if (!(await consumeResetToken(email, resetToken))) {
        return { message: 'Reset link has expired. Please verify your OTP again.' };
      }

      const user = await userRepository.findByEmail(email);
      if (!user) {
        return { message: 'No User Found' };
      }
      const hashedPass = await bcrypt.securePassword(password);
      const response = await userRepository.findByIdAndUpdate(user._id.toString(), {
        password: hashedPass,
      });
      return response.message === 'UserUpdated'
        ? { message: 'success' }
        : { message: 'User Not Updated' };
    } catch (error) {
      return { message: (error as Error).message };
    }
  };
}
