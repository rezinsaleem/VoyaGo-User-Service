import LoginUseCase from '../useCases/loginUseCase';
import { logger } from '../observability/logger';

const loginUseCase = new LoginUseCase();

export default class LoginController {
  loginUser = async (
    call: { request: { email: string; password: string } },
    callback: (error: any, response: any) => void,
  ) => {
    const { email, password } = call.request;
    try {
      const response = await loginUseCase.loginUser(email, password);
      callback(null, response);
    } catch (error) {
      logger.error('Login failed:', error);
      callback(null, { error: (error as Error).message });
    }
  };

  googleLoginUser = async (
    call: { request: { credential: string } },
    callback: (error: any, response: any) => void,
  ) => {
    const { credential } = call.request;
    try {
      const response = await loginUseCase.googleLoginUser(credential);
      callback(null, response);
    } catch (error) {
      logger.error('Login failed:', error);
      callback(null, { error: (error as Error).message });
    }
  };

  forgotPassOtp = async (
    call: { request: { email: string } },
    callback: (error: any, response: any) => void,
  ) => {
    const { email } = call.request;
    try {
      const response = await loginUseCase.forgotPassOtp(email);
      callback(null, response);
    } catch (error) {
      logger.error('Otp sending failed:', error);
      callback(null, { error: (error as Error).message });
    }
  };

  otpVerify = async (
    call: { request: { email: string; otp: string } },
    callback: (error: any, response: any) => void,
  ) => {
    const { email, otp } = call.request;
    try {
      const response = await loginUseCase.otpVerify(email, otp);
      callback(null, response);
    } catch (error) {
      logger.error('Otp sending failed:', error);
      callback(null, { error: (error as Error).message });
    }
  };

  updatePassword = async (
    call: {
      request: {
        email: string;
        password: string;
        resetToken: string;
      };
    },
    callback: (error: any, response: any) => void,
  ) => {
    try {
      const { email, password, resetToken } = call.request;
      const response = await loginUseCase.updatePassword(email, password, resetToken);
      callback(null, response);
    } catch (error) {
      logger.error('Error fetching services:', error);
      callback(null, { error: (error as Error).message });
    }
  };
}
