import jwt from 'jsonwebtoken';
import { ObjectId } from 'mongodb';
import { env } from '../config/env';


export default {
  createToken: async (
    clientId: ObjectId | string,
    role :string,
    expire: string
  ): Promise<string> => {
    try {
      const jwtSecretKey: string = env.JWT_ACCESS_SECRET;
      const payload = {
        clientId: clientId,
        role: role,
      };
      const token = jwt.sign(payload, jwtSecretKey, { expiresIn: expire });
      return token;
    } catch (error) {
      console.error(error);
      return 'Something went wrong';
    }
  },
};