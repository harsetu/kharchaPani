import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Download, Eye, FileText, Pencil, Plus, Share2, Trash2, UploadCloud } from 'lucide-react';
import { BillDraft, Settings, StoredBill } from '../lib/types';
import { api, ApiError } from '../lib/api';
import { fmtDDMMYYYY, inr } from '../lib/format';
import { DateFilter, emptyFilter, matchesDateFilter, matchesSearch } from '../lib/filters';
import { saveDraftBill, updateDraftBill, removeDraftBill, getDraftBills } from '../lib/drafts';
import { buildPdfBlob, renderPdfElement, sharePdf, waMeLink } from '../lib/pdf';
import { computeTotals } from '../lib/billMath';
import { EmptyState, ErrorState, Spinner, StatusChip, Toast } from '../components/ui';
import { FilterBar } from '../components/FilterBar';
import BillForm from '../components/BillForm';
import Invoice from '../components/Invoice';
import { can, useAuth } from '../auth';

function draftToStored(draft: BillDraft, totals: ReturnType<typeof computeTotals>): StoredBill {
  const items = draft.items.map((it) => {
    const gst = Number(it.gstRate) || 0;
    let base = (Number(it.qty) || 0) * (Number(it.rate) || 0) - (Number(it.discount) || 0);
    if (draft.priceIncludesGst && gst > 0) base = base / (1 + gst / 100);
    const tax = Math.round(base * gst) / 100;
    return {
      product: it.product,
      hsn: it.hsn,
      qty: it.qty,
      rate: draft.priceIncludesGst && gst > 0 ? Math.round(((Number(it.rate) || 0) / (1 + gst / 100)) * 100) / 100 : Number(it.rate) || 0,
      gstRate: gst,
      amount: Math.round(base + tax),
      taxable: Math.round(base * 100) / 100,
      tax: Math.round(tax * 100) / 100,
    };
  });
  return {
    invoiceNumber: draft.invoiceNumber,
    date: draft.date,
    customerName: draft.customer.name,
    customerPhone: draft.customer.phone,
    city: draft.customer.city,
    state: draft.customer.state,
    items,
    taxable: totals.taxable,
    tax: totals.cgst + totals.sgst + totals.igst,
    total: totals.total,
    cgst: totals.cgst,
    sgst: totals.sgst,
    igst: totals.igst,
  };
}

