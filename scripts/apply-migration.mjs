/** Applies a SQL file from supabase/migrations to the live DB via DATABASE_URL. */
import postgres from 'postgres';
import { readFileSync } from 'node:fs';
import { config } from 'node:process';

for (const file of ['.env.local', '.env']) {
  try {
    const text = readFileSync(file, 'utf8');
    for (const line of text.split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !config[m[1]]) config[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } catch { /* optional */ }
}
const file = process.argv[2];
if (!file) { console.error('usage: node scripts/apply-migration.mjs <file.sql>'); process.exit(1); }
const sql = postgres(process.env.DATABASE_URL, { max: 1, ssl: 'require' });
await sql.unsafe(readFileSync(file, 'utf8'));
const tables = await sql`select table_name from information_schema.tables where table_schema='public' order by 1`;
console.log('Applied', file, '— tables:', tables.map((t) => t.table_name).join(', '));
await sql.end();
