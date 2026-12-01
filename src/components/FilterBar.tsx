import { Filter } from 'lucide-react';
import { DateFilter, emptyFilter, financialYears } from '../lib/filters';
import { monthLabel } from '../lib/format';

const MONTH_KEYS: { ym: string; label: string }[] = (() => {
  const out: { ym: string; label: string }[] = [];
  const now = new Date();
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    out.push({ ym, label: i === 0 ? 'This month' : monthLabel(ym) });
  }
  return out;
})();

export function FilterBar({
  value,
  onChange,
  dates,
}: {
  value: DateFilter;
  onChange: (f: DateFilter) => void;
  dates: string[];
}) {
  const set = (patch: Partial<DateFilter>) => onChange({ ...value, ...patch });
  const years = financialYears(dates);
  const active =
    value.rangeFrom || value.rangeTo || value.month || value.fy || value.search ? true : false;

  return (
    <div className="card space-y-3 p-4">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm font-bold text-navy-900">
          <Filter size={15} /> Filters
          {active && (
            <button
              className="text-xs font-semibold text-red-600 hover:underline"
              onClick={() => onChange({ ...emptyFilter })}
            >
              Clear all
            </button>
          )}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <label className="block">
          <span className="label">Month</span>
          <select className="input" value={value.month} onChange={(e) => set({ month: e.target.value, rangeFrom: '', rangeTo: '' })}>
            <option value="">All months</option>
            {MONTH_KEYS.map((m) => (
              <option key={m.ym} value={m.ym}>{m.label}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="label">Financial year</span>
          <select className="input" value={value.fy} onChange={(e) => set({ fy: e.target.value, rangeFrom: '', rangeTo: '' })}>
            <option value="">All years</option>
            {years.map((y) => (
              <option key={y} value={y}>FY {y}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="label">From</span>
          <input type="date" className="input" value={value.rangeFrom} onChange={(e) => set({ rangeFrom: e.target.value, month: '', fy: '' })} />
        </label>
        <label className="block">
          <span className="label">To</span>
          <input type="date" className="input" value={value.rangeTo} onChange={(e) => set({ rangeTo: e.target.value, month: '', fy: '' })} />
        </label>
      </div>
      <input
        className="input"
        placeholder="Search invoice no, customer…"
        value={value.search}
        onChange={(e) => set({ search: e.target.value })}
      />
    </div>
  );
}
