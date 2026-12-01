import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { getCachedFxRates, setCachedFxRates, supabaseAdmin } from '@/lib/db';

export const dynamic = 'force-dynamic';

const COINGECKO_IDS: Record<string, string> = {
  BTC: 'bitcoin', ETH: 'ethereum', USDT: 'tether', USDC: 'usd-coin', DAI: 'dai',
  BNB: 'binancecoin', SOL: 'solana', XRP: 'ripple', ADA: 'cardano', AVAX: 'avalanche-2',
  DOT: 'polkadot', MATIC: 'matic-network', LINK: 'chainlink', ATOM: 'cosmos',
  UNI: 'uniswap', DOGE: 'dogecoin', SHIB: 'shiba-inu', PEPE: 'pepe',
};
const STALE_MS = 12 * 3600 * 1000; // refresh server-side at most every 12h

async function refreshFiat(): Promise<Record<string, number>> {
  // open.er-api.com: free, no key, CORS-free server-side. rates = currency per 1 USD
  const res = await fetch('https://open.er-api.com/v6/latest/USD', { cache: 'no-store' });
  if (!res.ok) throw new Error(String(res.status));
  const data = await res.json();
  if (data.result !== 'success' || !data.rates) throw new Error('bad fiat payload');
  await setCachedFxRates('USD', data.rates as Record<string, number>);
  return data.rates as Record<string, number>;
}

async function refreshCrypto(): Promise<Record<string, number>> {
  const ids = Object.values(COINGECKO_IDS).join(',');
  const res = await fetch(
    `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd`,
    { cache: 'no-store', headers: { 'User-Agent': 'XSplitter/1.0' } }
  );
  if (!res.ok) throw new Error(String(res.status));
  const data = await res.json();
  const rates: Record<string, number> = {};
  for (const [code, id] of Object.entries(COINGECKO_IDS)) {
    if (data[id]?.usd) rates[code] = data[id].usd; // USD per coin
  }
  await setCachedFxRates('CRYPTO', rates);
  return rates;
}

/**
 * GET /api/fx          → { fiat: {USD-per-unit…}, crypto: {BTC: usd…}, updatedAt } (refreshes if stale)
 * GET /api/fx?base=INR → cached raw rates for that base (legacy single-base view)
 */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const base = new URL(request.url).searchParams.get('base')?.toUpperCase();
    if (base) {
      const cached = await getCachedFxRates(base);
      return NextResponse.json({ base, ...(cached ?? {}), cached: Boolean(cached) }, { headers: { 'Cache-Control': 'no-store' } });
    }

    const [fiatRow, cryptoRow] = await Promise.all([
      getCachedFxRates('USD').catch(() => null),
      getCachedFxRates('CRYPTO').catch(() => null),
    ]);
    const stale =
      !fiatRow || !cryptoRow ||
      Date.now() - new Date(fiatRow.updatedAt).getTime() > STALE_MS ||
      Date.now() - new Date(cryptoRow.updatedAt).getTime() > STALE_MS;

    let fiatPerUsd = fiatRow?.rates ?? {};
    let crypto = cryptoRow?.rates ?? {};
    let updatedAt = fiatRow?.updatedAt ?? null;
    if (stale) {
      try { fiatPerUsd = await refreshFiat(); updatedAt = new Date().toISOString(); } catch { /* keep cache */ }
      try { crypto = await refreshCrypto(); } catch { /* keep cache */ }
    }

    // normalize fiat to "USD per unit" (what convertAmount expects as .rate)
    const fiat: Record<string, number> = {};
    for (const [cur, perUsd] of Object.entries(fiatPerUsd)) {
      if (typeof perUsd === 'number' && perUsd > 0 && cur.length === 3) fiat[cur] = 1 / perUsd;
    }
    fiat.USD = 1;

    return NextResponse.json(
      { fiat, crypto, updatedAt },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  });
}

// keep supabaseAdmin referenced for future per-base writes
void supabaseAdmin;
