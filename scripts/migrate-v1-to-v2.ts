/**
 * Idempotent v1 -> v2 Firestore migration script.
 *
 * Moves legacy `quizzes/{id}.questions[]` arrays into bounded individual documents
 * at `quizzes/{id}/questions/q_0001`, `q_0002`, ... while KEEPING the legacy
 * array untouched during the rollback verification window.
 *
 * Defaults to --dry-run. Requires --confirm-project=<id> when executing writes.
 *
 * Usage:
 *   npx tsx scripts/migrate-v1-to-v2.ts --dry-run
 *   npx tsx scripts/migrate-v1-to-v2.ts --execute --confirm-project=YOUR_ID --quiz-id=CANARY_ID
 *   npx tsx scripts/migrate-v1-to-v2.ts --execute --confirm-project=YOUR_ID
 */
import crypto from 'node:crypto';
import {
  commitBatch,
  getFirestoreConfig,
  listAllInCollection,
  type BatchWriteOp,
  type PlainObject,
} from '../lib/firestore-rest';
import {
  computePaperCounters,
  formatQuestionId,
  mapQuestionRecord,
  stripTransientQuestionFields,
} from '../lib/quiz-repository';

function parseArg(name: string): string | undefined {
  const prefix = `--${name}=`;
  const match = process.argv.find(a => a.startsWith(prefix));
  return match ? match.slice(prefix.length) : undefined;
}

function hashQuestions(questions: Array<{ question: string; options: { A: string; B: string; C: string; D: string }; correctOption: string | null }>): string {
  const canonical = questions.map(q => ({
    q: q.question,
    o: q.options,
    c: q.correctOption,
  }));
  return crypto.createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}

async function main() {
  const execute = process.argv.includes('--execute');
  const confirmProject = parseArg('confirm-project');
  const targetQuizId = parseArg('quiz-id');

  const fsCfg = getFirestoreConfig();
  if (!fsCfg.configured) {
    console.error('Error:', fsCfg.reason);
    process.exit(1);
  }

  if (execute && confirmProject !== fsCfg.config.projectId) {
    console.error(
      `Refusing to execute writes without matching --confirm-project=${fsCfg.config.projectId}`,
    );
    process.exit(1);
  }

  console.log(`Mode: ${execute ? 'EXECUTE (writing v2 subcollections, keeping legacy array)' : 'DRY-RUN'}`);
  console.log(`Project: ${fsCfg.config.projectId}`);

  const quizzes = await listAllInCollection(fsCfg.config, 'quizzes', { pageSize: 200 });
  const filtered = targetQuizId ? quizzes.filter(q => q.id === targetQuizId) : quizzes;

  if (filtered.length === 0) {
    console.log('No matching quizzes found.');
    return;
  }

  let migrated = 0;
  let skipped = 0;

  for (const quiz of filtered) {
    const legacyRaw = Array.isArray(quiz.data.questions) ? (quiz.data.questions as PlainObject[]) : null;
    if (!legacyRaw || legacyRaw.length === 0) {
      console.log(`[SKIP] ${quiz.id} — no legacy questions array (schemaVersion=${quiz.data.schemaVersion ?? 1})`);
      skipped++;
      continue;
    }

    const mapped = legacyRaw.map((q, idx) => mapQuestionRecord(q, formatQuestionId(idx), idx));
    const expectedHash = hashQuestions(mapped);
    const counters = computePaperCounters(mapped);

    console.log(
      `[${execute ? 'MIGRATE' : 'PLAN'}] ${quiz.id} ("${String(quiz.data.title ?? '')}") — ${mapped.length} questions, ${counters.solvedCount} solved, hash=${expectedHash.slice(0, 12)}`,
    );

    if (!execute) {
      migrated++;
      continue;
    }

    const now = new Date().toISOString();
    const ops: BatchWriteOp[] = mapped.map(q => ({
      type: 'set',
      path: `quizzes/${quiz.id}/questions/${formatQuestionId(q.order)}`,
      data: {
        ...stripTransientQuestionFields(q),
        updatedAt: now,
      },
    }));

    ops.push({
      type: 'patch',
      path: `quizzes/${quiz.id}`,
      data: {
        schemaVersion: 2,
        status: quiz.data.status === 'draft' || quiz.data.status === 'deleting' ? quiz.data.status : 'published',
        questionCount: counters.questionCount,
        solvedCount: counters.solvedCount,
        keyConflictCount: counters.keyConflictCount,
        legacyQuestionsPresent: true, // keep legacy array intact for rollback window
        updatedAt: new Date(now),
      },
    });

    await commitBatch(fsCfg.config, ops);

    // Post-migration invariant verification
    const written = await listAllInCollection(fsCfg.config, `quizzes/${quiz.id}/questions`, {
      pageSize: 200,
    });
    const writtenMapped = written
      .map((d, idx) => mapQuestionRecord(d.data, d.id, idx))
      .sort((a, b) => a.order - b.order);
    const actualHash = hashQuestions(writtenMapped);

    if (writtenMapped.length !== mapped.length || actualHash !== expectedHash) {
      throw new Error(
        `Verification failed for quiz ${quiz.id}: expected ${mapped.length} docs (${expectedHash}), got ${writtenMapped.length} (${actualHash}).`,
      );
    }
    console.log(`  ✓ Verified ${writtenMapped.length} docs (checksum matched)`);
    migrated++;
  }

  console.log(`\nSummary: ${migrated} ${execute ? 'migrated' : 'planned'}, ${skipped} skipped.`);
}

main().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
