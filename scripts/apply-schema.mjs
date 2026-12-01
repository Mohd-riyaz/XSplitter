/**
 * Applies supabase/schema.sql to the project database using DATABASE_URL.
 *
 *   npm run db:setup
 *
 * Requires DATABASE_URL in .env (Supabase: Settings -> Database -> Connection string,
 * use the "Session pooler" or "Transaction pooler" URI, port 6543).
 */
import postgres from 'postgres';
import { readFileSync } from 'node:fs';
import { config } from 'node:process';

// load .env / .env.local without dependencies
for (const file of ['.env.local', '.env']) {
  try {
    const text = readFileSync(file, 'utf8');
    for (const line of text.split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !config[m[1]]) config[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } catch { /* file optional */ }
}

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set. Add it to .env (Supabase pooler connection string, port 6543).');
  process.exit(1);
}

const sql = postgres(process.env.DATABASE_URL, { max: 1, ssl: 'require' });
const schema = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8');

await sql.unsafe(schema);
const tables = await sql`
  select table_name from information_schema.tables
  where table_schema = 'public' order by 1
`;
console.log('Schema applied. Tables:', tables.map((t) => t.table_name).join(', '));
await sql.end();
