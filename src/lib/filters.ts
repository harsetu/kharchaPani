export interface DateFilter {
  rangeFrom: string;
  rangeTo: string;
  month: string; // YYYY-MM or ''
  fy: string; // e.g. 2025-26 or ''
  search: string;
}

export const emptyFilter: DateFilter = { rangeFrom: '', rangeTo: '', month: '', fy: '', search: '' };

export function fyOfDate(iso: string): string {
  if (!iso) return '';
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  if (!y || !m) return '';
  return m >= 4 ? `${y}-${String(y + 1).slice(2)}` : `${y - 1}-${String(y).slice(2)}`;
}

/** True when the entry's date passes every active date filter. */
export function matchesDateFilter(date: string, f: DateFilter): boolean {
  if (!date) return false;
  if (f.month && !date.startsWith(f.month)) return false;
  if (f.fy && fyOfDate(date) !== f.fy) return false;
  if (f.rangeFrom && date < f.rangeFrom) return false;
  if (f.rangeTo && date > f.rangeTo) return false;
  return true;
}

export function matchesSearch(fields: (string | number | undefined)[], search: string): boolean {
  const q = search.trim().toLowerCase();
  if (!q) return true;
  return fields.some((v) => String(v ?? '').toLowerCase().includes(q));
}

export function financialYears(dates: string[]): string[] {
  const set = new Set<string>();
  for (const d of dates) {
    const fy = fyOfDate(d);
    if (fy) set.add(fy);
  }
  return Array.from(set).sort().reverse();
}
