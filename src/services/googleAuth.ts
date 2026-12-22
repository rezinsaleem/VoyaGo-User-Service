import { OAuth2Client } from 'google-auth-library';
import { requireEnv } from '../config/env';

let client: OAuth2Client | undefined;

/**
 * Verifies a Google Identity Services ID token (signature, audience, expiry) and
 * returns the account's verified email. Never trust an email the browser sends.
 */
export async function verifyGoogleCredential(credential: string): Promise<string> {
  const audience = requireEnv('GOOGLE_CLIENT_ID', 'Google sign-in');
  client ??= new OAuth2Client(audience);

  const ticket = await client.verifyIdToken({ idToken: credential, audience });
  const payload = ticket.getPayload();
  if (!payload?.email || !payload.email_verified) {
    throw new Error('Google account email is not verified');
  }
  return payload.email;
}
