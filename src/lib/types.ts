export type Role = 'admin' | 'ca' | 'user';

export interface User {
  username: string;
  token: string;
  role: Role;
  name: string;
}

export interface Settings {
  gstin?: string;
  name?: string;
  address?: string;
  state?: string;
  stateCode?: string;
  phone?: string;
  email?: string;
  bank?: string;
  terms?: string;
  logoUrl?: string;
  [key: string]: string | undefined;
}

export interface BillItem {
  product: string;
  hsn: string;
  qty: number;
  rate: number;
  gstRate: number;
  discount?: number;
}

export interface Customer {
  name: string;
  phone: string;
  gstin: string;
  city: string;
  state: string;
}

export interface BillDraft {
  id: string;
  invoiceNumber: string;
  date: string; // YYYY-MM-DD
  priceIncludesGst: boolean;
  customer: Customer;
  items: BillItem[];
}

export interface StoredBillItem {
  product: string;
  hsn: string;
  qty: number;
  rate?: number; // per-unit price excluding GST
  gstRate: number;
  amount: number;
  taxable: number;
  tax: number;
}

export interface StoredBill {
  invoiceNumber: string;
  date: string;
  customerName: string;
  customerPhone: string;
  city: string;
  state: string;
  status?: string;
  paymentStatus?: string;
  pdfLink?: string;
  items: StoredBillItem[];
  taxable: number;
  tax: number;
  total: number;
  cgst: number;
  sgst: number;
  igst: number;
}

export interface CreateBillResult {
  invoiceNumber: string;
  taxable: number;
  tax: number;
  total: number;
}

export interface ExpenseItem {
  hsn: string;
  item: string;
  qty: number;
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
}

export interface PendingPhoto {
  base64: string;
  mimeType: string;
  previewUrl: string;
}

export interface ExpenseDraft {
  id: string;
  date: string;
  invoiceNo: string;
  gstin: string;
  category: string;
  paymentMode: string;
  itc: string;
  notes: string;
  items: ExpenseItem[];
  photos: PendingPhoto[];
}

export interface StoredExpenseItem extends ExpenseItem {}

export interface StoredExpense {
  id: string;
  date: string;
  invoiceNo: string;
  gstin: string;
  category: string;
  paymentMode: string;
  itc: string;
  notes: string;
  photos: string[];
  items: StoredExpenseItem[];
  taxable: number;
  tax: number;
  total: number;
}

export interface DashboardData {
  bills: { count: number; taxable: number; gst: number; total: number };
  returns: { count: number; total: number };
  purchases: { count: number; taxable: number; gst: number; total: number; itc: number };
  netGstPayable: number;
}

export interface Totals {
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
}
