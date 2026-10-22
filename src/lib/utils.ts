import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// SQLite stores datetimes as "YYYY-MM-DD HH:MM:SS" (no timezone suffix).
// Without the "T" + "Z" suffix, browsers interpret bare strings as local time,
// causing wrong durations when the server is in a different timezone.
// This helper forces UTC interpretation in all browsers.
export const normalizeString = (str: string | null | undefined): string => {
  if (!str) return '';
  return str
    .toString()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
};

export const matchProduct = (product: { name: string; id: string }, query: string): boolean => {
  const queryNormalized = normalizeString(query).trim();
  if (!queryNormalized) return false;
  const queryTokens = queryNormalized.split(/\s+/);
  const nameNormalized = normalizeString(product.name);
  const idNormalized = normalizeString(product.id);
  return queryTokens.every(token =>
    nameNormalized.includes(token) || idNormalized.includes(token)
  );
};

export const matchCustomer = (customer: { first_name?: string; last_name?: string; rut?: string; contact?: string }, query: string): boolean => {
  const queryNormalized = normalizeString(query).trim();
  if (!queryNormalized) return false;
  const queryTokens = queryNormalized.split(/\s+/);
  const fullNameNormalized = normalizeString(`${customer.first_name || ''} ${customer.last_name || ''}`);
  const rutNormalized = normalizeString(customer.rut || '');
  const contactNormalized = normalizeString(customer.contact || '');
  return queryTokens.every(token =>
    fullNameNormalized.includes(token) ||
    rutNormalized.includes(token) ||
    contactNormalized.includes(token)
  );
};

let _onUnauthorized: (() => void) | null = null;

export function initApiFetch(onUnauthorized: () => void): void {
  _onUnauthorized = onUnauthorized;
}

export async function apiFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const response = await fetch(input, init);
  if (response.status === 401) {
    const urlStr = typeof input === 'string' ? input : (input as Request).url;
    if (!urlStr.includes('/api/auth/login') && !urlStr.includes('/api/auth/session')) {
      _onUnauthorized?.();
    }
  }
  return response;
}

export function parseUTCDate(dateStr: string): Date {
  if (!dateStr) return new Date(0); // epoch sentinel — callers can detect invalid input
  if (dateStr.endsWith('Z') || dateStr.includes('T')) {
    return new Date(dateStr);
  }
  return new Date(dateStr.replace(' ', 'T') + 'Z');
}
