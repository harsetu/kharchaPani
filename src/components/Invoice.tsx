import { forwardRef } from 'react';
import { StoredBill, Settings } from '../lib/types';
import { amountInWords, fmtDDMMYYYY, inr, inrPlain } from '../lib/format';

const Invoice = forwardRef<HTMLDivElement, { bill: StoredBill; settings: Settings }>(function Invoice(
  { bill, settings },
  ref,
) {
  const sameState =
    (bill.state || '').trim().toLowerCase() === (settings.state || '').trim().toLowerCase();

  return (
    <div ref={ref} className="mx-auto w-[760px] max-w-full bg-white p-8 text-navy-900" style={{ minHeight: '1000px' }}>
      {/* header */}
      <div className="flex items-start justify-between border-b-2 border-navy-900 pb-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">{settings.name || 'Tax Invoice'}</h1>
          <p className="mt-1 text-xs text-slate-600">
            {settings.address}
            {settings.state ? `, ${settings.state}` : ''}
          </p>
          <p className="text-xs text-slate-600">
            {settings.phone}
            {settings.email ? ` · ${settings.email}` : ''}
          </p>
          {settings.gstin && <p className="text-xs text-slate-600">GSTIN: {settings.gstin}</p>}
        </div>
        <div className="text-right">
          <p className="text-xs font-bold uppercase tracking-widest text-slate-500">Tax Invoice</p>
          <p className="mt-1 text-xs text-slate-700">Invoice No: <span className="font-bold">{bill.invoiceNumber}</span></p>
          <p className="text-xs text-slate-700">Date: {fmtDDMMYYYY(bill.date)}</p>
        </div>
      </div>

      {/* customer */}
      <div className="mt-4 rounded-lg border border-slate-200 p-4">
        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Billed to</p>
        <p className="text-sm font-bold">{bill.customerName}</p>
        <p className="text-xs text-slate-600">
          {[bill.customerPhone, bill.city, bill.state].filter(Boolean).join(' · ')}
        </p>
      </div>

      {/* items */}
      <table className="mt-4 w-full border-collapse text-xs">
        <thead>
          <tr className="bg-navy-900 text-white">
            <th className="px-2 py-1.5 text-left font-semibold">Item</th>
            <th className="px-2 py-1.5 text-left font-semibold">HSN</th>
            <th className="px-2 py-1.5 text-right font-semibold">Qty</th>
            <th className="px-2 py-1.5 text-right font-semibold">Rate</th>
            <th className="px-2 py-1.5 text-right font-semibold">GST%</th>
            <th className="px-2 py-1.5 text-right font-semibold">Amount</th>
            <th className="px-2 py-1.5 text-right font-semibold">Tax</th>
          </tr>
        </thead>
        <tbody>
          {bill.items.map((it, i) => (
            <tr key={i} className="border-b border-slate-100">
              <td className="px-2 py-1.5">{it.product}</td>
              <td className="px-2 py-1.5">{it.hsn}</td>
              <td className="px-2 py-1.5 text-right">{inrPlain(it.qty)}</td>
              <td className="px-2 py-1.5 text-right">{inr(it.rate ?? (it.qty ? it.taxable / it.qty : it.taxable))}</td>
              <td className="px-2 py-1.5 text-right">{it.gstRate}%</td>
              <td className="px-2 py-1.5 text-right font-semibold">{inr(it.taxable)}</td>
              <td className="px-2 py-1.5 text-right">{inr(it.tax)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* totals */}
      <div className="mt-4 flex justify-end">
        <div className="w-64 space-y-1">
          <div className="flex justify-between text-xs"><span className="text-slate-500">Taxable value</span><span className="font-semibold">{inr(bill.taxable)}</span></div>
          {sameState || (!bill.igst && (bill.cgst || bill.sgst)) ? (
            <>
              <div className="flex justify-between text-xs"><span className="text-slate-500">CGST</span><span className="font-semibold">{inr(bill.cgst)}</span></div>
              <div className="flex justify-between text-xs"><span className="text-slate-500">SGST</span><span className="font-semibold">{inr(bill.sgst)}</span></div>
            </>
          ) : (
            <div className="flex justify-between text-xs"><span className="text-slate-500">IGST</span><span className="font-semibold">{inr(bill.igst)}</span></div>
          )}
          <div className="flex justify-between border-t-2 border-navy-900 pt-1 text-sm font-bold">
            <span>Grand Total</span><span>{inr(bill.total)}</span>
          </div>
        </div>
      </div>

      <p className="mt-4 rounded bg-slate-50 px-3 py-2 text-center text-xs font-semibold">
        {amountInWords(bill.total)}
      </p>

      {settings.bank && (
        <div className="mt-4 rounded border border-slate-200 p-3 text-xs">
          <p className="font-bold uppercase tracking-wide text-slate-500">Bank details</p>
          <p className="whitespace-pre-line text-slate-700">{settings.bank}</p>
        </div>
      )}

      {settings.terms && (
        <div className="mt-3 text-[10px] text-slate-500">
          <p className="font-bold uppercase tracking-wide">Terms &amp; conditions</p>
          <p className="whitespace-pre-line">{settings.terms}</p>
        </div>
      )}

      <div className="mt-6 border-t border-slate-200 pt-3 text-center text-[10px] text-slate-400">
        This is a computer-generated invoice. Thank you for your business.
      </div>
    </div>
  );
});

export default Invoice;
