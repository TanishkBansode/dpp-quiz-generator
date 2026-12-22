import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { extractQuestionsFromPdfBytes, getGeminiApiKeys } from '@/lib/gemini';
import { assertSameOrigin, checkRateLimit, getClientIp, jsonError } from '@/lib/security';

const DEFAULT_MAX_CHUNK_BYTES = 4 * 1024 * 1024; // 4 MiB conservative default until benchmarked on target host

function getMaxChunkBytes(): number {
  const raw = Number(process.env.MAX_PDF_CHUNK_BYTES);
  if (Number.isFinite(raw) && raw >= 256 * 1024 && raw <= 15 * 1024 * 1024) {
    return Math.floor(raw);
  }
  return DEFAULT_MAX_CHUNK_BYTES;
}

function hasPdfMagicBytes(bytes: Uint8Array): boolean {
  // "%PDF-" = 0x25 0x50 0x44 0x46 0x2D
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

export async function POST(req: Request) {
  const csrfErr = assertSameOrigin(req, { requireJson: true, allowMultipart: true });
  if (csrfErr) return csrfErr;

  const authErr = await requireAdmin(req);
  if (authErr) return authErr;

  const rate = checkRateLimit(`gemini-extract:${getClientIp(req)}`, 20, 60_000);
  if (!rate.allowed) {
    const res = jsonError('Rate limit reached for PDF extraction. Please wait briefly.', 429, 'RATE_LIMITED');
    res.headers.set('Retry-After', String(rate.retryAfterSec));
    return res;
  }

  if (getGeminiApiKeys().length === 0) {
    return jsonError('GEMINI_API_KEY is not configured.', 503, 'AI_NOT_CONFIGURED');
  }

  try {
    const contentType = req.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('multipart/form-data')) {
      return jsonError(
        'Expected multipart/form-data PDF chunk upload. Base64 JSON uploads are no longer accepted.',
        415,
        'UNSUPPORTED_MEDIA_TYPE',
      );
    }

    const maxBytes = getMaxChunkBytes();
    const contentLength = Number(req.headers.get('content-length') || '0');
    if (Number.isFinite(contentLength) && contentLength > maxBytes + 64 * 1024) {
      return jsonError(
        `PDF chunk exceeds the configured ${(maxBytes / 1024 / 1024).toFixed(1)} MB limit.`,
        413,
        'CHUNK_TOO_LARGE',
      );
    }

    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return jsonError('Missing PDF file field ("file").', 400, 'INVALID_INPUT');
    }

    if (file.size === 0 || file.size > maxBytes) {
      return jsonError(
        `PDF chunk must be between 1 byte and ${(maxBytes / 1024 / 1024).toFixed(1)} MB.`,
        file.size > maxBytes ? 413 : 400,
        file.size > maxBytes ? 'CHUNK_TOO_LARGE' : 'INVALID_INPUT',
      );
    }

    const pdfBytes = new Uint8Array(await file.arrayBuffer());
    if (!hasPdfMagicBytes(pdfBytes)) {
      return jsonError('Uploaded file is not a valid PDF document.', 400, 'INVALID_PDF');
    }

    const result = await extractQuestionsFromPdfBytes(pdfBytes);
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error extracting questions:', error);
    const message = error instanceof Error ? error.message : 'Failed to extract questions.';
    return jsonError(message, 500, 'EXTRACT_ERROR');
  }
}
