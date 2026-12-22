import jwt from 'jsonwebtoken';
import { env } from '../config/env';

/**
 * Token contract shared with the Auth Service and the Gateway:
 *   claims  { id, role, typ }   typ is 'access' or 'refresh'
 *   access  tokens are signed with JWT_ACCESS_SECRET
 *   refresh tokens are signed with JWT_REFRESH_SECRET
 * A refresh token can never pass as an access token: different secret, and `typ` is checked.
 */
export type Role = 'user' | 'admin';
export type TokenType = 'access' | 'refresh';

export interface TokenClaims {
  id: string;
  role: Role;
  typ: TokenType;
}

const USER_ACCESS_TTL = '15m';
const USER_REFRESH_TTL = '7d';
// The admin panel has no refresh flow; it signs in again when the token expires.
const ADMIN_ACCESS_TTL = '8h';

function sign(claims: TokenClaims, secret: string, expiresIn: '15m' | '7d' | '8h'): string {
  return jwt.sign(claims, secret, { expiresIn });
}

export function issueUserTokens(userId: string): { token: string; refreshToken: string } {
  return {
    token: sign(
      { id: userId, role: 'user', typ: 'access' },
      env.JWT_ACCESS_SECRET,
      USER_ACCESS_TTL,
    ),
    refreshToken: sign(
      { id: userId, role: 'user', typ: 'refresh' },
      env.JWT_REFRESH_SECRET,
      USER_REFRESH_TTL,
    ),
  };
}

export function issueAdminToken(adminId: string): string {
  return sign(
    { id: adminId, role: 'admin', typ: 'access' },
    env.JWT_ACCESS_SECRET,
    ADMIN_ACCESS_TTL,
  );
}
