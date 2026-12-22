import { NextResponse } from 'next/server';

export const SESSION_COOKIE_NAME = 'dpp_admin_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

export interface SessionPayload {
  role: 'admin';
  iat: number;
  exp: number;
  ver: string;
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array | null {
  try {
    const padded = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + '='.repeat(padLen));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

export function getAuthConfig():
  | { configured: true; adminPassword: string; sessionSecret: string; sessionVersion: string }
  | { configured: false; reason: string } {
  const adminPassword = process.env.ADMIN_PASSWORD;
  const sessionSecret = process.env.SESSION_SECRET;
  const sessionVersion = (process.env.SESSION_VERSION || '1').trim();

  if (!adminPassword || adminPassword.length < 6) {
    return {
      configured: false,
      reason: 'Server admin credentials are not configured (set ADMIN_PASSWORD).',
    };
  }
  if (!sessionSecret || sessionSecret.length < 16) {
    return {
      configured: false,
      reason: 'Session signing secret is not configured (set SESSION_SECRET with 32+ chars).',
    };
  }
  return { configured: true, adminPassword, sessionSecret, sessionVersion };
}

/**
 * Compares two secrets without leaking length or prefix match via timing.
 * Both values are hashed with SHA-256 first so comparisons always run over 32 bytes.
 */
export async function timingSafePasswordEqual(input: string, expected: string): Promise<boolean> {
  const [aHash, bHash] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(input)),
    crypto.subtle.digest('SHA-256', encoder.encode(expected)),
  ]);
  return constantTimeEqual(new Uint8Array(aHash), new Uint8Array(bHash));
}

export async function signSessionToken(
  sessionSecret: string,
  sessionVersion: string,
  nowSec: number = Math.floor(Date.now() / 1000),
  ttlSec: number = SESSION_TTL_SECONDS,
): Promise<{ token: string; payload: SessionPayload }> {
  const payload: SessionPayload = {
    role: 'admin',
    iat: nowSec,
    exp: nowSec + ttlSec,
    ver: sessionVersion,
  };
  const payloadB64 = bytesToBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(sessionSecret);
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64));
  const sigB64 = bytesToBase64Url(new Uint8Array(sig));
  return { token: `${payloadB64}.${sigB64}`, payload };
}

export async function verifySessionToken(
  token: string | undefined | null,
  sessionSecret: string,
  expectedVersion: string,
  nowSec: number = Math.floor(Date.now() / 1000),
): Promise<SessionPayload | null> {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const sigBytes = base64UrlToBytes(sigB64);
  if (!sigBytes) return null;

  const key = await importHmacKey(sessionSecret);
  const expectedSig = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, encoder.encode(payloadB64)),
  );
  if (!constantTimeEqual(sigBytes, expectedSig)) return null;

  const payloadBytes = base64UrlToBytes(payloadB64);
  if (!payloadBytes) return null;

  try {
    const payload = JSON.parse(decoder.decode(payloadBytes)) as Partial<SessionPayload>;
    if (
      payload.role !== 'admin' ||
      typeof payload.exp !== 'number' ||
      typeof payload.iat !== 'number' ||
      typeof payload.ver !== 'string'
    ) {
      return null;
    }
    if (payload.ver !== expectedVersion) return null;
    if (payload.exp <= nowSec) return null;
    return payload as SessionPayload;
  } catch {
    return null;
  }
}

export function getCookieValue(req: Request, name: string): string | null {
  const header = req.headers.get('cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(eqIdx + 1).trim());
    }
  }
  return null;
}

export function buildSessionCookieHeader(token: string, isSecure: boolean): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (isSecure) parts.push('Secure');
  return parts.join('; ');
}

export function buildClearSessionCookieHeader(isSecure: boolean): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isSecure) parts.push('Secure');
  return parts.join('; ');
}

export function isSecureRequest(req: Request): boolean {
  try {
    const url = new URL(req.url);
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
      return false;
    }
    if (url.protocol === 'https:') return true;
  } catch {
    // fall through
  }
  const forwardedProto = req.headers.get('x-forwarded-proto');
  if (forwardedProto) return forwardedProto.split(',')[0].trim() === 'https';
  return process.env.NODE_ENV === 'production';
}

export async function getAdminSession(req: Request): Promise<SessionPayload | null> {
  const config = getAuthConfig();
  if (!config.configured) return null;
  const token = getCookieValue(req, SESSION_COOKIE_NAME);
  return verifySessionToken(token, config.sessionSecret, config.sessionVersion);
}

/**
 * Enforces admin authentication inside any API route handler.
 * Returns null when authorized, or a NextResponse (401/503) to return immediately.
 */
export async function requireAdmin(req: Request): Promise<NextResponse | null> {
  const config = getAuthConfig();
  if (!config.configured) {
    return NextResponse.json(
      { error: config.reason, code: 'AUTH_NOT_CONFIGURED' },
      { status: 503 },
    );
  }
  const token = getCookieValue(req, SESSION_COOKIE_NAME);
  const session = await verifySessionToken(token, config.sessionSecret, config.sessionVersion);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, { status: 401 });
  }
  return null;
}
