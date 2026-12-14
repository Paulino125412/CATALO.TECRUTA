import {
  type Product,
  type SalesNoteProfile,
  type Settings,
  clean,
  displayBrand,
  formatPhoneDisplay,
  norm,
  spec,
} from './catalog.ts';

export type DiscountMode = 'amount' | 'percent';

export type PaymentCondition = 'Contado' | 'Crédito' | 'Contraentrega';

export type SaleNoteStatus = 'CANCELADO' | 'PENDIENTE' | 'PARCIAL' | 'ANULADO';

export type PaymentMethod =
  | 'Transferencia'
  | 'Yape'
  | 'Plin'
  | 'Efectivo'
  | 'Tarjeta'
  | 'Depósito';

export type SaleNoteCompany = {
  name: string;
  ruc: string;
  addressLine1: string;
  addressLine2: string;
  email: string;
  phone: string;
};

export type SaleNoteClient = {
  name: string;
  docLabel: string;
  docNumber: string;
  address: string;
  phone: string;
  status: SaleNoteStatus;
};

export type SaleNoteItem = {
  id: string;
  productId?: string;
  sku: string;
  quantity: number;
  unit: string;
  description: string;
  model: string;
  brand: string;
  catalogPrice: number;
  unitPrice: number;
  discountMode: DiscountMode;
  discountValue: number;
};

export type SaleNotePayment = {
  id: string;
  method: PaymentMethod;
  amount: number;
  reference?: string;
};

export type SaleNoteDocumentData = {
  series: string;
  correlative: number;
  company: SaleNoteCompany;
  client: SaleNoteClient;
  issueDateTime: string;
  dueDate: string;
  seller: string;
  items: SaleNoteItem[];
  paymentCondition: PaymentCondition;
  payments: SaleNotePayment[];
  autoSyncSinglePayment: boolean;
  notes: string;
};

export type ComputedItemTotals = {
  gross: number;
  discountAmount: number;
  lineTotal: number;
};

export type ComputedNoteTotals = {
  totalUnits: number;
  subtotalGross: number;
  totalDiscount: number;
  grandTotal: number;
  totalPaid: number;
  balanceDue: number;
};

export type SavedSaleNote = {
  id: string;
  createdAt: string;
  updatedAt: string;
  data: SaleNoteDocumentData;
};

export type SavedNotesSummary = {
  totalCount: number;
  activeTotalAmount: number;
  paidCount: number;
  pendingCount: number;
  annulledCount: number;
};

export const SALE_NOTE_COMPANY_STORAGE_KEY = 'tecruta_sale_note_company_v1';
export const SALE_NOTE_COUNTER_STORAGE_KEY = 'tecruta_sale_note_counter_v1';
export const SALE_NOTES_ARCHIVE_STORAGE_KEY = 'tecruta_saved_sales_notes_v1';

export const DEFAULT_UNITS = ['NIU', 'UND', 'CAJA', 'KIT', 'PAR'] as const;

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Transferencia',
  'Yape',
  'Plin',
  'Efectivo',
  'Tarjeta',
  'Depósito',
];

export const SALE_NOTE_STATUSES: SaleNoteStatus[] = [
  'CANCELADO',
  'PENDIENTE',
  'PARCIAL',
  'ANULADO',
];

export const PAYMENT_CONDITIONS: PaymentCondition[] = [
  'Contado',
  'Crédito',
  'Contraentrega',
];

export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatAmount(value: number): string {
  return round2(value).toFixed(2);
}

export function formatCorrelative(series: string, correlative: number): string {
  const safeSeries = (series || 'NV01').trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || 'NV01';
  const safeNum = Math.max(1, Math.floor(Number.isFinite(correlative) ? correlative : 1));
  return `${safeSeries}-${String(safeNum).padStart(8, '0')}`;
}

