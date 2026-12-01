/**
 * Google Sheets sync — OAuth2 (installed-app/web flow) + Sheets API v4.
 *
 * Env required:
 *   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET,
 *   GOOGLE_REDIRECT_URI (default: <origin>/api/integrations/google/callback)
 *
 * The consent screen + API enablement happen in Google Cloud Console;
 * this module implements the redirect / code-exchange / refresh / push.
 */
import { supabaseAdmin, type ApiGroup } from '@/lib/db';
import { expenseInBase } from '@/utils/currency';

const SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';

export interface SheetLink {
  id: string;
  userId: string;
  groupId: string;
  spreadsheetId: string;
  sheetName: string;
  hasTokens: boolean;
  lastSyncedAt: string | null;
  lastSyncStatus: string | null;
  createdAt: string;
}

function clientId() { return process.env.GOOGLE_CLIENT_ID ?? ''; }
function clientSecret() { return process.env.GOOGLE_CLIENT_SECRET ?? ''; }
export function redirectUri(origin: string) {
  return process.env.GOOGLE_REDIRECT_URI || `${origin}/api/integrations/google/callback`;
}
export function sheetsConfigured(): boolean {
  return Boolean(clientId() && clientSecret());
}

/** Build the Google consent URL. state = userId:groupId:nonce */
export function getAuthUrl(origin: string, userId: string, groupId: string): string {
  const state = `${userId}:${groupId}:${crypto.randomUUID()}`;
  const params = new URLSearchParams({
    client_id: clientId(),
    redirect_uri: redirectUri(origin),
    response_type: 'code',
    scope: SCOPE,
    access_type: 'offline',
    include_granted_scopes: 'true',
    prompt: 'consent',
    state,
  });
  return `${AUTH_URL}?${params.toString()}`;
}

export function parseState(state: string): { userId: string; groupId: string } | null {
  const parts = String(state ?? '').split(':');
  if (parts.length < 3) return null;
  return { userId: parts[0], groupId: parts[1] };
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
}

export async function exchangeCode(code: string, origin: string): Promise<TokenResponse> {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId(),
      client_secret: clientSecret(),
      redirect_uri: redirectUri(origin),
      grant_type: 'authorization_code',
    }),
  });
  if (!res.ok) throw new Error(`Google token exchange failed (${res.status})`);
  return res.json() as Promise<TokenResponse>;
}

async function refreshAccessToken(refreshToken: string): Promise<TokenResponse> {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId(),
      client_secret: clientSecret(),
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  if (!res.ok) throw new Error(`Google token refresh failed (${res.status})`);
  return res.json() as Promise<TokenResponse>;
}

// ---- link storage ----

export async function getSheetLink(groupId: string): Promise<SheetLink | null> {
  const sb = supabaseAdmin();
  const { data } = await sb.from('google_sheet_links').select('*').eq('group_id', groupId).maybeSingle();
  if (!data) return null;
  return {
    id: data.id, userId: data.user_id, groupId: data.group_id, spreadsheetId: data.spreadsheet_id,
    sheetName: data.sheet_name, hasTokens: Boolean(data.refresh_token || data.access_token),
    lastSyncedAt: data.last_synced_at, lastSyncStatus: data.last_sync_status, createdAt: data.created_at,
  };
}

export async function upsertSheetLink(input: {
  userId: string; groupId: string; spreadsheetId: string; sheetName?: string;
  accessToken?: string | null; refreshToken?: string | null; tokenExpiresAt?: string | null;
}): Promise<SheetLink> {
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from('google_sheet_links')
    .upsert({
      user_id: input.userId,
      group_id: input.groupId,
      spreadsheet_id: input.spreadsheetId,
      sheet_name: input.sheetName || 'Expenses',
      access_token: input.accessToken ?? null,
      refresh_token: input.refreshToken ?? null,
      token_expires_at: input.tokenExpiresAt ?? null,
    }, { onConflict: 'group_id' })
    .select('*')
    .single();
  if (error) throw error;
  return {
    id: data.id, userId: data.user_id, groupId: data.group_id, spreadsheetId: data.spreadsheet_id,
    sheetName: data.sheet_name, hasTokens: Boolean(data.refresh_token || data.access_token),
    lastSyncedAt: data.last_synced_at, lastSyncStatus: data.last_sync_status, createdAt: data.created_at,
  };
}

