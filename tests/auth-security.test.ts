import { describe, expect, it, beforeEach } from 'vitest';
import {
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  signSessionToken,
  timingSafePasswordEqual,
  verifySessionToken,
} from '@/lib/auth';
import {
  assertSameOrigin,
  checkRateLimit,
  isValidId,
  resetRateLimitsForTests,
} from '@/lib/security';

const SECRET = 'test-secret-with-at-least-thirty-two-bytes-123456';

describe('auth session signing & verification', () => {
  it('signs and verifies a valid token', async () => {
    const { token, payload } = await signSessionToken(SECRET, '1', 1000, 3600);
    const verified = await verifySessionToken(token, SECRET, '1', 1500);
    expect(verified).toEqual(payload);
  });

  it('rejects expired tokens', async () => {
    const { token } = await signSessionToken(SECRET, '1', 1000, 60);
    const verified = await verifySessionToken(token, SECRET, '1', 1060);
    expect(verified).toBeNull();
  });

  it('rejects tampered payload or wrong secret', async () => {
    const { token } = await signSessionToken(SECRET, '1', 1000, 3600);
    const [p, s] = token.split('.');
    expect(await verifySessionToken(`${p}x.${s}`, SECRET, '1', 1001)).toBeNull();
    expect(await verifySessionToken(token, 'other-secret-that-does-not-match-123456', '1', 1001)).toBeNull();
  });

  it('revokes tokens when SESSION_VERSION changes', async () => {
    const { token } = await signSessionToken(SECRET, '1', 1000, 3600);
    expect(await verifySessionToken(token, SECRET, '2', 1001)).toBeNull();
  });

  it('performs timing-safe password equality', async () => {
    expect(await timingSafePasswordEqual('CorrectHorse99!', 'CorrectHorse99!')).toBe(true);
    expect(await timingSafePasswordEqual('CorrectHorse99?', 'CorrectHorse99!')).toBe(false);
    expect(await timingSafePasswordEqual('short', 'much-longer-password')).toBe(false);
  });

  it('sets secure HttpOnly SameSite=Lax cookie attributes', () => {
    const hdr = buildSessionCookieHeader('abc.def', true);
    expect(hdr).toContain('HttpOnly');
    expect(hdr).toContain('SameSite=Lax');
    expect(hdr).toContain('Secure');
    expect(hdr).toContain('Path=/');

    const cleared = buildClearSessionCookieHeader(true);
    expect(cleared).toContain('Max-Age=0');
    expect(cleared).toContain('HttpOnly');
  });
});

describe('CSRF, origin, rate limit & ID guards', () => {
  beforeEach(() => resetRateLimitsForTests());

  it('blocks cross-site Sec-Fetch-Site and mismatched Origin headers', () => {
    const crossSiteReq = new Request('https://papers.example.com/api/save-quiz', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'sec-fetch-site': 'cross-site',
      },
      body: '{}',
    });
    expect(assertSameOrigin(crossSiteReq)?.status).toBe(403);

    const badOriginReq = new Request('https://papers.example.com/api/save-quiz', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://evil.attacker.com',
      },
      body: '{}',
    });
    expect(assertSameOrigin(badOriginReq)?.status).toBe(403);
  });

  it('requires JSON content type on state-changing routes by default', () => {
    const formReq = new Request('https://papers.example.com/api/save-quiz', {
      method: 'POST',
      headers: {
        origin: 'https://papers.example.com',
        'content-type': 'application/x-www-form-urlencoded',
      },
      body: 'a=1',
    });
    expect(assertSameOrigin(formReq)?.status).toBe(415);

    const okReq = new Request('https://papers.example.com/api/save-quiz', {
      method: 'POST',
      headers: {
        origin: 'https://papers.example.com',
        'content-type': 'application/json',
        'sec-fetch-site': 'same-origin',
      },
      body: '{}',
    });
    expect(assertSameOrigin(okReq)).toBeNull();
  });

  it('allows multipart uploads when explicitly opted in', () => {
    const mpReq = new Request('https://papers.example.com/api/process-pdf/extract', {
      method: 'POST',
      headers: {
        origin: 'https://papers.example.com',
        'content-type': 'multipart/form-data; boundary=abc',
      },
    });
    expect(assertSameOrigin(mpReq, { requireJson: true, allowMultipart: true })).toBeNull();
  });

  it('enforces sliding-window rate limits', () => {
    expect(checkRateLimit('ip1', 2, 1000, 0).allowed).toBe(true);
    expect(checkRateLimit('ip1', 2, 1000, 100).allowed).toBe(true);
    const blocked = checkRateLimit('ip1', 2, 1000, 200);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThanOrEqual(1);
    expect(checkRateLimit('ip1', 2, 1000, 1200).allowed).toBe(true);
  });

  it('validates safe document IDs', () => {
    expect(isValidId('abc_123-XYZ')).toBe(true);
    expect(isValidId('../secret')).toBe(false);
    expect(isValidId('foo/bar')).toBe(false);
    expect(isValidId('')).toBe(false);
  });
});