export function getLimaDateAndTime(now: Date = new Date()): {
  issueDateTime: string;
  dueDate: string;
} {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(now);

    const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
    const y = get('year');
    const m = get('month');
    const d = get('day');
    const hh = get('hour') === '24' ? '00' : get('hour');
    const mm = get('minute');
    const ss = get('second');
    const dateStr = `${y}-${m}-${d}`;
    return {
      issueDateTime: `${dateStr} / ${hh}:${mm}:${ss}`,
      dueDate: dateStr,
    };
  } catch {
    const iso = now.toISOString();
    const dateStr = iso.slice(0, 10);
    const timeStr = iso.slice(11, 19);
    return {
      issueDateTime: `${dateStr} / ${timeStr}`,
      dueDate: dateStr,
    };
  }
}

export function createDefaultCompany(
  whatsapps: string[] = [],
  website = 'tecruta.com'
): SaleNoteCompany {
  const formattedPhones = whatsapps
    .map((w) => formatPhoneDisplay(w))
    .filter(Boolean)
    .join(' / ');
  const cleanWeb = (website || 'tecruta.com')
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '')
    .toUpperCase();

  return {
    name: 'TECRUTA',
    ruc: '',
    addressLine1: '',
    addressLine2: cleanWeb,
    email: '',
    phone: formattedPhones,
  };
}

export function createDefaultClient(): SaleNoteClient {
  return {
    name: '',
    docLabel: 'DNI / RUC',
    docNumber: '',
    address: '',
    phone: '',
    status: 'CANCELADO',
  };
}

export function extractProductModel(product: Product): string {
  const fromSpec =
    spec(product, 'Modelo / SKU') ||
    spec(product, 'Modelo') ||
    spec(product, 'Código del fabricante') ||
    spec(product, 'P/N');
  if (fromSpec) {
    const cleaned = clean(fromSpec).replace(/\s*\(SKU:?\s*([^)]+)\)/i, ' $1').trim();
    if (cleaned.length <= 24) return cleaned;
  }
  const sku = clean(product.sku || '');
  if (sku) {
    return sku.replace(/-/g, ' ');
  }
  return '';
}

export function createSaleNoteItemFromProduct(product: Product, id: string): SaleNoteItem {
  const unitPrice = round2(Math.max(0, Number(product.price) || 0));
  return {
    id,
    productId: product.id,
    sku: clean(product.sku || product.id.slice(0, 10)).toUpperCase(),
    quantity: 1,
    unit: 'NIU',
    description: clean(product.name).toUpperCase(),
    model: extractProductModel(product).toUpperCase(),
    brand: displayBrand(product).toUpperCase(),
    catalogPrice: unitPrice,
    unitPrice,
    discountMode: 'amount',
    discountValue: 0,
  };
}

export function createBlankManualItem(id: string): SaleNoteItem {
  return {
    id,
    sku: '',
    quantity: 1,
    unit: 'NIU',
    description: '',
    model: '',
    brand: 'TECRUTA',
    catalogPrice: 0,
    unitPrice: 0,
    discountMode: 'amount',
    discountValue: 0,
  };
}

export function computeItemTotals(item: SaleNoteItem): ComputedItemTotals {
  const qty = Math.max(0, Number.isFinite(item.quantity) ? item.quantity : 0);
  const price = Math.max(0, Number.isFinite(item.unitPrice) ? item.unitPrice : 0);
  const gross = round2(qty * price);

  const rawDiscount = Math.max(0, Number.isFinite(item.discountValue) ? item.discountValue : 0);
  let discountAmount = 0;

  if (item.discountMode === 'percent') {
    const clampedPercent = Math.min(100, rawDiscount);
    discountAmount = round2((gross * clampedPercent) / 100);
  } else {
    discountAmount = round2(Math.min(gross, rawDiscount));
  }

  const lineTotal = round2(Math.max(0, gross - discountAmount));
  return { gross, discountAmount, lineTotal };
}

