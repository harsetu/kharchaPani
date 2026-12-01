import { useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { BillDraft, BillItem, Customer } from '../lib/types';
import { computeTotals, makeEmptyItem, newId } from '../lib/billMath';
import { amountInWords, inr, today } from '../lib/format';
import { Field } from './ui';

interface Props {
  sellerState: string;
  invoiceNumber: string;
  onCancel: () => void;
  onCreated: (bill: BillDraft) => void;
  initial?: BillDraft | null;
}

export default function BillForm({ sellerState, invoiceNumber: nextNumber, onCancel, onCreated, initial }: Props) {
  const invoiceNumber = initial ? initial.invoiceNumber : nextNumber;
  const [date, setDate] = useState(initial?.date || today());
  const [customer, setCustomer] = useState<Customer>(
    initial?.customer || { name: '', phone: '', gstin: '', city: '', state: '' },
  );
  const [items, setItems] = useState<BillItem[]>(initial?.items?.length ? initial.items : [makeEmptyItem()]);
  const [rateIncludesGst, setRateIncludesGst] = useState(initial?.priceIncludesGst ?? false);
  const [error, setError] = useState<string | null>(null);

  const isSameState =
    Boolean(sellerState) &&
    customer.state.trim().toLowerCase() === sellerState.trim().toLowerCase();

  const totals = useMemo(
    () => computeTotals(items, rateIncludesGst, isSameState),
    [items, rateIncludesGst, isSameState],
  );

  function setItem(i: number, patch: Partial<BillItem>) {
    setItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  }

  function setCustomerField(patch: Partial<Customer>) {
    setCustomer((prev) => ({ ...prev, ...patch }));
  }

  function submit() {
    if (!customer.name.trim()) {
      setError('Customer name is required.');
      return;
    }
    if (!items.some((it) => it.product.trim() && it.qty > 0)) {
      setError('Add at least one item with a name and quantity.');
      return;
    }
    setError(null);
    onCreated({
      id: initial?.id || newId(),
      invoiceNumber,
      date,
      priceIncludesGst: rateIncludesGst,
      customer,
      items: items.filter((it) => it.product.trim()),
    });
  }

  return (
    <div className="card p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-base font-bold text-navy-900">{initial ? `Edit Bill ${invoiceNumber}` : 'New Bill'}</h3>
        <button onClick={onCancel} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Close">
          <X size={18} />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Invoice No">
          <input className="input bg-slate-50 font-semibold" value={invoiceNumber} readOnly />
        </Field>
        <Field label="Date">
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>

      <p className="label mt-5">Customer</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Name">
          <input className="input" value={customer.name} onChange={(e) => setCustomerField({ name: e.target.value })} />
        </Field>
        <Field label="Phone">
          <input className="input" value={customer.phone} onChange={(e) => setCustomerField({ phone: e.target.value })} />
        </Field>
        <Field label="GSTIN (optional)">
          <input className="input" value={customer.gstin} onChange={(e) => setCustomerField({ gstin: e.target.value })} />
        </Field>
        <Field label="City">
          <input className="input" value={customer.city} onChange={(e) => setCustomerField({ city: e.target.value })} />
        </Field>
        <Field label="State">
          <input className="input" value={customer.state} onChange={(e) => setCustomerField({ state: e.target.value })} />
        </Field>
      </div>

      <div className="mt-5 flex items-center justify-between">
        <p className="label mb-0">Items</p>
        <button className="btn-accent px-3 py-1.5 text-sm" onClick={() => setItems((p) => [...p, makeEmptyItem()])}>
          <Plus size={15} /> Add item
        </button>
      </div>
      <div className="mt-2 space-y-2">
        {items.map((it, i) => (
          <div key={i} className="rounded-xl border border-slate-200 p-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
              <div className="col-span-2">
                <span className="label">Product</span>
                <input className="input" value={it.product} onChange={(e) => setItem(i, { product: e.target.value })} />
              </div>
              <div>
                <span className="label">HSN</span>
                <input className="input" value={it.hsn} onChange={(e) => setItem(i, { hsn: e.target.value })} />
              </div>
              <div>
                <span className="label">Qty</span>
                <input type="number" className="input" value={it.qty || ''} onChange={(e) => setItem(i, { qty: Number(e.target.value) })} />
              </div>
              <div>
                <span className="label">Rate (₹)</span>
                <input type="number" className="input" value={it.rate || ''} onChange={(e) => setItem(i, { rate: Number(e.target.value) })} />
              </div>
              <div className="flex items-end gap-1">
                <div className="flex-1">
                  <span className="label">GST %</span>
                  <select className="input" value={it.gstRate} onChange={(e) => setItem(i, { gstRate: Number(e.target.value) })}>
                    {[0, 0.25, 3, 5, 12, 18, 28].map((r) => (
                      <option key={r} value={r}>{r}%</option>
                    ))}
                  </select>
                </div>
                {items.length > 1 && (
                  <button
                    className="mb-0.5 rounded-lg p-2 text-red-500 hover:bg-red-50"
                    onClick={() => setItems((p) => p.filter((_, idx) => idx !== i))}
                    aria-label="Remove item"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <label className="mt-4 flex items-center gap-2">
        <input type="checkbox" checked={rateIncludesGst} onChange={(e) => setRateIncludesGst(e.target.checked)} className="h-4 w-4 accent-navy-900" />
        <span className="text-sm font-semibold text-navy-900">Rate includes GST</span>
      </label>

      <div className="mt-4 rounded-xl bg-navy-50 p-4">
        <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          <div><p className="text-xs text-slate-500">Taxable</p><p className="font-bold">{inr(totals.taxable)}</p></div>
          {isSameState ? (
            <>
              <div><p className="text-xs text-slate-500">CGST</p><p className="font-bold">{inr(totals.cgst)}</p></div>
              <div><p className="text-xs text-slate-500">SGST</p><p className="font-bold">{inr(totals.sgst)}</p></div>
            </>
          ) : (
            <div><p className="text-xs text-slate-500">IGST</p><p className="font-bold">{inr(totals.igst)}</p></div>
          )}
          <div><p className="text-xs text-slate-500">Total</p><p className="font-extrabold text-navy-900">{inr(totals.total)}</p></div>
        </div>
        <p className="mt-2 text-xs font-semibold text-navy-700">{amountInWords(totals.total)}</p>
      </div>

      {error && <p className="mt-3 text-sm font-medium text-red-600">{error}</p>}

      <div className="mt-4 flex justify-end gap-2">
        <button className="btn-outline" onClick={onCancel}>Cancel</button>
        <button className="btn-accent" onClick={submit}>Save & Preview</button>
      </div>
    </div>
  );
}
