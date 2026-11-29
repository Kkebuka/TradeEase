import { generateId } from './helpers';

export const KEYS = {
  user: 'tradeease_user',
  rate: 'tradeease_dollar_rate',
  sessions: 'tradeease_sessions',
  business: 'tradeease_business',
  invoices: 'tradeease_invoices',
  invoiceCounter: 'tradeease_invoice_counter',
  debtors: 'tradeease_debtors'
};

export function getItem(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function setItem(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeItem(key) {
  localStorage.removeItem(key);
}

export function getUser() {
  return getItem(KEYS.user, null);
}

export function saveUser(payload) {
  setItem(KEYS.user, payload);
  return payload;
}

export function getSessions() {
  return getItem(KEYS.sessions, []);
}

export function saveSession(session) {
  const sessions = getSessions();
  const index = sessions.findIndex((row) => row.id === session.id);
  if (index >= 0) sessions[index] = session;
  else sessions.unshift(session);
  setItem(KEYS.sessions, sessions);
}

export function deleteSession(id) {
  setItem(KEYS.sessions, getSessions().filter((row) => row.id !== id));
}

export function getBusinessProfile() {
  return getItem(KEYS.business, null);
}

export function saveBusinessProfile(profile) {
  setItem(KEYS.business, profile);
}

export function getInvoices() {
  return getItem(KEYS.invoices, []);
}

function readInvoiceCounter() {
  const current = Number(localStorage.getItem(KEYS.invoiceCounter) || '0');
  return Number.isFinite(current) && current >= 0 ? current : 0;
}

// The number the next new invoice will get. Has NO side effects, so it is safe
// to call while rendering (calling a counter-incrementing function on every
// render used to skip dozens of numbers).
export function peekNextInvoiceNumber() {
  return `INV-${String(readInvoiceCounter() + 1).padStart(4, '0')}`;
}

// Marks an invoice number as used. Called when an invoice is saved or its PDF
// is shared/downloaded (a number on a sent PDF must never be reused).
// Idempotent: claiming the same number twice changes nothing.
export function claimInvoiceNumber(invoiceNumber) {
  const n = Number(String(invoiceNumber || '').replace(/\D/g, ''));
  if (Number.isFinite(n) && n > readInvoiceCounter()) {
    localStorage.setItem(KEYS.invoiceCounter, String(n));
  }
}

export function saveInvoice(invoice) {
  const invoices = getInvoices();
  const idx = invoices.findIndex((row) => row.id === invoice.id);
  if (idx >= 0) invoices[idx] = invoice;
  else {
    invoices.unshift(invoice);
    claimInvoiceNumber(invoice.invoiceNumber);
  }
  setItem(KEYS.invoices, invoices);
}

export function deleteInvoice(id) {
  const invoices = getInvoices().filter((invoice) => invoice.id !== id);
  setItem(KEYS.invoices, invoices);
}

export function getDebtors() {
  return getItem(KEYS.debtors, []);
}

export function saveDebtors(debtors) {
  setItem(KEYS.debtors, debtors);
}

export function createSessionSkeleton(name = '') {
  return {
    id: generateId('sess'),
    name: name?.trim() || `Shipment · ${new Date().toLocaleDateString('en-NG')}`,
    createdAt: new Date().toISOString(),
    constants: {
      dollarRate: '',
      freightUSD: '',
      clearingNGN: '',
      containerCBM: ''
    },
    items: []
  };
}

export function createInvoiceSkeleton() {
  return {
    id: generateId('inv'),
    invoiceNumber: peekNextInvoiceNumber(),
    createdAt: new Date().toISOString(),
    customerName: '',
    items: [{ id: generateId('line'), name: '', unitPrice: '', quantity: 1, subtotal: 0 }],
    grandTotal: 0,
    status: 'Saved'
  };
}
