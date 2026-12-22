import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { getFirestoreConfig } from '@/lib/firestore-rest';
import { listPapers } from '@/lib/quiz-repository';
import { SubjectSchema } from '@/lib/schemas';
import { jsonError } from '@/lib/security';

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const wantsDrafts = url.searchParams.get('includeDrafts') === '1';
    let includeDrafts = false;
    if (wantsDrafts) {
      const session = await getAdminSession(req);
      if (!session) {
        return jsonError('Unauthorized', 401, 'UNAUTHORIZED');
      }
      includeDrafts = true;
    }

    const fsConfig = getFirestoreConfig();
    if (!fsConfig.configured) {
      return jsonError(fsConfig.reason, 503, 'DB_NOT_CONFIGURED');
    }

    const limitParam = Number(url.searchParams.get('limit') || '100');
    const limit = Number.isFinite(limitParam) ? Math.min(200, Math.max(1, Math.floor(limitParam))) : 100;

    const subjectRaw = url.searchParams.get('subject');
    let subject: 'physics' | 'chemistry' | 'math' | 'biology' | 'mixed' | undefined;
    if (subjectRaw && subjectRaw !== 'all') {
      const parsed = SubjectSchema.safeParse(subjectRaw);
      if (!parsed.success) return jsonError('Invalid subject filter.', 400);
      subject = parsed.data;
    }

    const papers = await listPapers(fsConfig.config, { includeDrafts, limit, subject });
    const res = NextResponse.json(papers);
    if (!includeDrafts) {
      res.headers.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    } else {
      res.headers.set('Cache-Control', 'no-store');
    }
    return res;
  } catch (error) {
    console.error('Error listing papers:', error);
    return jsonError('Failed to load papers.', 500, 'DB_ERROR');
  }
}