export function computeNoteTotals(
  items: SaleNoteItem[],
  payments: SaleNotePayment[],
  autoSyncSinglePayment = true
): ComputedNoteTotals {
  let totalUnits = 0;
  let subtotalGross = 0;
  let totalDiscount = 0;
  let grandTotal = 0;

  for (const item of items) {
    const qty = Math.max(0, Number.isFinite(item.quantity) ? item.quantity : 0);
    const computed = computeItemTotals(item);
    totalUnits += qty;
    subtotalGross += computed.gross;
    totalDiscount += computed.discountAmount;
    grandTotal += computed.lineTotal;
  }

  subtotalGross = round2(subtotalGross);
  totalDiscount = round2(totalDiscount);
  grandTotal = round2(grandTotal);

  const effectivePayments = resolveEffectivePayments(payments, grandTotal, autoSyncSinglePayment);
  const totalPaid = round2(
    effectivePayments.reduce((sum, p) => sum + Math.max(0, Number(p.amount) || 0), 0)
  );
  const balanceDue = round2(Math.max(0, grandTotal - totalPaid));

  return {
    totalUnits: round2(totalUnits),
    subtotalGross,
    totalDiscount,
    grandTotal,
    totalPaid,
    balanceDue,
  };
}

export function resolveEffectivePayments(
  payments: SaleNotePayment[],
  grandTotal: number,
  autoSyncSinglePayment: boolean
): SaleNotePayment[] {
  if (payments.length === 0) {
    return [{ id: 'pay-default', method: 'Transferencia', amount: round2(grandTotal) }];
  }
  if (autoSyncSinglePayment && payments.length === 1) {
    return [{ ...payments[0], amount: round2(grandTotal) }];
  }
  return payments;
}

/**
 * Ranks and filters all catalog products by SKU code, product name, brand, or model.
 * Exact SKU match > SKU startsWith > SKU contains > Name startsWith > All tokens match.
 */
export function searchCatalogProducts(
  products: Product[],
  query: string,
  limit = 14
): Product[] {
  const q = norm(query);
  if (!q) {
    return [...products]
      .sort((a, b) => (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0) || a.name.localeCompare(b.name, 'es'))
      .slice(0, limit);
  }

  const qCompact = q.replace(/[\s\-_/]+/g, '');
  const tokens = q.split(/\s+/).filter(Boolean);

  const scored: { product: Product; score: number }[] = [];

  for (const p of products) {
    const skuNorm = norm(p.sku || '');
    const skuCompact = skuNorm.replace(/[\s\-_/]+/g, '');
    const nameNorm = norm(p.name || '');
    const brandNorm = norm(displayBrand(p));
    const modelNorm = norm(extractProductModel(p));
    const haystack = `${skuNorm} ${nameNorm} ${brandNorm} ${modelNorm}`;

    let score = 0;

    if (skuNorm === q || (qCompact.length >= 2 && skuCompact === qCompact)) {
      score = 1000;
    } else if (skuNorm.startsWith(q) || (qCompact.length >= 2 && skuCompact.startsWith(qCompact))) {
      score = 800;
    } else if (skuNorm.includes(q) || (qCompact.length >= 2 && skuCompact.includes(qCompact))) {
      score = 650;
    } else if (nameNorm.startsWith(q)) {
      score = 500;
    } else if (nameNorm.includes(q)) {
      score = 400;
    } else if (tokens.every((t) => haystack.includes(t) || skuCompact.includes(t.replace(/[\s\-_/]+/g, '')))) {
      score = 300;
    } else {
      continue;
    }

    // Small tie-breaker favoring products currently in stock
    if (p.stock > 0) score += 20;
    scored.push({ product: p, score });
  }

  return scored
    .sort((a, b) => b.score - a.score || a.product.name.localeCompare(b.product.name, 'es'))
    .slice(0, limit)
    .map((entry) => entry.product);
}

const LEGACY_PLACEHOLDER_EMAILS = new Set(['VENTAS@TECRUTA.COM', 'TECHI@SISTEMA.COM']);
const LEGACY_PLACEHOLDER_ADDRESSES = new Set(['LIMA - LIMA - PERÚ', 'LIMA, LIMA, LIMA']);

