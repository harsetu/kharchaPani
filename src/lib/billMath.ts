import { BillItem, Totals } from './types';

export function computeTotals(
  items: BillItem[],
  rateIncludesGst: boolean,
  isSameState: boolean,
): Totals {
  let taxable = 0;
  let cgst = 0;
  let sgst = 0;
  let igst = 0;

  for (const it of items) {
    const qty = Number(it.qty) || 0;
    const rate = Number(it.rate) || 0;
    const gst = Number(it.gstRate) || 0;
    const discount = Number(it.discount) || 0;
    let base = qty * rate - discount;
    if (rateIncludesGst && gst > 0) base = base / (1 + gst / 100);
    const tax = (base * gst) / 100;
    taxable += base;
    if (isSameState) {
      cgst += tax / 2;
      sgst += tax / 2;
    } else {
      igst += tax;
    }
  }

  const r = (n: number) => Math.round(n * 100) / 100;
  taxable = r(taxable);
  cgst = r(cgst);
  sgst = r(sgst);
  igst = r(igst);
  return { taxable, cgst, sgst, igst, total: r(taxable + cgst + sgst + igst) };
}

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function makeEmptyItem(): BillItem {
  return { product: '', hsn: '', qty: 0, rate: 0, gstRate: 0, discount: 0 };
}
