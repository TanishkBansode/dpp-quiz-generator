# Firestore v1 → v2 Migration Guide

## Schema Change Summary
- **v1 (legacy):** Unbounded `questions[]` array embedded inside `quizzes/{id}` (risks hitting Firestore's 1 MiB limit, over-fetching on `/`, and lost-update race conditions).
- **v2:** Lightweight metadata on `quizzes/{id}` (`schemaVersion: 2`, `status`, `questionCount`, `solvedCount`, `keyConflictCount`) + individual question documents at `quizzes/{id}/questions/q_0001`, `q_0002`, ….

## Safe Runbook
1. **Take a verified read-only backup:**
   ```bash
   npx tsx scripts/backup-firestore.ts --out ./backups
   ```
   Verify the `.sha256` checksum and document counts against the Firebase Console.
2. **Dry run:**
   ```bash
   npx tsx scripts/migrate-v1-to-v2.ts --dry-run
   ```
3. **Canary migrate a single paper:**
   ```bash
   npx tsx scripts/migrate-v1-to-v2.ts --execute --confirm-project=<PROJECT_ID> --quiz-id=<QUIZ_ID>
   ```
   Open `/quiz/<QUIZ_ID>` and `/admin/quiz/<QUIZ_ID>` to verify rendering and edits.
4. **Migrate all remaining papers (idempotent):**
   ```bash
   npx tsx scripts/migrate-v1-to-v2.ts --execute --confirm-project=<PROJECT_ID>
   ```
5. **Rollback (instant):**
   Legacy `questions[]` arrays are kept untouched (`legacyQuestionsPresent: true`). Set `READ_MODE=legacy` in your hosting environment to immediately serve v1 arrays again.
6. **Cleanup:**
   Only after 1–2 weeks of verified v2 operation and a fresh backup, remove legacy `questions[]` fields in a separate approved script.
