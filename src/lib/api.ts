import type { CreateBillResult, DashboardData, Role, Settings, StoredBill, StoredExpense } from './types';

const APPS_SCRIPT_URL = import.meta.env.VITE_APPS_SCRIPT_URL as string | undefined;

export class ApiError extends Error {
  code: string;
  constructor(code: string, message?: string) {
    super(message || code);
    this.code = code;
  }
}

export const AUTH_EVENT = 'kp_auth_error';

function humanize(code: string): string {
  if (code.startsWith('DUPLICATE_INVOICE')) {
    return 'This invoice number already exists. A fresh number is being fetched.';
  }
  if (code === 'AUTH_REQUIRED') return 'Your session ended. Please sign in again.';
  return code.replace(/_/g, ' ').toLowerCase();
}

async function post<T>(action: string, payload: unknown): Promise<T> {
  if (!APPS_SCRIPT_URL) throw new ApiError('NOT_CONFIGURED', 'Apps Script URL is not configured');
  const token = localStorage.getItem('kp_token') || '';
  let res: Response;
  try {
    res = await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, token, payload }),
    });
  } catch {
    throw new ApiError('NETWORK', 'Could not reach the server. Check your connection.');
  }
  if (!res.ok) throw new ApiError('NETWORK', `Request failed (${res.status})`);
  const json = await res.json();
  if (!json || json.ok !== true) {
    const code = (json && json.error) || 'UNKNOWN';
    if (code === 'AUTH_REQUIRED') {
      clearSession();
      window.dispatchEvent(new Event(AUTH_EVENT));
    }
    throw new ApiError(code, humanize(code));
  }
  return json.data as T;
}

export function hasApi(): boolean {
  return Boolean(APPS_SCRIPT_URL);
}

export function saveSession(token: string): void {
  localStorage.setItem('kp_token', token);
}

export function clearSession(): void {
  localStorage.removeItem('kp_token');
  localStorage.removeItem('kp_user');
}

export interface LoginData {
  token: string;
  role: Role;
  name: string;
  username: string;
}

export function login(username: string, password: string) {
  return post<LoginData>('login', { username, password });
}

export function getSettings() {
  return post<Settings>('getSettings', {});
}

export function getNextInvoiceNumber(date?: string) {
  return post<{ invoiceNumber: string }>('getNextInvoiceNumber', { date });
}

export function uploadFile(
  kind: 'bill' | 'expense',
  date: string,
  fileName: string,
  mimeType: string,
  base64: string,
) {
  return post<{ id: string; url: string }>('uploadFile', { kind, date, fileName, mimeType, base64 });
}

export interface CreateBillPayload {
  invoiceNumber: string;
  date: string;
  subOrderNum?: string;
  status?: string;
  paymentStatus?: string;
  priceIncludesGst: boolean;
  pdfLink?: string;
  customer: { name: string; phone: string; gstin: string; city: string; state: string };
  items: { product: string; hsn: string; qty: number; rate: number; gstRate: number; discount?: number }[];
}

export function createBill(bill: CreateBillPayload) {
  return post<CreateBillResult>('createBill', bill);
}

export function listBills(from?: string, to?: string) {
  return post<{ bills: StoredBill[] }>('listBills', { from, to });
}

export function deleteBill(invoiceNumber: string) {
  return post<{ ok: true }>('deleteBill', { invoiceNumber });
}

export interface CreateExpensePayload {
  date: string;
  invoiceNo: string;
  gstin: string;
  category: string;
  paymentMode: string;
  itc: string;
  notes: string;
  photos: string[];
  items: { hsn: string; item: string; qty: number; taxable: number; cgst: number; sgst: number; igst: number }[];
}

export function createExpense(expense: CreateExpensePayload) {
  return post<{ id: string; total: number; warning?: string }>('createExpense', expense);
}

export function listExpenses(from?: string, to?: string) {
  return post<{ expenses: StoredExpense[] }>('listExpenses', { from, to });
}

export function deleteExpense(id: string) {
  return post<{ ok: true }>('deleteExpense', { id });
}

export function getDashboard(from: string, to: string) {
  return post<DashboardData>('getDashboard', { from, to });
}

export function changePassword(oldPassword: string, newPassword: string) {
  return post<{ ok: true }>('changePassword', { oldPassword, newPassword });
}

export const api = {
  login,
  getSettings,
  getNextInvoiceNumber,
  uploadFile,
  createBill,
  listBills,
  deleteBill,
  createExpense,
  listExpenses,
  deleteExpense,
  getDashboard,
  changePassword,
};