import { describe, expect, it } from 'vitest';
import { buildZaloUrl, normalizeZaloPhone } from './zalo';

describe('zalo helpers', () => {
  it('normalizes Vietnamese phone numbers', () => {
    expect(normalizeZaloPhone('901991255')).toBe('0901991255');
    expect(normalizeZaloPhone('+84 901 991 255')).toBe('0901991255');
    expect(normalizeZaloPhone('0901-991-255')).toBe('0901991255');
    expect(normalizeZaloPhone('')).toBe('');
  });

  it('builds direct Zalo chat URL', () => {
    expect(buildZaloUrl('0901991255')).toBe('https://chat.zalo.me/0901991255');
    expect(buildZaloUrl('   ')).toBe('');
  });
});
