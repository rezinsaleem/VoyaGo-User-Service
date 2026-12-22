import bcryptjs from 'bcryptjs';
import { logger } from '../observability/logger';

export const comparePassword = async (
  plainPassword: string,
  hashedPassword: string,
): Promise<boolean> => {
  try {
    const isMatch = await bcryptjs.compare(plainPassword, hashedPassword);
    return isMatch;
  } catch (error) {
    logger.error('Error comparing passwords:', error);
    throw error;
  }
};
