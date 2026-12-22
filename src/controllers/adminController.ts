import { ObjectId } from 'mongodb';
import { issueAdminToken } from '../middleware/auth';
import { env } from '../config/env';
import { safeEqual } from '../utilities/safeEqual';
import { logger } from '../observability/logger';

export default class AdminController {
  adminLogin = async (
    call: { request: { email: string; password: string } },
    callback: (error: any, response: any) => void,
  ) => {
    try {
      const { email, password } = call.request;
      // Evaluate both comparisons (constant time) so timing reveals nothing about which failed.
      const emailOk = safeEqual(String(email ?? '').toLowerCase(), env.ADMIN_EMAIL.toLowerCase());
      const passwordOk = safeEqual(String(password ?? ''), env.ADMIN_PASSWORD);
      if (emailOk && passwordOk) {
        callback(null, {
          message: 'Success',
          name: env.ADMIN_EMAIL,
          token: issueAdminToken(new ObjectId().toString()),
        });
      } else {
        callback(null, { message: 'Invalid Credentials' });
      }
    } catch (error) {
      logger.error('Admin login failed:', (error as Error).message);
      callback(null, { message: 'Something went wrong' });
    }
  };
}
