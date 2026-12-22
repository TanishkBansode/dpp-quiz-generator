import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getFirestoreConfig, runQuery } from '@/lib/firestore-rest';
import { mapReportRecord } from '@/lib/quiz-repository';
import { ReportStatusSchema } from '@/lib/schemas';
import { jsonError } from '@/lib/security';

export async function GET(req: Request) {
  const authErr = await requireAdmin(req);
  if (authErr) return authErr;

  try {
    const fsConfig = getFirestoreConfig();
    if (!fsConfig.configured) {
      return jsonError(fsConfig.reason, 503, 'DB_NOT_CONFIGURED');
    }

    const url = new URL(req.url);
    const statusParam = url.searchParams.get('status') || 'pending';
    const limitRaw = Number(url.searchParams.get('limit') || '50');
    const limit = Number.isFinite(limitRaw) ? Math.min(100, Math.max(1, Math.floor(limitRaw))) : 50;

    const filters = [];
    if (statusParam !== 'all') {
      const parsedStatus = ReportStatusSchema.safeParse(statusParam);
      if (!parsedStatus.success) {
        return jsonError('Invalid status filter.', 400, 'INVALID_INPUT');
      }
      filters.push({ field: 'status', op: 'EQUAL' as const, value: parsedStatus.data });
    }

    const docs = await runQuery(fsConfig.config, '', {
      collectionId: 'reports',
      filters: filters.length > 0 ? filters : undefined,
      orderBy: { field: 'createdAt', direction: 'DESCENDING' },
      limit,
    });

    const reports = docs.map(mapReportRecord);

    // Fetch lightweight pending count for admin badges
    const pendingDocs = await runQuery(fsConfig.config, '', {
      collectionId: 'reports',
      filters: [{ field: 'status', op: 'EQUAL', value: 'pending' }],
      selectFields: ['status'],
      limit: 200,
    });

    const res = NextResponse.json({
      reports,
      pendingCount: pendingDocs.length,
    });
    res.headers.set('Cache-Control', 'no-store');
    return res;
  } catch (error) {
    console.error('Error fetching reports:', error);
    return jsonError('Failed to fetch reports.', 500, 'DB_ERROR');
  }
}
