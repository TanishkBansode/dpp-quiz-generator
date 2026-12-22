/**
 * Read-only Firestore backup script exporting `quizzes` (including subcollection
 * `questions`) and `reports` into a timestamped JSON file with a SHA-256 checksum.
 *
 * Usage:
 *   FIREBASE_PROJECT_ID=... FIREBASE_CLIENT_EMAIL=... FIREBASE_PRIVATE_KEY=... \
 *     npx tsx scripts/backup-firestore.ts --out ./backups
 *
 * Safety: read-only, never modifies Firestore.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { getFirestoreConfig, listAllInCollection } from '../lib/firestore-rest';

async function main() {
  const outIdx = process.argv.indexOf('--out');
  const outDir = outIdx !== -1 && process.argv[outIdx + 1] ? process.argv[outIdx + 1] : './backups';

  const fsCfg = getFirestoreConfig();
  if (!fsCfg.configured) {
    console.error('Error:', fsCfg.reason);
    process.exit(1);
  }

  console.log(`Backing up Firestore project: ${fsCfg.config.projectId}`);
  const quizzes = await listAllInCollection(fsCfg.config, 'quizzes', { pageSize: 200 });
  const reports = await listAllInCollection(fsCfg.config, 'reports', { pageSize: 200 });

  const quizzesWithSub = [];
  for (const quiz of quizzes) {
    const subQuestions = await listAllInCollection(
      fsCfg.config,
      `quizzes/${quiz.id}/questions`,
      { pageSize: 200 },
    );
    quizzesWithSub.push({
      ...quiz,
      subQuestions,
    });
  }

  const payload = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      projectId: fsCfg.config.projectId,
      counts: {
        quizzes: quizzes.length,
        reports: reports.length,
        subQuestions: quizzesWithSub.reduce((sum, q) => sum + q.subQuestions.length, 0),
      },
      quizzes: quizzesWithSub,
      reports,
    },
    null,
    2,
  );

  const checksum = crypto.createHash('sha256').update(payload).digest('hex');
  fs.mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filePath = path.join(outDir, `dpp-backup-${fsCfg.config.projectId}-${stamp}.json`);
  fs.writeFileSync(filePath, payload, 'utf8');
  fs.writeFileSync(`${filePath}.sha256`, `${checksum}  ${path.basename(filePath)}\n`, 'utf8');

  console.log(`Backup written: ${filePath}`);
  console.log(`SHA-256: ${checksum}`);
  console.log(`Counts: ${quizzes.length} quizzes, ${reports.length} reports`);
}

main().catch(err => {
  console.error('Backup failed:', err);
  process.exit(1);
});
