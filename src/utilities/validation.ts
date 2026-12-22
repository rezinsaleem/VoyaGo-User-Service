/** Server-side password policy; returns an error message, or null when valid. */
export function validatePassword(password: string | undefined): string | null {
  if (!password || password.length < 8) return 'Password must be at least 8 characters';
  if (/\s/.test(password)) return 'Password cannot contain spaces';
  if (password.length > 128) return 'Password is too long';
  return null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email: string | undefined): string | null {
  return email && EMAIL_RE.test(email) ? null : 'A valid email is required';
}
