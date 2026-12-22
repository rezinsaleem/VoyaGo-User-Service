import { issueUserTokens } from '../middleware/auth';
import UserRepository from '../repositories/userRepo';
import bcrypt from '../services/bcrypt';
import { checkOtp, otpCheckMessage } from '../services/redisClient';
import { UserInterface } from '../utilities/interface';
import { sendOtp } from '../utilities/sendOtp';
import { validateEmail, validatePassword } from '../utilities/validation';
import { logger } from '../observability/logger';

const userRepository = new UserRepository();

export default class RegisterUseCase {
  signupOtp = async (name: string, email: string) => {
    try {
      const invalid = validateEmail(email);
      if (invalid) return { message: invalid };
      if (await userRepository.findByEmail(email)) {
        return { message: 'UserExist' };
      }
      return { message: await sendOtp({ email, name, purpose: 'signup' }) };
    } catch (error) {
      return { message: (error as Error).message };
    }
  };

  resendOtp = async (name: string, email: string) => {
    // Same rules as the first request: a fresh code replaces the old one.
    return this.signupOtp(name, email);
  };

  registerUser = async (
    name: string,
    email: string,
    password: string,
    phoneNumber: string,
    userImage: string,
    otp: string,
  ) => {
    try {
      const invalid = validateEmail(email) ?? validatePassword(password);
      if (invalid) return { message: invalid };
      if (!name?.trim()) return { message: 'Name is required' };

      const check = await checkOtp('signup', email, otp);
      if (check !== 'valid') {
        return { message: otpCheckMessage[check] };
      }

      if (await userRepository.findByEmail(email)) {
        return { message: 'UserExist' };
      }

      const hashedPassword = await bcrypt.securePassword(password);
      const response = await userRepository.saveUser({
        name: name.trim(),
        email,
        phoneNumber,
        password: hashedPassword,
        userImage,
      });

      if (response.message !== 'UserCreated') {
        logger.error('Error saving user:', response.message);
        return { message: 'UserNotCreated' };
      }

      const newUser = (await userRepository.findByEmail(email)) as UserInterface;
      const { token, refreshToken } = issueUserTokens(newUser._id.toString());
      return {
        message: 'Success',
        name: newUser.name,
        token,
        _id: newUser._id,
        refreshToken,
        image: newUser.userImage,
        email: newUser.email,
        phoneNumber: newUser.phoneNumber,
        isVerified: newUser.isVerified,
      };
    } catch (error) {
      logger.error('Error in registerUser:', (error as Error).message);
      return { message: (error as Error).message };
    }
  };
}
