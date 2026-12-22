import { NextResponse } from 'next/server';
import { buildClearSessionCookieHeader, isSecureRequest } from '@/lib/auth';
import { assertSameOrigin } from '@/lib/security';

export async function POST(req: Request) {
  const csrfErr = assertSameOrigin(req, { requireJson: false });
  if (csrfErr) return csrfErr;

  const res = NextResponse.json({ authenticated: false });
  res.headers.set('Set-Cookie', buildClearSessionCookieHeader(isSecureRequest(req)));
  return res;
}
