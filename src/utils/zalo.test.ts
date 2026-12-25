import { describe, expect, it } from 'vitest';
import { buildZaloUrl, normalizeZaloPhone, ZALO_WEB_INBOX_URL } from './zalo';

describe('zalo helpers', () => {
  it('normalizes Vietnamese phone numbers', () => {
    expect(normalizeZaloPhone('901991255')).toBe('0901991255');
    expect(normalizeZaloPhone('+84 901 991 255')).toBe('0901991255');
    expect(normalizeZaloPhone('0901-991-255')).toBe('0901991255');
    expect(normalizeZaloPhone('')).toBe('');
  });

  it('builds Zalo phone shortcut URL and exposes inbox URL', () => {
    expect(buildZaloUrl('0901991255')).toBe('https://zalo.me/0901991255');
    expect(buildZaloUrl('   ')).toBe('');
    expect(ZALO_WEB_INBOX_URL).toBe('https://chat.zalo.me/');
  });
});
