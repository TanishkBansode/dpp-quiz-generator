import { NextResponse } from 'next/server';

const DEFAULT_RATE_WINDOW_MS = 60_000;

interface Bucket {
  count: number;
  resetAt: number;
}

// Note: In serverless/Workers environments this map is per-isolate (best-effort).
// Pair with an edge WAF rate-limiting rule (e.g., Cloudflare Rate Limiting Rules)
// on /api/admin/login and /api/quiz/flag in production.
const rateBuckets = new Map<string, Bucket>();

export function getClientIp(req: Request): string {
  const cfIp = req.headers.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim();
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number = DEFAULT_RATE_WINDOW_MS,
  now: number = Date.now(),
): { allowed: boolean; retryAfterSec: number } {
  // Opportunistic cleanup to keep isolate memory bounded
  if (rateBuckets.size > 500) {
    for (const [k, b] of rateBuckets) {
      if (b.resetAt <= now) rateBuckets.delete(k);
    }
  }

  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export function resetRateLimitsForTests() {
  rateBuckets.clear();
}

export function getAllowedOrigins(req: Request): Set<string> {
  const origins = new Set<string>();
  let reqProtocol = 'https:';
  try {
    const parsedUrl = new URL(req.url);
    reqProtocol = parsedUrl.protocol;
    origins.add(parsedUrl.origin);
  } catch {
    // ignore malformed URL
  }

  const host = req.headers.get('host')?.trim();
  if (host) {
    try {
      origins.add(new URL(`${reqProtocol}//${host}`).origin);
    } catch {
      // ignore invalid host header
    }
  }

  const configured = process.env.ALLOWED_ORIGIN;
  if (configured) {
    for (const raw of configured.split(',')) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      try {
        origins.add(new URL(trimmed).origin);
      } catch {
        // ignore invalid origin entry
      }
    }
  }
  return origins;
}

/**
 * Validates Origin and Sec-Fetch-Site headers for state-changing endpoints
 * to prevent CSRF attacks.
 */
export function assertSameOrigin(
  req: Request,
  options: { requireJson?: boolean; allowMultipart?: boolean } = {},
): NextResponse | null {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return null;
  }

  const fetchSite = req.headers.get('sec-fetch-site');
  if (fetchSite === 'cross-site') {
    return NextResponse.json({ error: 'Cross-site requests are not permitted.' }, { status: 403 });
  }

  const origin = req.headers.get('origin');
  if (origin) {
    const allowed = getAllowedOrigins(req);
    let normalized = '';
    try {
      normalized = new URL(origin).origin;
    } catch {
      return NextResponse.json({ error: 'Invalid Origin header.' }, { status: 403 });
    }
    if (!allowed.has(normalized)) {
      return NextResponse.json({ error: 'Origin not allowed.' }, { status: 403 });
    }
  }

  const requireJson = options.requireJson ?? true;
  if (requireJson) {
    const contentType = req.headers.get('content-type') || '';
    const isJson = contentType.toLowerCase().includes('application/json');
    const isMultipart =
      Boolean(options.allowMultipart) && contentType.toLowerCase().includes('multipart/form-data');
    if (!isJson && !isMultipart) {
      return NextResponse.json(
        { error: 'Unsupported Content-Type. Expected application/json.' },
        { status: 415 },
      );
    }
  }

  return null;
}

const SAFE_ID_REGEX = /^[A-Za-z0-9_-]{1,128}$/;

export function isValidId(id: string): boolean {
  return SAFE_ID_REGEX.test(id);
}

export async function readJsonWithLimit<T = unknown>(
  req: Request,
  maxBytes: number,
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  const contentLength = req.headers.get('content-length');
  if (contentLength) {
    const parsedLen = Number(contentLength);
    if (Number.isFinite(parsedLen) && parsedLen > maxBytes) {
      return {
        ok: false,
        response: NextResponse.json({ error: 'Request payload is too large.' }, { status: 413 }),
      };
    }
  }

  let text: string;
  try {
    text = await req.text();
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Failed to read request body.' }, { status: 400 }),
    };
  }

  const byteLen = new TextEncoder().encode(text).byteLength;
  if (byteLen > maxBytes) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Request payload is too large.' }, { status: 413 }),
    };
  }

  try {
    return { ok: true, data: JSON.parse(text) as T };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 }),
    };
  }
}

export function jsonError(message: string, status: number, code?: string) {
  return NextResponse.json(code ? { error: message, code } : { error: message }, { status });
}
