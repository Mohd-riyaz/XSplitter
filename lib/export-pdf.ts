import type { Group, Member } from '@/types';
import { convertAmount, formatCurrency, type CurrencyCode } from '@/utils/currency';

const esc = (v: string) =>
  v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

interface PdfSettlement {
  from: Member;
  to: Member;
  amount: number;
  amountPayee: number;
}

/**
 * "Export PDF" = print-to-PDF: renders a clean, print-styled summary into a
 * hidden iframe and opens the browser print dialog on it. No dependencies.
 */
export function exportGroupPdf(
  group: Group,
  stats: { total: number; count: number; perPerson: number },
  settlements: PdfSettlement[]
) {
  const base = group.baseCurrency as CurrencyCode;
  const rows = group.expenses
    .slice()
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .map((e) => {
      const payer = group.members.find((m) => m.id === e.paidBy)?.name ?? '—';
      return `<tr>
        <td>${new Date(e.date).toLocaleDateString()}</td>
        <td>${esc(e.description)}</td>
        <td>${esc(e.category)}</td>
        <td>${esc(payer)}</td>
        <td style="text-align:right">${esc(formatCurrency(e.amount, e.currency as CurrencyCode))}</td>
        <td style="text-align:right">${esc(formatCurrency(convertAmount(e.amount, e.currency as CurrencyCode, base), base))}</td>
      </tr>`;
    })
    .join('');

  const settleRows = settlements
    .map(
      (s) => `<tr>
        <td>${esc(s.from.name)}</td><td>pays</td><td>${esc(s.to.name)}</td>
        <td style="text-align:right">${esc(formatCurrency(s.amountPayee, s.to.preferredCurrency))}</td>
        <td style="text-align:right;color:#888">${esc(formatCurrency(s.amount, base))}</td>
      </tr>`
    )
    .join('');

  const memberRows = group.members
    .map((m) => {
      const paid = group.expenses
        .filter((e) => e.paidBy === m.id)
        .reduce((s, e) => s + convertAmount(e.amount, e.currency as CurrencyCode, base), 0);
      return `<tr><td>${esc(m.name)}</td><td>${esc(m.email)}</td>
        <td style="text-align:right">${esc(formatCurrency(convertAmount(paid, base, m.preferredCurrency), m.preferredCurrency))}</td></tr>`;
    })
    .join('');

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(group.name)} — XSplitter summary</title>
<style>
  body { font-family: -apple-system, 'SF Pro Text', 'Segoe UI', sans-serif; color: #111; margin: 40px; font-size: 13px; }
  h1 { font-size: 24px; margin: 0 0 4px; } h2 { font-size: 15px; margin: 28px 0 8px; border-bottom: 1px solid #ddd; padding-bottom: 4px; }
  .sub { color: #666; margin-bottom: 20px; }
  table { width: 100%; border-collapse: collapse; } td, th { padding: 6px 8px; border-bottom: 1px solid #eee; text-align: left; }
  th { font-size: 11px; text-transform: uppercase; color: #888; letter-spacing: .04em; }
  .total { font-size: 16px; font-weight: 700; margin-top: 8px; }
  @media print { body { margin: 0; } }
</style></head><body>
  <h1>${esc(group.name)}</h1>
  <p class="sub">${esc(group.description || '')} · ${group.members.length} members · base currency ${esc(group.baseCurrency)} · generated ${new Date().toLocaleDateString()}</p>
  <p class="total">Total spent: ${esc(formatCurrency(stats.total, base))} across ${stats.count} expense${stats.count === 1 ? '' : 's'} (≈ ${esc(formatCurrency(stats.perPerson, base))} per person)</p>
  <h2>Expenses</h2>
  <table><tr><th>Date</th><th>Description</th><th>Category</th><th>Paid by</th><th style="text-align:right">Amount</th><th style="text-align:right">In ${esc(group.baseCurrency)}</th></tr>${rows}</table>
  <h2>Members</h2>
  <table><tr><th>Name</th><th>Email</th><th style="text-align:right">Paid (own currency)</th></tr>${memberRows}</table>
  ${settlements.length ? `<h2>Settle up</h2><table><tr><th colspan="2">Who</th><th>To</th><th style="text-align:right">Amount</th><th style="text-align:right">In base</th></tr>${settleRows}</table>` : '<h2>Settle up</h2><p>All settled — everyone is square.</p>'}
  <p class="sub" style="margin-top:32px">Shared with XSplitter · ${esc(window.location.origin)}</p>
</body></html>`;

  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (!doc) return;
  doc.open();
  doc.write(html);
  doc.close();
  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => iframe.remove(), 2000);
  }, 350);
}