export default function BillsPage({
  bills,
  loading,
  error,
  onRefresh,
  onDraftSaved,
  draftsVersion = 0,
}: {
  draftsVersion?: number;
  bills: StoredBill[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onDraftSaved: () => void;
}) {
  const { user } = useAuth();
  const [formOpen, setFormOpen] = useState(false);
  const [invoiceNumber, setInvoiceNumber] = useState('…');
  const [settings, setSettings] = useState<Settings>({});
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [draft, setDraft] = useState<BillDraft | null>(null);
  const [filter, setFilter] = useState<DateFilter>({ ...emptyFilter });
  const [toast, setToast] = useState<{ msg: string; kind: 'success' | 'error' } | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<BillDraft | null>(null);
  const [draftList, setDraftList] = useState<BillDraft[]>(() => getDraftBills());
  const invoiceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.getSettings()
      .then((s) => setSettings(s || {}))
      .catch(() => setSettingsError('Could not load seller details.'));
  }, []);

  useEffect(() => {
    setDraftList(getDraftBills());
  }, [draftsVersion]);

  useEffect(() => {
    if (formOpen && !editing) {
      api.getNextInvoiceNumber()
        .then((r) => setInvoiceNumber(r?.invoiceNumber || '1'))
        .catch(() => setInvoiceNumber('1'));
    }
  }, [formOpen, editing]);

  function showToast(msg: string, kind: 'success' | 'error' = 'success') {
    setToast({ msg, kind });
    setTimeout(() => setToast(null), 3000);
  }

  function handleCreated(d: BillDraft) {
    if (editing) {
      updateDraftBill(d);
      showToast('Changes saved.');
    } else {
      saveDraftBill(d);
      showToast('Bill saved as a draft on this device. You can now download, share or upload it.');
    }
    setEditing(null);
    setFormOpen(false);
    setDraft(d);
    onDraftSaved();
  }

  function startEdit(d: BillDraft) {
    setEditing(d);
    setDraft(null);
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelForm() {
    // Editing was started from the preview, so go back to it.
    if (editing) setDraft(editing);
    setEditing(null);
    setFormOpen(false);
  }

  function deleteDraft(d: BillDraft) {
    if (!window.confirm(`Delete draft bill ${d.invoiceNumber}?`)) return;
    removeDraftBill(d.id);
    if (draft?.id === d.id) setDraft(null);
    onDraftSaved();
  }

  async function handleDownload() {
    if (!draft || !invoiceRef.current) return;
    setBusy(true);
    try {
      await renderPdfElement(invoiceRef.current, `${draft.invoiceNumber}.pdf`);
      showToast('PDF downloaded.');
    } catch {
      showToast('Could not create the PDF.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleShare() {
    if (!draft || !invoiceRef.current) return;
    setBusy(true);
    try {
      const blob = await buildPdfBlob(invoiceRef.current);
      const result = await sharePdf(blob, `${draft.invoiceNumber}.pdf`, 'Invoice', 'Please find attached the invoice.');
      if (result === 'downloaded') {
        window.open(waMeLink(draft.customer.phone, 'Please find attached your invoice.'), '_blank');
        showToast('PDF downloaded. Open WhatsApp and attach it.');
      } else {
        showToast('Shared.');
      }
    } catch {
      showToast('Sharing was cancelled or failed.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleUpload(d: BillDraft) {
    setBusy(true);
    try {
      let pdfLink: string | undefined;
      try {
        const el = invoiceRef.current;
        if (el) {
          const blob = await buildPdfBlob(el);
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
            reader.onerror = () => reject(new Error('Could not read the PDF.'));
            reader.readAsDataURL(blob);
          });
          const up = await api.uploadFile('bill', d.date, `${d.invoiceNumber}.pdf`, 'application/pdf', base64);
          pdfLink = up.url;
        }
      } catch {
        showToast('PDF upload failed. The bill will be saved without a PDF link.', 'error');
      }

      try {
        await api.createBill({
          invoiceNumber: d.invoiceNumber,
          date: d.date,
          priceIncludesGst: d.priceIncludesGst,
          pdfLink,
          customer: d.customer,
          items: d.items,
        });
        showToast('Bill uploaded to the system.');
        removeDraftBill(d.id);
        setDraft(null);
        onRefresh();
        onDraftSaved();
      } catch (err) {
        if (err instanceof ApiError && err.code.startsWith('DUPLICATE_INVOICE')) {
          const fresh = await api.getNextInvoiceNumber(d.date).catch(() => null);
          if (fresh?.invoiceNumber) {
            const renumbered = { ...d, invoiceNumber: fresh.invoiceNumber };
            updateDraftBill(renumbered);
            setDraft(renumbered);
            onDraftSaved();
            showToast(`Number ${d.invoiceNumber} was already used. This bill is now ${fresh.invoiceNumber}. Upload again.`, 'error');
          } else {
            showToast(`Invoice ${d.invoiceNumber} already exists. Please try again.`, 'error');
          }
        } else {
          showToast(err instanceof Error ? err.message : 'Upload failed. The bill stays saved as a draft.', 'error');
        }
      }
    } finally {
      setBusy(false);
    }
  }

  const filtered = useMemo(() => {
    return bills.filter(
      (b) =>
        matchesDateFilter(b.date, filter) &&
        matchesSearch([b.invoiceNumber, b.customerName, b.city, b.state], filter.search),
    );
  }, [bills, filter]);

  const totals = useMemo(
    () =>
      filtered.reduce(
        (acc, b) => ({
          taxable: acc.taxable + b.taxable,
          tax: acc.tax + b.tax,
          total: acc.total + b.total,
        }),
        { taxable: 0, tax: 0, total: 0 },
      ),
    [filtered],
  );

  return (
    <div className="space-y-4">
      {toast && <Toast message={toast.msg} kind={toast.kind} />}

      {settingsError && (
        <p className="card border-red-200 bg-red-50 p-3 text-sm font-medium text-red-600">{settingsError}</p>
      )}

      {draft && (
        <div className="card p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-navy-900">Invoice preview</h3>
            <div className="flex flex-wrap gap-2">
              <button className="btn-outline text-sm" onClick={() => startEdit(draft)} disabled={busy}>
                <Pencil size={16} /> Edit
              </button>
              <button className="btn-outline text-sm" onClick={handleDownload} disabled={busy}>
                <Download size={16} /> Download PDF
              </button>
              <button className="btn-outline text-sm" onClick={handleShare} disabled={busy}>
                <Share2 size={16} /> Share on WhatsApp
              </button>
              <button className="btn-accent text-sm" onClick={() => handleUpload(draft)} disabled={busy}>
                {busy ? <Spinner /> : <UploadCloud size={16} />} {busy ? 'Working…' : 'Upload to System'}
              </button>
              <button className="btn-outline text-sm" onClick={() => setDraft(null)} disabled={busy}>Close</button>
            </div>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <Invoice ref={invoiceRef} bill={draftToStored(draft, computeTotals(draft.items, draft.priceIncludesGst, draft.customer.state.trim().toLowerCase() === (settings.state || '').trim().toLowerCase()))} settings={settings} />
          </div>
        </div>
      )}

      {can.createBill(user!.role) && (
        <div className="card overflow-hidden">
          <button
            className="flex w-full items-center justify-between px-4 py-4 text-left"
            onClick={() => {
              if (formOpen && editing) cancelForm();
              else setFormOpen((v) => !v);
            }}
          >
            <span className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-navy-900">
                <Plus size={20} />
              </span>
              <span>
                <span className="block font-bold text-navy-900">Create New Bill</span>
                <span className="block text-xs text-slate-500">GST tax invoice with items, totals and PDF</span>
              </span>
            </span>
            {formOpen ? <ChevronUp size={18} className="text-slate-400" /> : <ChevronDown size={18} className="text-slate-400" />}
          </button>
          {formOpen && (
            <div className="border-t border-slate-100 p-4 sm:p-6">
              <BillForm
                sellerState={settings?.state || ''}
                key={editing?.id || 'new'}
                initial={editing}
                invoiceNumber={invoiceNumber}
                onCancel={cancelForm}
                onCreated={handleCreated}
              />
            </div>
          )}
        </div>
      )}

      {draftList.length > 0 && (
        <div className="card p-4">
          <p className="mb-2 text-sm font-bold text-navy-900">
            Saved drafts ({draftList.length}) <span className="font-medium text-slate-500">· not uploaded yet</span>
          </p>
          <div className="divide-y divide-slate-100">
            {draftList.map((d) => {
              const t = computeTotals(d.items, d.priceIncludesGst, d.customer.state.trim().toLowerCase() === (settings.state || '').trim().toLowerCase());
              return (
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div>
                    <p className="text-sm font-semibold text-navy-900">
                      {d.invoiceNumber} · {d.customer.name} <StatusChip status="draft" />
                    </p>
                    <p className="text-xs text-slate-500">{fmtDDMMYYYY(d.date)} · {inr(t.total)}</p>
                  </div>
                  <div className="flex gap-1">
                    <button className="btn-outline px-2.5 py-1.5 text-xs" onClick={() => { setDraft(d); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                      <Eye size={14} /> View
                    </button>
                    <button className="btn-outline px-2.5 py-1.5 text-xs" onClick={() => startEdit(d)}>
                      <Pencil size={14} /> Edit
                    </button>
                    <button className="rounded-lg p-2 text-red-500 hover:bg-red-50" onClick={() => deleteDraft(d)} aria-label="Delete draft">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <FilterBar value={filter} onChange={setFilter} dates={bills.map((b) => b.date)} />

      {error ? (
        <ErrorState message={error} onRetry={onRefresh} />
      ) : loading ? (
        <div className="card p-8 text-center text-sm font-medium text-slate-500">Loading bills…</div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<FileText size={22} />}
          title="No bills here yet"
          hint="Bills you upload appear here. Create your first bill with the button above."
        />
      ) : (
        <div className="space-y-3">
          {/* mobile cards */}
          <div className="space-y-3 lg:hidden">
            {filtered.map((b) => (
              <div key={b.invoiceNumber} className="card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-navy-900">{b.invoiceNumber}</p>
                    <p className="text-xs text-slate-500">{fmtDDMMYYYY(b.date)}</p>
                  </div>
                  <StatusChip status={b.status === 'draft' ? 'draft' : 'synced'} />
                </div>
                <p className="mt-2 text-sm font-semibold">{b.customerName}</p>
                <p className="text-xs text-slate-500">{[b.city, b.state].filter(Boolean).join(', ')}</p>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                  <div>
                    <p className="text-[11px] text-slate-500">Taxable {inr(b.taxable)} · Tax {inr(b.tax)}</p>
                    <p className="font-extrabold text-navy-900">{inr(b.total)}</p>
                  </div>
                  {b.pdfLink && (
                    <a href={b.pdfLink} target="_blank" rel="noreferrer" className="text-navy-600 hover:text-navy-900" title="Open PDF">
                      <FileText size={18} />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* desktop table */}
          <div className="card hidden overflow-x-auto lg:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">City</th>
                  <th className="px-4 py-3">State</th>
                  <th className="px-4 py-3 text-right">Taxable</th>
                  <th className="px-4 py-3 text-right">Tax</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">PDF</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((b) => (
                  <tr key={b.invoiceNumber} className="border-b border-slate-50 hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold">{b.invoiceNumber}</td>
                    <td className="px-4 py-3">{fmtDDMMYYYY(b.date)}</td>
                    <td className="px-4 py-3">{b.customerName}</td>
                    <td className="px-4 py-3">{b.city}</td>
                    <td className="px-4 py-3">{b.state}</td>
                    <td className="px-4 py-3 text-right">{inr(b.taxable)}</td>
                    <td className="px-4 py-3 text-right">{inr(b.tax)}</td>
                    <td className="px-4 py-3 text-right font-bold">{inr(b.total)}</td>
                    <td className="px-4 py-3"><StatusChip status={b.status === 'draft' ? 'draft' : 'synced'} /></td>
                    <td className="px-4 py-3">
                      {b.pdfLink ? (
                        <a href={b.pdfLink} target="_blank" rel="noreferrer" className="text-navy-600 hover:text-navy-900" title="Open PDF">
                          <FileText size={18} />
                        </a>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-navy-50 font-bold text-navy-900">
                  <td className="px-4 py-3" colSpan={5}>Totals ({filtered.length} bills)</td>
                  <td className="px-4 py-3 text-right">{inr(totals.taxable)}</td>
                  <td className="px-4 py-3 text-right">{inr(totals.tax)}</td>
                  <td className="px-4 py-3 text-right">{inr(totals.total)}</td>
                  <td className="px-4 py-3" colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

    </div>
  );
}