function cleanLegacyPlaceholder(value: string | undefined, blocked: Set<string>): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return '';
  return blocked.has(trimmed.toUpperCase()) ? '' : trimmed;
}

export function loadSavedCompany(
  whatsapps: string[] = [],
  website = 'tecruta.com'
): SaleNoteCompany {
  const fallback = createDefaultCompany(whatsapps, website);
  try {
    const raw = localStorage.getItem(SALE_NOTE_COMPANY_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaleNoteCompany>;
    return {
      name: (parsed.name || fallback.name).trim() || 'TECRUTA',
      ruc: (parsed.ruc || '').trim(),
      addressLine1: cleanLegacyPlaceholder(parsed.addressLine1, LEGACY_PLACEHOLDER_ADDRESSES),
      addressLine2: (parsed.addressLine2 ?? fallback.addressLine2).trim(),
      email: cleanLegacyPlaceholder(parsed.email, LEGACY_PLACEHOLDER_EMAILS),
      phone: (parsed.phone ?? fallback.phone).trim(),
    };
  } catch {
    return fallback;
  }
}

export function resolveSalesNoteDefaults(settings: Pick<Settings, 'whatsapps' | 'pdfDesign' | 'salesNoteProfile'>): {
  company: SaleNoteCompany;
  defaultSeller: string;
  series: string;
  correlative: number;
} {
  const website = settings.pdfDesign?.coverWebsite || 'tecruta.com';
  const savedProfile: SalesNoteProfile | undefined = settings.salesNoteProfile;

  if (savedProfile) {
    return {
      company: {
        name: savedProfile.companyName || 'TECRUTA',
        ruc: savedProfile.ruc || '',
        addressLine1: savedProfile.addressLine1 || '',
        addressLine2: savedProfile.addressLine2 ?? website.replace(/^https?:\/\//i, '').toUpperCase(),
        email: savedProfile.email || '',
        phone: savedProfile.phone ?? createDefaultCompany(settings.whatsapps, website).phone,
      },
      defaultSeller: savedProfile.defaultSeller || '',
      series: savedProfile.series || 'NV01',
      correlative: Math.max(1, Math.floor(Number(savedProfile.correlative) || 1)),
    };
  }

  const localCounter = loadSavedCorrelative();
  return {
    company: loadSavedCompany(settings.whatsapps, website),
    defaultSeller: '',
    series: localCounter.series,
    correlative: localCounter.correlative,
  };
}

export function saveCompanyProfile(company: SaleNoteCompany): void {
  try {
    localStorage.setItem(SALE_NOTE_COMPANY_STORAGE_KEY, JSON.stringify(company));
  } catch {
    // ignore storage quota errors
  }
}

export function loadSavedCorrelative(): { series: string; correlative: number } {
  try {
    const raw = localStorage.getItem(SALE_NOTE_COUNTER_STORAGE_KEY);
    if (!raw) return { series: 'NV01', correlative: 1 };
    const parsed = JSON.parse(raw) as { series?: string; correlative?: number };
    return {
      series: parsed.series || 'NV01',
      correlative: Math.max(1, Math.floor(Number(parsed.correlative) || 1)),
    };
  } catch {
    return { series: 'NV01', correlative: 1 };
  }
}

export function saveCorrelative(series: string, correlative: number): void {
  try {
    localStorage.setItem(
      SALE_NOTE_COUNTER_STORAGE_KEY,
      JSON.stringify({ series, correlative: Math.max(1, Math.floor(correlative)) })
    );
  } catch {
    // ignore
  }
}

const VALID_STATUS_SET = new Set<string>(SALE_NOTE_STATUSES);
const VALID_CONDITION_SET = new Set<string>(PAYMENT_CONDITIONS);
const VALID_PAYMENT_METHOD_SET = new Set<string>(PAYMENT_METHODS);

function capString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function safeNonNegative(value: unknown, max = 10_000_000): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return round2(Math.min(max, num));
}

export function isValidNoteId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{3,80}$/.test(id);
}

