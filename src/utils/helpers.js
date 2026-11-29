// Public install link printed on receipts, PDFs and WhatsApp messages.
// Set VITE_APP_URL in .env (e.g. VITE_APP_URL=https://your-app.vercel.app) once
// you have a live address you control. While it's empty, receipts carry plain
// "Made with TradeEase" branding and no link — never an address you don't own.
const rawAppUrl = String(import.meta.env?.VITE_APP_URL || '').trim().replace(/\/+$/, '');
export const APP_URL = /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(rawAppUrl) ? rawAppUrl : '';
export const APP_HOST = APP_URL.replace(/^https?:\/\//, '');

// Sign-off for WhatsApp messages; includes the link only when one is configured.
export function shareSignature() {
  return APP_URL ? `Made with TradeEase — free app for traders:\n${APP_URL}` : 'Made with TradeEase';
}

export function formatNaira(amount) {
  const normalized = typeof amount === 'string' ? amount.replace(/,/g, '') : amount;
  const safeAmount = Number.isFinite(Number(normalized)) ? Number(normalized) : 0;
  return `₦${Math.round(safeAmount).toLocaleString('en-NG')}`;
}

export function formatUSD(amount) {
  const normalized = typeof amount === 'string' ? amount.replace(/,/g, '') : amount;
  const safeAmount = Number.isFinite(Number(normalized)) ? Number(normalized) : 0;
  return `$${safeAmount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

export function formatDate(dateString) {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

export function formatShortDate(dateString) {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'short'
  });
}

export function generateId(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function toNumber(value) {
  const normalized = typeof value === 'string' ? value.replace(/,/g, '') : value;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}
