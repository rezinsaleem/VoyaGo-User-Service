import { randomInt } from 'crypto';

/** 4-digit one-time password from a cryptographically secure source. */
const generateOTP = (): string => randomInt(0, 10_000).toString().padStart(4, '0');

export default generateOTP;