export function sanitizeSaleNoteData(raw: unknown): SaleNoteDocumentData | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  const rawCompany =
    obj.company && typeof obj.company === 'object' && !Array.isArray(obj.company)
      ? (obj.company as Record<string, unknown>)
      : {};
  const rawClient =
    obj.client && typeof obj.client === 'object' && !Array.isArray(obj.client)
      ? (obj.client as Record<string, unknown>)
      : {};

  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  const items: SaleNoteItem[] = rawItems.slice(0, 200).map((entry, idx) => {
    const it = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {};
    const discountMode: DiscountMode = it.discountMode === 'percent' ? 'percent' : 'amount';
    return {
      id: capString(it.id, 80) || `item-${idx + 1}`,
      productId: capString(it.productId, 100) || undefined,
      sku: capString(it.sku, 60).toUpperCase(),
      quantity: Math.max(0, Math.min(100_000, round2(Number(it.quantity) || 0))),
      unit: capString(it.unit, 16).toUpperCase() || 'NIU',
      description: capString(it.description, 240),
      model: capString(it.model, 80),
      brand: capString(it.brand, 80),
      catalogPrice: safeNonNegative(it.catalogPrice),
      unitPrice: safeNonNegative(it.unitPrice),
      discountMode,
      discountValue:
        discountMode === 'percent'
          ? Math.min(100, safeNonNegative(it.discountValue, 100))
          : safeNonNegative(it.discountValue),
    };
  });

  const rawPayments = Array.isArray(obj.payments) ? obj.payments : [];
  const payments: SaleNotePayment[] = rawPayments.slice(0, 20).map((entry, idx) => {
    const p = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {};
    const methodStr = capString(p.method, 30);
    const method: PaymentMethod = VALID_PAYMENT_METHOD_SET.has(methodStr)
      ? (methodStr as PaymentMethod)
      : 'Transferencia';
    const ref = capString(p.reference, 120);
    return {
      id: capString(p.id, 80) || `pay-${idx + 1}`,
      method,
      amount: safeNonNegative(p.amount),
      ...(ref ? { reference: ref } : {}),
    };
  });

  const rawStatus = capString(rawClient.status, 24).toUpperCase();
  const status: SaleNoteStatus = VALID_STATUS_SET.has(rawStatus)
    ? (rawStatus as SaleNoteStatus)
    : 'CANCELADO';

  const rawCondition = capString(obj.paymentCondition, 24);
  const paymentCondition: PaymentCondition = VALID_CONDITION_SET.has(rawCondition)
    ? (rawCondition as PaymentCondition)
    : 'Contado';

  const series =
    capString(obj.series, 16)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '') || 'NV01';
  const correlative = Math.max(
    1,
    Math.min(99_999_999, Math.floor(Number(obj.correlative) || 1))
  );

  const fallbackDates = getLimaDateAndTime();

  return {
    series,
    correlative,
    company: {
      name: capString(rawCompany.name, 140) || 'TECRUTA',
      ruc: capString(rawCompany.ruc, 30),
      addressLine1: capString(rawCompany.addressLine1, 200),
      addressLine2: capString(rawCompany.addressLine2, 200),
      email: capString(rawCompany.email, 140),
      phone: capString(rawCompany.phone, 80),
    },
    client: {
      name: capString(rawClient.name, 160),
      docLabel: capString(rawClient.docLabel, 40) || 'DNI / RUC',
      docNumber: capString(rawClient.docNumber, 40),
      address: capString(rawClient.address, 200),
      phone: capString(rawClient.phone, 60),
      status,
    },
    issueDateTime: capString(obj.issueDateTime, 40) || fallbackDates.issueDateTime,
    dueDate: capString(obj.dueDate, 20) || fallbackDates.dueDate,
    seller: capString(obj.seller, 80),
    items,
    paymentCondition,
    payments:
      payments.length > 0
        ? payments
        : [{ id: 'pay-1', method: 'Transferencia', amount: 0 }],
    autoSyncSinglePayment:
      typeof obj.autoSyncSinglePayment === 'boolean' ? obj.autoSyncSinglePayment : payments.length <= 1,
    notes: capString(obj.notes, 600),
  };
}

