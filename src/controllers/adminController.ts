import { ObjectId } from 'mongodb';
import auth from '../middleware/auth';
import { env } from '../config/env';

export default class AdminController {
  adminLogin = async (
    call: { request: { email: string; password: string } },
    callback: (error: any, response: any) => void
  ) => {
    try {
      const { email, password } = call.request;
      console.log(call.request);
      const adminEmail = env.ADMIN_EMAIL;
      const adminPassword = env.ADMIN_PASSWORD;
      if (email === adminEmail && password === adminPassword) {
        const token = await auth.createToken(new ObjectId(), 'admin','3d');
        callback(null, {
          message: 'Success',
          name: adminEmail,
          token,
        });
      } else {
        callback(null, { message: 'Invalid Credentials' });
      }
    } catch (error) {
      console.error(error);
      callback(null, { error: 'Something went wrong' });
    }
  };
}