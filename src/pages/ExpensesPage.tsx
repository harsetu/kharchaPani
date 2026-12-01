import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Eye, Plus, ShoppingCart, Trash2, UploadCloud, X } from 'lucide-react';
import { ExpenseDraft, ExpenseItem, PendingPhoto, StoredExpense } from '../lib/types';
import { saveDraftExpense, removeDraftExpense, getDraftExpenses, getDraftBills, uploadAllDrafts } from '../lib/drafts';
import { newId } from '../lib/billMath';
import { DateFilter, emptyFilter, matchesDateFilter, matchesSearch } from '../lib/filters';
import { fmtDDMMYYYY, inr, today } from '../lib/format';
import { ErrorState, Field, Spinner, StatusChip, Toast, EmptyState } from '../components/ui';
import { FilterBar } from '../components/FilterBar';
import { useAuth, can } from '../auth';

function emptyItem(): ExpenseItem {
  return { hsn: '', item: '', qty: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0 };
}

async function compressImage(file: File, maxSide = 1280, quality = 0.7): Promise<PendingPhoto> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Could not read the photo.'));
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error('Could not read the photo.'));
    im.src = dataUrl;
  });
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  const compressed = canvas.toDataURL('image/jpeg', quality);
  return {
    base64: compressed.split(',')[1] || '',
    mimeType: 'image/jpeg',
    previewUrl: compressed,
  };
}


interface ViewData {
  status: 'draft' | 'synced';
  date: string;
  invoiceNo: string;
  gstin: string;
  category: string;
  paymentMode: string;
  itc: string;
  notes: string;
  items: ExpenseItem[];
  photos: { src: string; href: string }[];
}

function driveThumb(url: string): string {
  const m = url.match(/[-\w]{25,}/);
  return m ? `https://drive.google.com/thumbnail?id=${m[0]}&sz=w1000` : url;
}

function fromDraft(d: ExpenseDraft): ViewData {
  return {
    status: 'draft',
    date: d.date,
    invoiceNo: d.invoiceNo,
    gstin: d.gstin,
    category: d.category,
    paymentMode: d.paymentMode,
    itc: d.itc,
    notes: d.notes,
    items: d.items,
    photos: d.photos.map((p) => ({ src: p.previewUrl, href: p.previewUrl })),
  };
}

function fromStored(e: StoredExpense): ViewData {
  return {
    status: 'synced',
    date: e.date,
    invoiceNo: e.invoiceNo,
    gstin: e.gstin,
    category: e.category,
    paymentMode: e.paymentMode,
    itc: e.itc,
    notes: e.notes,
    items: e.items || [],
    photos: (e.photos || []).filter(Boolean).map((u) => ({ src: driveThumb(u), href: u })),
  };
}