export function sanitizeSavedSaleNote(raw: unknown): SavedSaleNote | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (!isValidNoteId(obj.id)) return null;
  const data = sanitizeSaleNoteData(obj.data);
  if (!data) return null;
  const nowIso = new Date().toISOString();
  return {
    id: obj.id,
    createdAt: capString(obj.createdAt, 40) || nowIso,
    updatedAt: capString(obj.updatedAt, 40) || nowIso,
    data,
  };
}

export function sortSavedNotesNewestFirst(notes: SavedSaleNote[]): SavedSaleNote[] {
  return [...notes].sort((a, b) => {
    const timeDiff = b.updatedAt.localeCompare(a.updatedAt);
    if (timeDiff !== 0) return timeDiff;
    return b.data.correlative - a.data.correlative;
  });
}

export function upsertSavedNote(notes: SavedSaleNote[], incoming: SavedSaleNote): SavedSaleNote[] {
  const exists = notes.some((n) => n.id === incoming.id);
  const next = exists
    ? notes.map((n) => (n.id === incoming.id ? incoming : n))
    : [incoming, ...notes];
  return sortSavedNotesNewestFirst(next);
}

export function deleteSavedNoteFromList(notes: SavedSaleNote[], id: string): SavedSaleNote[] {
  return notes.filter((n) => n.id !== id);
}

export function filterSavedNotes(
  notes: SavedSaleNote[],
  query: string,
  statusFilter: SaleNoteStatus | 'ALL' = 'ALL'
): SavedSaleNote[] {
  const q = norm(query);
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];

  return sortSavedNotesNewestFirst(notes).filter((entry) => {
    if (statusFilter !== 'ALL' && entry.data.client.status !== statusFilter) {
      return false;
    }
    if (tokens.length === 0) return true;

    const docNum = formatCorrelative(entry.data.series, entry.data.correlative);
    const itemsText = entry.data.items
      .map((it) => `${it.sku} ${it.description} ${it.brand} ${it.model}`)
      .join(' ');
    const paymentsText = entry.data.payments.map((p) => p.method).join(' ');
    const haystack = norm(
      [
        docNum,
        String(entry.data.correlative),
        entry.data.client.name,
        entry.data.client.docNumber,
        entry.data.client.phone,
        entry.data.seller,
        entry.data.issueDateTime,
        entry.data.client.status,
        entry.data.notes,
        paymentsText,
        itemsText,
      ].join(' ')
    );

    return tokens.every((t) => haystack.includes(t));
  });
}

export function getNextCorrelativeForSeries(
  notes: SavedSaleNote[],
  series: string,
  fallbackCorrelative = 1
): number {
  const normalizedSeries =
    (series || 'NV01').trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || 'NV01';
  let maxSaved = 0;
  for (const note of notes) {
    const noteSeries =
      (note.data.series || 'NV01').trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || 'NV01';
    if (noteSeries === normalizedSeries && note.data.correlative > maxSaved) {
      maxSaved = note.data.correlative;
    }
  }
  const safeFallback = Math.max(1, Math.floor(Number.isFinite(fallbackCorrelative) ? fallbackCorrelative : 1));
  return Math.max(safeFallback, maxSaved + 1);
}

export function summarizeSavedNotes(notes: SavedSaleNote[]): SavedNotesSummary {
  let activeTotalAmount = 0;
  let paidCount = 0;
  let pendingCount = 0;
  let annulledCount = 0;

  for (const entry of notes) {
    const status = entry.data.client.status;
    if (status === 'ANULADO') {
      annulledCount += 1;
      continue;
    }
    const computed = computeNoteTotals(
      entry.data.items,
      entry.data.payments,
      entry.data.autoSyncSinglePayment
    );
    activeTotalAmount += computed.grandTotal;
    if (status === 'CANCELADO') {
      paidCount += 1;
    } else {
      pendingCount += 1;
    }
  }

  return {
    totalCount: notes.length,
    activeTotalAmount: round2(activeTotalAmount),
    paidCount,
    pendingCount,
    annulledCount,
  };
}

