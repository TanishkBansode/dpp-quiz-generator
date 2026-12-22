import { NextResponse } from 'next/server';
import { getAdminSession, getAuthConfig } from '@/lib/auth';

export async function GET(req: Request) {
  const config = getAuthConfig();
  if (!config.configured) {
    return NextResponse.json({
      authenticated: false,
      configured: false,
      reason: config.reason,
    });
  }

  const session = await getAdminSession(req);
  if (!session) {
    return NextResponse.json({ authenticated: false, configured: true });
  }

  return NextResponse.json({
    authenticated: true,
    configured: true,
    expiresAt: session.exp * 1000,
  });
}
