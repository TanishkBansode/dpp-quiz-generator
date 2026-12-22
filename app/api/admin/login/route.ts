import { NextResponse } from 'next/server';
import {
  buildSessionCookieHeader,
  getAuthConfig,
  isSecureRequest,
  signSessionToken,
  timingSafePasswordEqual,
} from '@/lib/auth';
import { LoginSchema } from '@/lib/schemas';
import {
  assertSameOrigin,
  checkRateLimit,
  getClientIp,
  jsonError,
  readJsonWithLimit,
} from '@/lib/security';

export async function POST(req: Request) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const ip = getClientIp(req);
  const rate = checkRateLimit(`admin-login:${ip}`, 5, 60_000);
  if (!rate.allowed) {
    const res = jsonError('Too many login attempts. Please wait and try again.', 429, 'RATE_LIMITED');
    res.headers.set('Retry-After', String(rate.retryAfterSec));
    return res;
  }

  const config = getAuthConfig();
  if (!config.configured) {
    return jsonError(config.reason, 503, 'AUTH_NOT_CONFIGURED');
  }

  const bodyResult = await readJsonWithLimit(req, 4096);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = LoginSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return jsonError('Invalid login request.', 400, 'INVALID_INPUT');
  }

  const matches = await timingSafePasswordEqual(parsed.data.password, config.adminPassword);
  if (!matches) {
    // Small uniform delay to slow down brute-force probes
    await new Promise(resolve => setTimeout(resolve, 400));
    return jsonError('Incorrect password.', 401, 'INVALID_CREDENTIALS');
  }

  const { token, payload } = await signSessionToken(config.sessionSecret, config.sessionVersion);
  const res = NextResponse.json({
    authenticated: true,
    expiresAt: payload.exp * 1000,
  });
  res.headers.set('Set-Cookie', buildSessionCookieHeader(token, isSecureRequest(req)));
  return res;
}
