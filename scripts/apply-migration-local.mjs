/** Applies a SQL file from supabase/migrations to the live DB via DATABASE_URL.
 *  Usage: node scripts/apply-migration-local.mjs <file.sql>
 *  (tries ssl prefer, then plain — the pooler accepts both depending on tier) */
import postgres from 'postgres';
import { readFileSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
for (const file of [ROOT + '.env.local', ROOT + '.env']) {
  try {
    const text = readFileSync(file, 'utf8');
    for (const line of text.split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } catch { /* optional */ }
}
const file = process.argv[2];
if (!file) { console.error('usage: node scripts/apply-migration-local.mjs <file.sql>'); process.exit(1); }
const sqlText = readFileSync(file, 'utf8');
let lastErr;
for (const ssl of ['prefer', false]) {
  const sql = postgres(process.env.DATABASE_URL, { max: 1, ssl });
  try {
    await sql.unsafe(sqlText);
    console.log('Applied', file, 'with ssl=' + String(ssl));
    await sql.end();
    process.exit(0);
  } catch (e) {
    lastErr = e;
    try { await sql.end(); } catch { /* ignore */ }
  }
}
console.error('Failed:', lastErr);
process.exit(1);
