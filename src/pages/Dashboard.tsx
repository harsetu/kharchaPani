import { useEffect, useMemo, useState } from 'react';
import {
  CalendarRange,
  FileText,
  Landmark,
  Percent,
  ReceiptText,
  ShoppingCart,
  Undo2,
  Wallet,
} from 'lucide-react';
import { DashboardData, StoredBill, StoredExpense } from '../lib/types';
import { api } from '../lib/api';
import { fyOfNow, inr, monthLabel } from '../lib/format';
import { ErrorState, Spinner } from '../components/ui';

function shiftFy(fy: string, delta: number): string {
  return `${Number(fy.slice(0, 4)) + delta}-${String(Number(fy.slice(0, 4)) + delta + 1).slice(2)}`;
}

/** The 12 YYYY-MM keys of a financial year (Apr to Mar). */
function fyMonths(fy: string): string[] {
  const start = Number(fy.slice(0, 4));
  const out: string[] = [];
  for (let i = 0; i < 12; i++) {
    const m = ((3 + i) % 12) + 1;
    const y = m >= 4 ? start : start + 1;
    out.push(`${y}-${String(m).padStart(2, '0')}`);
  }
  return out;
}

function monthRange(ym: string): { from: string; to: string } {
  const [y, m] = ym.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  return { from: `${ym}-01`, to: `${ym}-${String(last).padStart(2, '0')}` };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

interface MonthRow {
  ym: string;
  bills: number;
  sales: number;
  salesTax: number;
  purchases: number;
  purchaseTotal: number;
  purchaseTax: number;
  itc: number;
}

export default function Dashboard({ bills, expenses }: { bills: StoredBill[]; expenses: StoredExpense[] }) {
  const [fy, setFy] = useState(fyOfNow());
  const [month, setMonth] = useState(''); // '' = whole financial year
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  const fyOptions = useMemo(() => [fyOfNow(), shiftFy(fyOfNow(), -1), shiftFy(fyOfNow(), -2)], []);
  const months = useMemo(() => fyMonths(fy), [fy]);

  const range = useMemo(() => {
    if (month) return monthRange(month);
    const start = Number(fy.slice(0, 4));
    return { from: `${start}-04-01`, to: `${start + 1}-03-31` };
  }, [fy, month]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    api.getDashboard(range.from, range.to)
      .then((d) => {
        if (alive) setData(d);
      })
      .catch((err) => {
        if (alive) {
          setData(null);
          setError(err instanceof Error ? err.message : 'Could not load the dashboard.');
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [range.from, range.to, retry]);

  // Month-by-month figures, worked out from the bills and expenses already loaded.
  const rows: MonthRow[] = useMemo(() => {
    return months.map((ym) => {
      const mb = bills.filter((b) => b.date?.startsWith(ym));
      const me = expenses.filter((e) => e.date?.startsWith(ym));
      return {
        ym,
        bills: mb.length,
        sales: round2(mb.reduce((s, b) => s + b.total, 0)),
        salesTax: round2(mb.reduce((s, b) => s + b.tax, 0)),
        purchases: me.length,
        purchaseTotal: round2(me.reduce((s, e) => s + e.total, 0)),
        purchaseTax: round2(me.reduce((s, e) => s + e.tax, 0)),
        itc: round2(me.filter((e) => String(e.itc).toLowerCase() === 'yes').reduce((s, e) => s + e.tax, 0)),
      };
    });
  }, [months, bills, expenses]);

  // If the server summary is unavailable, fall back to the same numbers from loaded lists.
  const local: DashboardData = useMemo(() => {
    const inRange = (d: string) => d >= range.from && d <= range.to;
    const rb = bills.filter((b) => inRange(b.date));
    const re = expenses.filter((e) => inRange(e.date));
    const gst = round2(rb.reduce((s, b) => s + b.tax, 0));
    const itc = round2(re.filter((e) => String(e.itc).toLowerCase() === 'yes').reduce((s, e) => s + e.tax, 0));
    return {
      bills: { count: rb.length, taxable: round2(rb.reduce((s, b) => s + b.taxable, 0)), gst, total: round2(rb.reduce((s, b) => s + b.total, 0)) },
      returns: { count: 0, total: 0 },
      purchases: {
        count: re.length,
        taxable: round2(re.reduce((s, e) => s + e.taxable, 0)),
        gst: round2(re.reduce((s, e) => s + e.tax, 0)),
        total: round2(re.reduce((s, e) => s + e.total, 0)),
        itc,
      },
      netGstPayable: round2(gst - itc),
    };
  }, [bills, expenses, range.from, range.to]);

  const d = data ?? local;
  const periodLabel = month ? monthLabel(month) : `FY ${fy}`;
  const net = d.netGstPayable;
  const empty = d.bills.count === 0 && d.purchases.count === 0 && d.returns.count === 0;

  const cards: { label: string; value: string; sub: string; icon: JSX.Element; tone?: string }[] = [
    {
      label: 'Sales',
      value: inr(d.bills.total),
      sub: `${d.bills.count} bill${d.bills.count === 1 ? '' : 's'} · taxable ${inr(d.bills.taxable)}`,
      icon: <Landmark size={16} />,
    },
    {
      label: 'Purchases / Expenses',
      value: inr(d.purchases.total),
      sub: `${d.purchases.count} entr${d.purchases.count === 1 ? 'y' : 'ies'} · taxable ${inr(d.purchases.taxable)}`,
      icon: <ShoppingCart size={16} />,
    },
    {
      label: 'Sales returns',
      value: inr(d.returns.total),
      sub: `${d.returns.count} return${d.returns.count === 1 ? '' : 's'}`,
      icon: <Undo2 size={16} />,
    },
    {
      label: 'GST collected (on sales)',
      value: inr(d.bills.gst),
      sub: 'Output tax you charged customers',
      icon: <Percent size={16} />,
    },
    {
      label: 'GST paid (on purchases)',
      value: inr(d.purchases.gst),
      sub: `Input tax credit claimable ${inr(d.purchases.itc)}`,
      icon: <ReceiptText size={16} />,
    },
    {
      label: net >= 0 ? 'Net GST payable' : 'Net GST credit',
      value: inr(Math.abs(net)),
      sub: net >= 0 ? 'Collected minus input credit' : 'Input credit exceeds tax collected',
      icon: <Wallet size={16} />,
      tone: net >= 0 ? 'text-red-600' : 'text-emerald-600',
    },
  ];

  const profit = round2(d.bills.taxable - d.purchases.taxable);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-navy-900">Dashboard</h2>
          <p className="text-xs font-medium text-slate-500">Showing {periodLabel}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <CalendarRange size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <select
              className="input pl-9"
              value={fy}
              onChange={(e) => {
                setFy(e.target.value);
                setMonth('');
              }}
              aria-label="Financial year"
            >
              {fyOptions.map((f) => (
                <option key={f} value={f}>FY {f}</option>
              ))}
            </select>
          </div>
          <select className="input" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Month">
            <option value="">Full year</option>
            {months.map((m) => (
              <option key={m} value={m}>{monthLabel(m)}</option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <ErrorState
          message={`${error} Showing figures from the bills and expenses already loaded.`}
          onRetry={() => setRetry((n) => n + 1)}
        />
      )}

      {loading && !data && !error ? (
        <div className="card flex items-center justify-center gap-2 p-8 text-sm font-medium text-slate-500">
          <Spinner /> Loading dashboard…
        </div>
      ) : (
        <>
          {loading && (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Spinner size={13} /> Updating…
            </p>
          )}

          {empty && (
            <p className="card flex items-center gap-2 p-4 text-sm font-medium text-slate-500">
              <FileText size={16} /> No bills or expenses found for {periodLabel}.
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((c) => (
              <div key={c.label} className="card p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {c.icon} {c.label}
                </p>
                <p className={`mt-1 text-xl font-bold ${c.tone || 'text-navy-900'}`}>{c.value}</p>
                <p className="mt-0.5 text-xs text-slate-500">{c.sub}</p>
              </div>
            ))}
          </div>

          <div className="card flex flex-wrap items-center justify-between gap-2 p-4">
            <p className="text-sm font-semibold text-navy-800">Sales taxable minus purchases taxable</p>
            <p className={`text-lg font-extrabold ${profit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>{inr(profit)}</p>
          </div>

          <div className="card overflow-x-auto">
            <p className="px-4 pt-4 text-sm font-bold text-navy-900">Month-wise, FY {fy}</p>
            <table className="mt-2 w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-2">Month</th>
                  <th className="px-4 py-2 text-right">Bills</th>
                  <th className="px-4 py-2 text-right">Sales</th>
                  <th className="px-4 py-2 text-right">GST collected</th>
                  <th className="px-4 py-2 text-right">Expenses</th>
                  <th className="px-4 py-2 text-right">GST paid</th>
                  <th className="px-4 py-2 text-right">Net GST</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const netRow = round2(r.salesTax - r.itc);
                  const active = r.bills + r.purchases > 0;
                  return (
                    <tr
                      key={r.ym}
                      onClick={() => setMonth(r.ym)}
                      className={`cursor-pointer border-b border-slate-50 hover:bg-slate-50 ${r.ym === month ? 'bg-navy-50' : ''} ${active ? '' : 'text-slate-400'}`}
                    >
                      <td className="px-4 py-2 font-semibold">{monthLabel(r.ym)}</td>
                      <td className="px-4 py-2 text-right">{r.bills}</td>
                      <td className="px-4 py-2 text-right">{inr(r.sales)}</td>
                      <td className="px-4 py-2 text-right">{inr(r.salesTax)}</td>
                      <td className="px-4 py-2 text-right">{inr(r.purchaseTotal)}</td>
                      <td className="px-4 py-2 text-right">{inr(r.purchaseTax)}</td>
                      <td className="px-4 py-2 text-right font-bold">{active ? inr(netRow) : '–'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="px-4 py-3 text-xs text-slate-500">
              Net GST = GST collected minus GST paid on expenses marked ITC "Yes". Tap a month to filter the cards above.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
