import { createBill, createExpense, getNextInvoiceNumber, uploadFile } from './api';
import { BillDraft, ExpenseDraft } from './types';

const BILLS_KEY = 'kp_draft_bills';
const EXPENSES_KEY = 'kp_draft_expenses';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, rows: unknown[]): void {
  localStorage.setItem(key, JSON.stringify(rows));
}

export function getDraftBills(): BillDraft[] {
  return read<BillDraft[]>(BILLS_KEY, []);
}

export function getDraftExpenses(): ExpenseDraft[] {
  return read<ExpenseDraft[]>(EXPENSES_KEY, []);
}

export function saveDraftBill(bill: BillDraft): void {
  write(BILLS_KEY, [bill, ...getDraftBills()]);
}

export function saveDraftExpense(expense: ExpenseDraft): void {
  write(EXPENSES_KEY, [expense, ...getDraftExpenses()]);
}

export function updateDraftBill(bill: BillDraft): void {
  const rows = getDraftBills();
  const exists = rows.some((b) => b.id === bill.id);
  write(BILLS_KEY, exists ? rows.map((b) => (b.id === bill.id ? bill : b)) : [bill, ...rows]);
}

export function removeDraftBill(id: string): void {
  write(BILLS_KEY, getDraftBills().filter((b) => b.id !== id));
}

export function removeDraftExpense(id: string): void {
  write(EXPENSES_KEY, getDraftExpenses().filter((e) => e.id !== id));
}

export function countDrafts(): number {
  return getDraftBills().length + getDraftExpenses().length;
}

export interface UploadOutcome {
  ok: number;
  failed: { ref: string; error: string; code?: string }[];
}

export class DuplicateInvoiceSignal extends Error {
  invoiceNumber: string;
  constructor(invoiceNumber: string) {
    super('DUPLICATE_INVOICE');
    this.invoiceNumber = invoiceNumber;
  }
}

/** Uploads every draft bill then expense. Throws DuplicateInvoiceSignal when a bill number is taken. */
export async function uploadAllDrafts(
  onProgress?: (msg: string) => void,
): Promise<UploadOutcome> {
  const failed: { ref: string; error: string; code?: string }[] = [];
  let ok = 0;

  for (const original of getDraftBills()) {
    let bill = original;
    try {
      onProgress?.(`Uploading bill ${bill.invoiceNumber}…`);
      const send = () =>
        createBill({
          invoiceNumber: bill.invoiceNumber,
          date: bill.date,
          priceIncludesGst: bill.priceIncludesGst,
          customer: bill.customer,
          items: bill.items,
        });
      try {
        await send();
      } catch (err) {
        const code = err instanceof Error ? (err as any).code || '' : '';
        if (!code.startsWith('DUPLICATE_INVOICE')) throw err;
        // Number was taken by another bill: give this draft the next free one and retry once.
        const fresh = await getNextInvoiceNumber(bill.date);
        bill = { ...bill, invoiceNumber: fresh.invoiceNumber };
        updateDraftBill(bill);
        onProgress?.(`Invoice number was taken, retrying as ${bill.invoiceNumber}…`);
        await send();
      }
      removeDraftBill(bill.id);
      ok += 1;
    } catch (err) {
      const code = err instanceof Error ? (err as any).code || '' : '';
      failed.push({
        ref: `Bill ${bill.invoiceNumber}`,
        error: err instanceof Error ? err.message : 'Upload failed',
        code,
      });
    }
  }

  for (const exp of getDraftExpenses()) {
    try {
      onProgress?.(`Uploading expense dated ${exp.date}…`);
      const photos: string[] = [];
      for (const [i, p] of exp.photos.entries()) {
        onProgress?.(`Uploading photo ${i + 1}…`);
        const res = await uploadFile(
          'expense',
          exp.date,
          `expense-${exp.date}-${exp.id}-${i + 1}.jpg`,
          p.mimeType,
          p.base64,
        );
        photos.push(res.url);
      }
      await createExpense({
        date: exp.date,
        invoiceNo: exp.invoiceNo,
        gstin: exp.gstin,
        category: exp.category,
        paymentMode: exp.paymentMode,
        itc: exp.itc,
        notes: exp.notes,
        photos,
        items: exp.items,
      });
      removeDraftExpense(exp.id);
      ok += 1;
    } catch (err) {
      failed.push({
        ref: `Expense ${exp.date}`,
        error: err instanceof Error ? err.message : 'Upload failed',
      });
    }
  }

  return { ok, failed };
}