export function loadCachedSavedNotes(): SavedSaleNote[] {
  try {
    const raw = localStorage.getItem(SALE_NOTES_ARCHIVE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cleanList: SavedSaleNote[] = [];
    for (const item of parsed) {
      const sanitized = sanitizeSavedSaleNote(item);
      if (sanitized) cleanList.push(sanitized);
    }
    return sortSavedNotesNewestFirst(cleanList);
  } catch {
    return [];
  }
}

export function saveCachedSavedNotes(notes: SavedSaleNote[]): void {
  try {
    localStorage.setItem(SALE_NOTES_ARCHIVE_STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // ignore storage quota errors
  }
}

export type RecentClientSuggestion = {
  name: string;
  docLabel: string;
  docNumber: string;
  address: string;
  phone: string;
  notesCount: number;
};

/**
 * Extracts unique real clients from saved notes (excluding empty names and "CLIENTES VARIOS")
 * ordered by most recently used, so returning customers can be filled in one click.
 */
export function extractRecentClientsFromSavedNotes(
  notes: SavedSaleNote[],
  query = '',
  limit = 6
): RecentClientSuggestion[] {
  const sorted = sortSavedNotesNewestFirst(notes);
  const byKey = new Map<string, RecentClientSuggestion>();

  for (const entry of sorted) {
    const rawName = (entry.data.client.name || '').trim();
    const key = norm(rawName);
    if (!key || key === 'clientes varios') continue;

    const existing = byKey.get(key);
    if (existing) {
      existing.notesCount += 1;
      if (!existing.docNumber && entry.data.client.docNumber.trim()) {
        existing.docNumber = entry.data.client.docNumber.trim();
      }
      if (!existing.address && entry.data.client.address.trim()) {
        existing.address = entry.data.client.address.trim();
      }
      if (!existing.phone && entry.data.client.phone.trim()) {
        existing.phone = entry.data.client.phone.trim();
      }
    } else {
      byKey.set(key, {
        name: rawName,
        docLabel: entry.data.client.docLabel || 'DNI / RUC',
        docNumber: (entry.data.client.docNumber || '').trim(),
        address: (entry.data.client.address || '').trim(),
        phone: (entry.data.client.phone || '').trim(),
        notesCount: 1,
      });
    }
  }

  const all = Array.from(byKey.values());
  const q = norm(query);
  if (!q) return all.slice(0, limit);

  return all
    .filter((c) => norm(`${c.name} ${c.docNumber} ${c.phone}`).includes(q))
    .slice(0, limit);
}

export function createDeliveryItem(id: string, defaultPrice = 10): SaleNoteItem {
  return {
    id,
    sku: 'ENVIO',
    quantity: 1,
    unit: 'UND',
    description: 'SERVICIO DE DELIVERY / ENVÍO',
    model: 'DELIVERY',
    brand: 'TECRUTA',
    catalogPrice: round2(Math.max(0, defaultPrice)),
    unitPrice: round2(Math.max(0, defaultPrice)),
    discountMode: 'amount',
    discountValue: 0,
  };
}

export type PaymentReconciliation = {
  state: 'exact' | 'due' | 'change';
  balanceDue: number;
  changeAmount: number;
};

export function computePaymentReconciliation(
  grandTotal: number,
  totalPaid: number
): PaymentReconciliation {
  const total = round2(Math.max(0, grandTotal));
  const paid = round2(Math.max(0, totalPaid));
  const diff = round2(paid - total);

  if (Math.abs(diff) < 0.01) {
    return { state: 'exact', balanceDue: 0, changeAmount: 0 };
  }
  if (diff < 0) {
    return { state: 'due', balanceDue: round2(Math.abs(diff)), changeAmount: 0 };
  }
  return { state: 'change', balanceDue: 0, changeAmount: diff };
}