function ExpenseDetail({ v, onClose }: { v: ViewData; onClose: () => void }) {
  const total = v.items.reduce((s, it) => s + it.taxable + it.cgst + it.sgst + it.igst, 0);
  const row = (label: string, value: string) => (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="text-sm font-semibold text-navy-900">{value || '–'}</p>
    </div>
  );
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/50 p-4" onClick={onClose}>
      <div className="card my-8 w-full max-w-3xl p-5 sm:p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-lg font-bold text-navy-900">
            Expense details <StatusChip status={v.status} />
          </h3>
          <button className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {row('Date', fmtDDMMYYYY(v.date))}
          {row('Supplier invoice no', v.invoiceNo || 'No bill')}
          {row('Supplier GSTIN', v.gstin)}
          {row('Category', v.category)}
          {row('Payment mode', v.paymentMode)}
          {row('ITC', v.itc)}
        </div>
        {v.notes && <div className="mt-4">{row('Notes', v.notes)}</div>}

        <p className="mb-1 mt-5 text-xs font-semibold uppercase tracking-wide text-slate-500">Items</p>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <th className="px-3 py-2">Item</th>
                <th className="px-3 py-2">HSN</th>
                <th className="px-3 py-2 text-right">Qty</th>
                <th className="px-3 py-2 text-right">Taxable</th>
                <th className="px-3 py-2 text-right">CGST</th>
                <th className="px-3 py-2 text-right">SGST</th>
                <th className="px-3 py-2 text-right">IGST</th>
              </tr>
            </thead>
            <tbody>
              {v.items.map((it, i) => (
                <tr key={i} className="border-t border-slate-100">
                  <td className="px-3 py-2 font-semibold">{it.item}</td>
                  <td className="px-3 py-2">{it.hsn}</td>
                  <td className="px-3 py-2 text-right">{it.qty}</td>
                  <td className="px-3 py-2 text-right">{inr(it.taxable)}</td>
                  <td className="px-3 py-2 text-right">{inr(it.cgst)}</td>
                  <td className="px-3 py-2 text-right">{inr(it.sgst)}</td>
                  <td className="px-3 py-2 text-right">{inr(it.igst)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex items-center justify-between rounded-xl bg-navy-50 p-4">
          <p className="text-sm font-semibold text-navy-800">Total</p>
          <p className="text-lg font-extrabold text-navy-900">{inr(total)}</p>
        </div>

        <p className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Bill photos ({v.photos.length})
        </p>
        {v.photos.length === 0 ? (
          <p className="text-sm text-slate-500">No photos added.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {v.photos.map((p, i) => (
              <a key={i} href={p.href} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                <img
                  src={p.src}
                  alt={`Bill photo ${i + 1}`}
                  className="h-48 w-full object-cover"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
                <span className="block px-3 py-2 text-center text-xs font-semibold text-navy-700">Open photo {i + 1}</span>
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const PAYMENT_MODES = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Card', 'Credit'];
const ITC_OPTIONS = ['Yes', 'No'];

export default function ExpensesPage({
  expenses,
  loading,
  error,
  onRefresh,
  onDraftSaved,
  draftsVersion = 0,
  syncing = false,
  onUploadDrafts,
}: {
  draftsVersion?: number;
  syncing?: boolean;
  onUploadDrafts?: () => void;
  expenses: StoredExpense[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onDraftSaved: () => void;
}) {
  const { user } = useAuth();
  const [formOpen, setFormOpen] = useState(false);
  const [filter, setFilter] = useState<DateFilter>({ ...emptyFilter });
  const [toast, setToast] = useState<{ msg: string; kind: 'success' | 'error' } | null>(null);
  const [busy, setBusy] = useState(false);

  const [date, setDate] = useState(today());
  const [invoiceNo, setInvoiceNo] = useState('');
  const [gstin, setGstin] = useState('');
  const [items, setItems] = useState<ExpenseItem[]>([emptyItem()]);
  const [category, setCategory] = useState('');
  const [paymentMode, setPaymentMode] = useState(PAYMENT_MODES[0]);
  const [itc, setItc] = useState(ITC_OPTIONS[0]);
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState<PendingPhoto[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const [viewing, setViewing] = useState<ViewData | null>(null);
  const [draftList, setDraftList] = useState<ExpenseDraft[]>(() => getDraftExpenses());

  useEffect(() => {
    setDraftList(getDraftExpenses());
  }, [draftsVersion]);

  function showToast(msg: string, kind: 'success' | 'error' = 'success') {
    setToast({ msg, kind });
    setTimeout(() => setToast(null), 3000);
  }

  function setItem(i: number, patch: Partial<ExpenseItem>) {
    setItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  }

  const grandTotal = useMemo(
    () =>
      Math.round(
        items.reduce((s, it) => s + it.taxable + it.cgst + it.sgst + it.igst, 0) * 100,
      ) / 100,
    [items],
  );

  async function onFilesChosen(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    try {
      const next = await Promise.all(files.map((f) => compressImage(f)));
      setPhotos((p) => [...p, ...next]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not read the photo.', 'error');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function resetForm() {
    setDate(today());
    setInvoiceNo('');
    setGstin('');
    setItems([emptyItem()]);
    setCategory('');
    setPaymentMode(PAYMENT_MODES[0]);
    setItc(ITC_OPTIONS[0]);
    setNotes('');
    setPhotos([]);
  }

  function save() {
    // GST is optional: an expense with no bill can have just an amount.
    const usable = items
      .filter((it) => it.item.trim() || it.taxable > 0 || it.cgst > 0 || it.sgst > 0 || it.igst > 0)
      .map((it) => ({ ...it, item: it.item.trim() || category.trim() || 'Expense', qty: it.qty || 1 }));
    if (usable.length === 0) {
      showToast('Enter an amount (or an item name) for the expense.', 'error');
      return;
    }
    const exp: ExpenseDraft = {
      id: newId(),
      date,
      invoiceNo,
      gstin,
      category,
      paymentMode,
      itc,
      notes,
      items: usable,
      photos,
    };
    saveDraftExpense(exp);
    showToast('Expense saved as a draft. It uploads to the system with the button below.');
    onDraftSaved();
    setFormOpen(false);
    resetForm();
  }

  async function handleUploadAll() {
    if (onUploadDrafts) {
      onUploadDrafts();
      return;
    }
    setBusy(true);
    try {
      const res = await uploadAllDrafts();
      showToast(`${res.ok} uploaded${res.failed.length ? `, ${res.failed.length} failed` : ''}.`, res.failed.length ? 'error' : 'success');
      onRefresh();
      onDraftSaved();
    } finally {
      setBusy(false);
    }
  }

  function deleteDraft(d: ExpenseDraft) {
    if (!window.confirm('Delete this saved expense?')) return;
    removeDraftExpense(d.id);
    onDraftSaved();
  }

  const uploading = busy || syncing;
  const pendingCount = draftList.length + getDraftBills().length;

  const filtered = useMemo(() => {
    return expenses.filter(
      (e) =>
        matchesDateFilter(e.date, filter) &&
        matchesSearch([e.invoiceNo, e.gstin, e.category, e.notes], filter.search),
    );
  }, [expenses, filter]);

  const totals = useMemo(
    () =>
      filtered.reduce(
        (acc, e) => ({
          taxable: acc.taxable + e.taxable,
          tax: acc.tax + e.tax,
          total: acc.total + e.total,
        }),
        { taxable: 0, tax: 0, total: 0 },
      ),
    [filtered],
  );

  return (
    <div className="space-y-4">
      {toast && <Toast message={toast.msg} kind={toast.kind} />}
      {viewing && <ExpenseDetail v={viewing} onClose={() => setViewing(null)} />}

      {can.createExpense(user!.role) && (
        <div className="card overflow-hidden">
          <button
            className="flex w-full items-center justify-between px-4 py-4 text-left"
            onClick={() => setFormOpen((v) => !v)}
          >
            <span className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-navy-900">
                <Plus size={20} />
              </span>
              <span>
                <span className="block font-bold text-navy-900">Add Expense</span>
                <span className="block text-xs text-slate-500">With or without a bill. GST is optional (0 is fine).</span>
              </span>
            </span>
            {formOpen ? <ChevronUp size={18} className="text-slate-400" /> : <ChevronDown size={18} className="text-slate-400" />}
          </button>

          {formOpen && (
            <div className="border-t border-slate-100 p-4 sm:p-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field label="Date">
                  <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
                </Field>
                <Field label="Supplier Invoice No">
                  <input className="input" value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} />
                </Field>
                <Field label="Supplier GSTIN">
                  <input className="input" value={gstin} onChange={(e) => setGstin(e.target.value)} />
                </Field>
              </div>

              <div className="mt-5 flex items-center justify-between">
                <p className="label mb-0">Items <span className="font-normal normal-case text-slate-400">· only the amount is needed, GST can stay 0</span></p>
                <button className="btn-accent px-3 py-1.5 text-sm" onClick={() => setItems((p) => [...p, emptyItem()])}>
                  <Plus size={15} /> Add item
                </button>
              </div>
              <div className="mt-2 space-y-2">
                {items.map((it, i) => (
                  <div key={i} className="rounded-xl border border-slate-200 p-3">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                      <div className="col-span-2">
                        <span className="label">Item</span>
                        <input className="input" value={it.item} onChange={(e) => setItem(i, { item: e.target.value })} />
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
                        <span className="label">Taxable (₹)</span>
                        <input type="number" className="input" value={it.taxable || ''} onChange={(e) => setItem(i, { taxable: Number(e.target.value) })} />
                      </div>
                      <div className="flex items-end gap-1">
                        <div className="flex-1">
                          <span className="label">CGST (optional)</span>
                          <input type="number" className="input" value={it.cgst || ''} onChange={(e) => setItem(i, { cgst: Number(e.target.value) })} />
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
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      <div><span className="label">SGST</span><input type="number" className="input" value={it.sgst || ''} onChange={(e) => setItem(i, { sgst: Number(e.target.value) })} /></div>
                      <div><span className="label">IGST</span><input type="number" className="input" value={it.igst || ''} onChange={(e) => setItem(i, { igst: Number(e.target.value) })} /></div>
                      <div className="flex items-end"><p className="pb-2 text-sm font-bold text-navy-900">{inr(it.taxable + it.cgst + it.sgst + it.igst)}</p></div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field label="Category">
                  <input className="input" value={category} onChange={(e) => setCategory(e.target.value)} />
                </Field>
                <Field label="Payment mode">
                  <select className="input" value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)}>
                    {PAYMENT_MODES.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </Field>
                <Field label="ITC">
                  <select className="input" value={itc} onChange={(e) => setItc(e.target.value)}>
                    {ITC_OPTIONS.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </Field>
              </div>

              <div className="mt-3">
                <Field label="Notes">
                  <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
                </Field>
              </div>

              <div className="mt-5">
                <p className="label">Bill photos</p>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  multiple
                  capture="environment"
                  onChange={onFilesChosen}
                  className="block w-full text-sm text-slate-500 file:mr-3 file:rounded-xl file:border-0 file:bg-navy-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-navy-800 hover:file:bg-navy-100"
                />
                {photos.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {photos.map((p, i) => (
                      <div key={i} className="relative">
                        <img src={p.previewUrl} alt="" className="h-20 w-20 rounded-lg object-cover" />
                        <button
                          className="absolute -right-1.5 -top-1.5 rounded-full bg-red-600 p-1 text-white"
                          onClick={() => setPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                          aria-label="Remove photo"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <p className="mt-1 text-xs text-slate-500">
                  Photos upload to Drive when you send the expense to the system.
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between rounded-xl bg-navy-50 p-4">
                <p className="text-sm font-semibold text-navy-800">Total</p>
                <p className="font-extrabold text-navy-900">{inr(grandTotal)}</p>
              </div>

              <div className="mt-4 flex justify-end gap-2">
                <button className="btn-outline" onClick={() => setFormOpen(false)}>Cancel</button>
                <button className="btn-accent" onClick={save}>Save Expense</button>
              </div>
            </div>
          )}
        </div>
      )}

      {draftList.length > 0 && (
        <div className="card border-amber-200 p-4">
          <p className="mb-2 text-sm font-bold text-navy-900">
            Saved expenses ({draftList.length}) <span className="font-medium text-slate-500">· not uploaded yet</span>
          </p>
          <div className="divide-y divide-slate-100">
            {draftList.map((d) => {
              const total = d.items.reduce((s, it) => s + it.taxable + it.cgst + it.sgst + it.igst, 0);
              return (
                <div key={d.id} className="flex cursor-pointer items-center justify-between gap-2 py-2 hover:bg-slate-50" onClick={() => setViewing(fromDraft(d))}>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-navy-900">
                      {d.category || d.items[0]?.item || 'Expense'} <StatusChip status="draft" />
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {fmtDDMMYYYY(d.date)} · {d.paymentMode}
                      {d.invoiceNo ? ` · ${d.invoiceNo}` : ' · no bill'}
                      {d.photos.length ? ` · ${d.photos.length} photo(s)` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <p className="font-extrabold text-navy-900">{inr(total)}</p>
                    <button className="btn-outline px-2.5 py-1.5 text-xs" onClick={(ev) => { ev.stopPropagation(); setViewing(fromDraft(d)); }}>
                      <Eye size={14} /> View
                    </button>
                    <button className="rounded-lg p-2 text-red-500 hover:bg-red-50" onClick={(ev) => { ev.stopPropagation(); deleteDraft(d); }} aria-label="Delete saved expense" disabled={uploading}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <FilterBar value={filter} onChange={setFilter} dates={expenses.map((e) => e.date)} />

      {error ? (
        <ErrorState message={error} onRetry={onRefresh} />
      ) : loading ? (
        <div className="card p-8 text-center text-sm font-medium text-slate-500">Loading expenses…</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<ShoppingCart size={22} />}
          title="No expenses here yet"
          hint="Expenses you upload appear here. Add your first one with the button above."
        />
      ) : (
        <div className="space-y-3">
          {/* mobile cards */}
          <div className="space-y-3 lg:hidden">
            {filtered.map((e) => (
              <div key={e.id} className="card cursor-pointer p-4" onClick={() => setViewing(fromStored(e))}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-navy-900">{e.invoiceNo || 'No invoice no.'}</p>
                    <p className="text-xs text-slate-500">{fmtDDMMYYYY(e.date)}</p>
                  </div>
                  <StatusChip status="synced" />
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {[e.category, e.gstin, e.paymentMode].filter(Boolean).join(' · ')}
                </p>
                <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2">
                  <p className="text-xs text-slate-500">Taxable {inr(e.taxable)} · Tax {inr(e.tax)}</p>
                  <p className="font-extrabold text-navy-900">{inr(e.total)}</p>
                </div>
                <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-navy-700">
                  <Eye size={13} /> View details{e.photos?.length > 0 ? ` · ${e.photos.length} photo(s)` : ''}
                </p>
              </div>
            ))}
          </div>

          {/* desktop table */}
          <div className="card hidden overflow-x-auto lg:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">GSTIN</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3 text-right">Taxable</th>
                  <th className="px-4 py-3 text-right">Tax</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">View</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((e) => (
                  <tr key={e.id} className="cursor-pointer border-b border-slate-50 hover:bg-slate-50" onClick={() => setViewing(fromStored(e))}>
                    <td className="px-4 py-3">{fmtDDMMYYYY(e.date)}</td>
                    <td className="px-4 py-3 font-semibold">{e.invoiceNo}</td>
                    <td className="px-4 py-3">{e.gstin}</td>
                    <td className="px-4 py-3">{e.category}</td>
                    <td className="px-4 py-3">{e.paymentMode}</td>
                    <td className="px-4 py-3 text-right">{inr(e.taxable)}</td>
                    <td className="px-4 py-3 text-right">{inr(e.tax)}</td>
                    <td className="px-4 py-3 text-right font-bold">{inr(e.total)}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 text-navy-700">
                        <Eye size={16} />{e.photos?.length > 0 ? <span className="text-xs">{e.photos.length}</span> : null}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-navy-50 font-bold text-navy-900">
                  <td className="px-4 py-3" colSpan={5}>Totals ({filtered.length} expenses)</td>
                  <td className="px-4 py-3 text-right">{inr(totals.taxable)}</td>
                  <td className="px-4 py-3 text-right">{inr(totals.tax)}</td>
                  <td className="px-4 py-3 text-right">{inr(totals.total)}</td>
                  <td className="px-4 py-3" />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {can.createExpense(user!.role) && (
        <button className="btn-accent w-full disabled:opacity-70" onClick={handleUploadAll} disabled={uploading || pendingCount === 0}>
          {uploading ? (
            <>
              <Spinner /> Uploading, please wait…
            </>
          ) : (
            <>
              <UploadCloud size={18} /> Upload saved drafts to system{pendingCount ? ` (${pendingCount})` : ''}
            </>
          )}
        </button>
      )}
    </div>
  );
}
