import { describe, expect, it } from 'vitest';
import { safeEqual, sha256 } from '../src/utilities/safeEqual';
import { validateEmail, validatePassword } from '../src/utilities/validation';

describe('validatePassword', () => {
  it.each([
    [undefined, 'Password must be at least 8 characters'],
    ['short', 'Password must be at least 8 characters'],
    ['has a space', 'Password cannot contain spaces'],
    ['x'.repeat(129), 'Password is too long'],
    ['good-password', null],
  ])('%s -> %s', (password, expected) => {
    expect(validatePassword(password)).toBe(expected);
  });
});

describe('validateEmail', () => {
  it('accepts a normal address and rejects malformed ones', () => {
    expect(validateEmail('a@b.co')).toBeNull();
    for (const bad of [undefined, '', 'plain', 'a@b', 'a b@c.d']) {
      expect(validateEmail(bad)).not.toBeNull();
    }
  });
});

describe('safeEqual', () => {
  it('compares strings of any length', () => {
    expect(safeEqual('1234', '1234')).toBe(true);
    expect(safeEqual('1234', '1235')).toBe(false);
    expect(safeEqual('1234', '12345')).toBe(false);
    expect(safeEqual('', '')).toBe(true);
  });

  it('sha256 is hex and deterministic', () => {
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});
