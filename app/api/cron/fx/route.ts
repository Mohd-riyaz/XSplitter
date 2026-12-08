import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { getCachedFxRates, setCachedFxRates } from '@/lib/db';

/** Vercel Cron target (see vercel.json): refreshes the fx_rates cache.
 *  Auth: CRON_SECRET bearer. Falls back to a keyless ECB table. */
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleRoute(async () => {
    const secret = process.env.CRON_SECRET;
    if (secret) {
      const auth = request.headers.get('authorization');
      if (auth !== `Bearer ${secret}`) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }
    const bases = ['USD', 'EUR', 'INR', 'GBP'];
    const results: Record<string, boolean> = {};
    for (const base of bases) {
      try {
        // open.er-api.com is free without a key; fall back to the ECB reference
        // table (exchangerate.host shape; api.exchangerate.host itself now needs a key)
        let rates: Record<string, number> | null = null;
        try {
          const res = await fetch(`https://open.er-api.com/v6/latest/${base}`, { cache: 'no-store' });
          if (res.ok) {
            const data = await res.json();
            if (data.result === 'success' && data.rates) rates = data.rates;
          }
        } catch { /* try next */ }
        if (!rates) {
          const res = await fetch(`https://allratestoday.com/api/compat/exchangerate-host/latest?base=${base}`, { cache: 'no-store' });
          if (!res.ok) throw new Error(String(res.status));
          const data = await res.json();
          if (!data.rates) throw new Error('no rates');
          // The ECB table has ~30 currencies: keep the previously cached rates
          // for the others instead of dropping them.
          const prev = await getCachedFxRates(base).catch(() => null);
          rates = { ...(prev?.rates ?? {}), ...(data.rates as Record<string, number>), [base]: 1 };
        }
        await setCachedFxRates(base, rates);
        results[base] = true;
      } catch {
        results[base] = false;
      }
    }
    return NextResponse.json({ success: true, results });
  });
}
