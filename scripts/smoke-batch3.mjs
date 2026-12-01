/** One-shot smoke test for batch 3 (items / approval / mute / anon privacy).
 *  BASE=http://localhost:3100 node scripts/smoke-batch3.mjs
 * Creates + confirms + signs in a test user, exercises the new routes,
 * then deletes every test row and the test auth user.
 */
import { readFileSync } from 'node:fs';
import pg from 'postgres';

const ROOT = new URL('..', import.meta.url).pathname;
for (const f of ['.env.local', '.env']) {
  try {
    for (const line of readFileSync(ROOT + f, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } catch {}
}
const BASE = process.env.BASE || 'http://localhost:3100';
const { SUPABASE_URL, DATABASE_URL } = process.env;
const sql = pg(DATABASE_URL, { ssl: 'prefer', max: 2 });

const EMAIL = 'vibe.b3c' + Date.now() + '@gmail.com';
// pre-clean leftovers from crashed runs
{
  const g = await sql`select id from groups where name = 'Smoke B3'`;
  for (const row of g) {
    await sql`delete from expenses where group_id = ${row.id}`;
    await sql`delete from members where group_id = ${row.id}`;
    await sql`delete from group_notification_mutes where group_id = ${row.id}`;
    await sql`delete from groups where id = ${row.id}`;
  }
  await sql`delete from auth.identities where email = ${EMAIL}`;
  await sql`delete from auth.users where email = ${EMAIL}`;
}
const PASS = 'test1234';
let cookie = null;
let failures = 0;
const ok = (cond, label) => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}`); if (!cond) failures++; };

async function api(path, opts = {}, auth = true) {
  const res = await fetch(BASE + path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(auth && cookie ? { Cookie: cookie } : {}), ...(opts.headers || {}) },
  });
  let body = null;
  try { body = await res.json(); } catch {}
  return { status: res.status, body };
}

// ---- 0. anon privacy ----
let r = await api('/api/groups', {}, false);
ok(r.status === 200 && Array.isArray(r.body.groups) && r.body.groups.length === 0 && r.body.signedIn === false, 'anon /api/groups returns zero groups');
for (const p of ['/', '/groups', '/wrapped', '/groups/73fcd0a1-f5e3-47b6-a487-95efabef7d69']) {
  const res = await fetch(BASE + p);
  ok(res.status === 200, `anon page ${p} → 200`);
}
r = await api('/api/groups/73fcd0a1-f5e3-47b6-a487-95efabef7d69/mute', { method: 'POST', body: JSON.stringify({ muted: true }) }, false);
ok(r.status === 401, 'anon mute → 401');
r = await api('/api/groups/73fcd0a1-f5e3-47b6-a487-95efabef7d69/expenses/11111111-2222-4333-8444-555555555555/approve', { method: 'POST' }, false);
if (r.status !== 401) console.log('  approve anon got', r.status, JSON.stringify(r.body));
ok(r.status === 401, 'anon approve → 401');

// ---- 1. test user ----
const su = await fetch(`${SUPABASE_URL}/auth/v1/signup`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: process.env.SUPABASE_SERVICE_ROLE_KEY }, body: JSON.stringify({ email: EMAIL, password: PASS }) });
if (!su.ok) console.log('  signup', su.status, JSON.stringify(await su.json()).slice(0, 200));
await sql`update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where email = ${EMAIL}`;
let res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: process.env.SUPABASE_SERVICE_ROLE_KEY }, body: JSON.stringify({ email: EMAIL, password: PASS }) });
const authBody = await res.json();
if (!authBody.access_token) console.log('  signin got', JSON.stringify(authBody).slice(0, 300));
ok(Boolean(authBody.access_token), 'test user signed in');
const session = JSON.stringify({ access_token: authBody.access_token, refresh_token: authBody.refresh_token ?? '', expires_at: authBody.expires_at, token_type: 'bearer', user: authBody.user });
cookie = `sb-austcyallfpgryckxyog-auth-token=base64-${Buffer.from(session, 'utf8').toString('base64url')}`;
const uid = authBody.user.id;

// ---- 2. create group with requireApproval ----
r = await api('/api/groups', { method: 'POST', body: JSON.stringify({ name: 'Smoke B3', description: 'batch3', baseCurrency: 'INR', requireApproval: true }) });
if (!(r.status === 201 && r.body.data)) console.log('  create group got', r.status, JSON.stringify(r.body));
ok(r.status === 201 && r.body.data, 'create group (requireApproval:true)');
const gid = r.body.data._id ?? r.body.data.id;
ok(r.body.data.requireApproval === true, 'group.requireApproval persisted');
const mid = r.body.data.members[0].id;

// ---- 3. normal expense as owner → approved ----
r = await api(`/api/groups/${gid}/expenses`, { method: 'POST', body: JSON.stringify({ description: 'Dinner', amount: 500, currency: 'INR', paidBy: mid, splitMethod: 'equal', participants: [mid], date: new Date().toISOString() }) });
if (!(r.body.expense?.status === 'approved')) console.log('  expense1 got', r.status, JSON.stringify(r.body));
ok((r.status === 200 || r.status === 201) && r.body.expense?.status === 'approved', 'owner expense → status approved');
const e1 = r.body.expense.id;

// ---- 4. itemized expense ----
r = await api(`/api/groups/${gid}/expenses`, { method: 'POST', body: JSON.stringify({
  description: 'Itemized taxi', amount: 400, currency: 'INR', paidBy: mid, splitMethod: 'items',
  items: [{ name: 'Airport leg', amount: 250, assignedTo: [mid] }, { name: 'Hotel leg', amount: 150, assignedTo: [mid] }],
  participants: [mid], date: new Date().toISOString(),
}) });
if (!(r.body.expense?.splitMethod === 'items')) console.log('  expense2 got', r.status, JSON.stringify(r.body));
ok((r.status === 200 || r.status === 201) && r.body.expense?.splitMethod === 'items', 'itemized expense created');
const e2 = r.body.expense.id;
r = await api(`/api/groups/${gid}`);
const got = (r.body.group.expenses ?? []).find((e) => e.id === e2);
ok(Array.isArray(got?.items) && got.items.length === 2 && got.items[0].name === 'Airport leg', 'GET group returns items');

// ---- 5. pending → approve flow ----
await sql`update expenses set status = 'pending' where id = ${e2}`;
r = await api(`/api/groups/${gid}`);
ok((r.body.group.expenses ?? []).find((e) => e.id === e2)?.status === 'pending', 'expense reads back as pending');
r = await api(`/api/groups/${gid}/expenses/${e2}/approve`, { method: 'POST' });
ok(r.status === 200 && r.body.expense?.status === 'approved', 'POST approve → approved');
r = await api(`/api/groups/${gid}/expenses/${e2}/approve`, { method: 'POST' });
ok(r.status === 400 || r.status === 200, 're-approve handled gracefully');

// ---- 6. mute toggle ----
r = await api(`/api/groups/${gid}/mute`, { method: 'POST', body: JSON.stringify({ muted: true }) });
ok(r.status === 200 && r.body.muted === true, 'mute on');
r = await api(`/api/groups/${gid}/mute`, {}, true);
ok(r.body.muted === true, 'mute reads back true');
r = await api(`/api/groups/${gid}/mute`, { method: 'POST', body: JSON.stringify({ muted: false }) });
ok(r.body.muted === false, 'mute off');
r = await api(`/api/groups/${gid}/mute`, { method: 'POST', body: JSON.stringify({ muted: true }) }, false);
ok(r.status === 401, 'anon mute → 401 (repeat)');

// ---- 7. requireApproval off via PUT ----
r = await api(`/api/groups/${gid}`, { method: 'PUT', body: JSON.stringify({ requireApproval: false }) });
ok(r.status === 200 && r.body.group?.requireApproval === false, 'PUT requireApproval:false');

// ---- cleanup ----
await sql`delete from expenses where group_id = ${gid}`;
await sql`delete from members where group_id = ${gid}`;
await sql`delete from group_notification_mutes where group_id = ${gid}`;
await sql`delete from groups where id = ${gid}`;
await sql`delete from auth.identities where user_id = ${uid}`;
await sql`delete from auth.users where id = ${uid}`;
console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILURES`);
await sql.end();
process.exit(failures === 0 ? 0 : 1);