export async function deleteSheetLink(groupId: string): Promise<void> {
  const sb = supabaseAdmin();
  await sb.from('google_sheet_links').delete().eq('group_id', groupId);
}

async function markSync(groupId: string, status: string): Promise<void> {
  const sb = supabaseAdmin();
  await sb.from('google_sheet_links').update({ last_synced_at: new Date().toISOString(), last_sync_status: status.slice(0, 200) }).eq('group_id', groupId);
}

/** Ensure a fresh access token for the link; refreshes if expired. */
async function validAccessToken(link: SheetLink): Promise<string | null> {
  const sb = supabaseAdmin();
  const { data } = await sb.from('google_sheet_links').select('access_token, refresh_token, token_expires_at').eq('group_id', link.groupId).maybeSingle();
  if (!data) return null;
  const expiresAt = data.token_expires_at ? new Date(data.token_expires_at).getTime() : 0;
  if (data.access_token && expiresAt > Date.now() + 60_000) return data.access_token;
  if (!data.refresh_token) return null;
  const t = await refreshAccessToken(data.refresh_token);
  const newExpires = new Date(Date.now() + (t.expires_in ?? 3600) * 1000).toISOString();
  await sb.from('google_sheet_links').update({ access_token: t.access_token, token_expires_at: newExpires }).eq('group_id', link.groupId);
  return t.access_token;
}

// ---- sync ----

/** Extract a spreadsheet id from a full URL or return the raw id. */
export function parseSpreadsheetId(input: string): string | null {
  const t = input.trim();
  const m = t.match(/\/d\/([a-zA-Z0-9-_]{20,})/);
  if (m) return m[1];
  return /^[a-zA-Z0-9-_]{20,}$/.test(t) ? t : null;
}

function sheetRows(group: ApiGroup): (string | number)[][] {
  const base = group.baseCurrency;
  const header = ['Date', 'Description', 'Category', 'Amount', 'Currency', `Amount (${base})`, 'Paid by', 'Split method', 'Participants', 'Tags', 'Status'];
  const rows: (string | number)[][] = [header];
  const nameOf = (id: string) => group.members.find((m) => m.id === id)?.name ?? id;
  for (const e of [...group.expenses].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())) {
    rows.push([
      new Date(e.date).toISOString().slice(0, 10),
      e.description,
      e.category,
      e.amount,
      e.currency,
      Math.round(expenseInBase(e as never, base as never) * 100) / 100,
      nameOf(e.paidBy),
      e.splitMethod,
      (e.participants ?? []).map(nameOf).join(', '),
      (e.tags ?? []).map((t) => '#' + t).join(' '),
      e.status ?? 'approved',
    ]);
  }
  return rows;
}

/** Push the full expense table to the linked sheet (overwrites the range). */
export async function syncGroupToSheet(group: ApiGroup): Promise<{ rows: number }> {
  const link = await getSheetLink(group._id);
  if (!link) throw new Error('No sheet linked to this group');
  const token = await validAccessToken(link);
  if (!token) throw new Error('Google not connected — reconnect in the Sheets panel');
  const range = `${encodeURIComponent(link.sheetName)}!A1`;
  try {
    // clear then write (keeps the sheet tidy, no leftover rows)
    await fetch(`${SHEETS_API}/${link.spreadsheetId}/values/${range}:clear`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const rows = sheetRows(group);
    const res = await fetch(`${SHEETS_API}/${link.spreadsheetId}/values/${range}?valueInputOption=RAW`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ range: `${link.sheetName}!A1`, majorDimension: 'ROWS', values: rows }),
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Sheets API error ${res.status}: ${body.slice(0, 160)}`);
    }
    await markSync(group._id, `ok — ${rows.length - 1} expenses at ${new Date().toISOString()}`);
    return { rows: rows.length - 1 };
  } catch (err) {
    await markSync(group._id, err instanceof Error ? err.message : 'sync failed');
    throw err;
  }
}
