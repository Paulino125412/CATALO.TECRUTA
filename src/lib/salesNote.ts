import {
  DEFAULT_COMPANY_TAGLINE,
  type Product,
  type SalesNoteProfile,
  type Settings,
  clean,
  displayBrand,
  formatPhoneDisplay,
  formatWhatsappsAsPhoneLine,
  norm,
  sanitizeCompanyLogo,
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
  tagline?: string;
  ruc: string;
  addressLine1: string;
  addressLine2: string;
  email: string;
  phone: string;
  logo?: string;
  yapePlin?: string;
  bankAccounts?: string;
  warrantyText?: string;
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
  showIgvBreakdown?: boolean;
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
    tagline: DEFAULT_COMPANY_TAGLINE,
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

export function clampItemDiscount(item: SaleNoteItem): SaleNoteItem {
  const qty = Math.max(0, Number.isFinite(item.quantity) ? item.quantity : 0);
  const price = Math.max(0, Number.isFinite(item.unitPrice) ? item.unitPrice : 0);
  const gross = round2(qty * price);
  const rawDiscount = Math.max(0, Number.isFinite(item.discountValue) ? item.discountValue : 0);
  const clampedValue =
    item.discountMode === 'percent'
      ? round2(Math.min(100, rawDiscount))
      : round2(Math.min(gross, rawDiscount));

  if (clampedValue === item.discountValue) return item;
  return { ...item, discountValue: clampedValue };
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

export type IgvBreakdown = {
  taxableBase: number;
  igvAmount: number;
  total: number;
  rate: number;
};

export function computeIgvBreakdown(grandTotal: number, rate = 0.18): IgvBreakdown {
  const safeRate = Number.isFinite(rate) && rate > 0 ? rate : 0.18;
  const total = round2(Math.max(0, Number.isFinite(grandTotal) ? grandTotal : 0));
  const taxableBase = round2(total / (1 + safeRate));
  const igvAmount = round2(total - taxableBase);
  return { taxableBase, igvAmount, total, rate: safeRate };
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
  website = 'tecruta.com',
  logo = ''
): SaleNoteCompany {
  const fallback = createDefaultCompany(whatsapps, website);
  const safeLogo = sanitizeCompanyLogo(logo);
  try {
    const raw = localStorage.getItem(SALE_NOTE_COMPANY_STORAGE_KEY);
    if (!raw) return safeLogo ? { ...fallback, logo: safeLogo } : fallback;
    const parsed = JSON.parse(raw) as Partial<SaleNoteCompany>;
    const resolvedLogo = safeLogo || sanitizeCompanyLogo(parsed.logo);
    return {
      name: (parsed.name || fallback.name).trim() || 'TECRUTA',
      tagline:
        typeof parsed.tagline === 'string'
          ? parsed.tagline.trim()
          : DEFAULT_COMPANY_TAGLINE,
      ruc: (parsed.ruc || '').trim(),
      addressLine1: cleanLegacyPlaceholder(parsed.addressLine1, LEGACY_PLACEHOLDER_ADDRESSES),
      addressLine2: (parsed.addressLine2 ?? fallback.addressLine2).trim(),
      email: cleanLegacyPlaceholder(parsed.email, LEGACY_PLACEHOLDER_EMAILS),
      phone: (parsed.phone ?? fallback.phone).trim(),
      ...(resolvedLogo ? { logo: resolvedLogo } : {}),
      ...(typeof parsed.yapePlin === 'string' && parsed.yapePlin.trim()
        ? { yapePlin: parsed.yapePlin.trim() }
        : {}),
      ...(typeof parsed.bankAccounts === 'string' && parsed.bankAccounts.trim()
        ? { bankAccounts: parsed.bankAccounts.trim() }
        : {}),
      ...(typeof parsed.warrantyText === 'string' && parsed.warrantyText.trim()
        ? { warrantyText: parsed.warrantyText.trim() }
        : {}),
    };
  } catch {
    return safeLogo ? { ...fallback, logo: safeLogo } : fallback;
  }
}

export function resolveSalesNoteDefaults(
  settings: Pick<Settings, 'whatsapps' | 'pdfDesign' | 'salesNoteProfile'> & { logo?: string }
): {
  company: SaleNoteCompany;
  defaultSeller: string;
  series: string;
  correlative: number;
} {
  const website = (settings.pdfDesign?.coverWebsite || '').trim() || 'tecruta.com';
  const normalizedWebsiteUpper = website.replace(/^https?:\/\//i, '').toUpperCase();
  const syncedWhatsappPhone = formatWhatsappsAsPhoneLine(settings.whatsapps);
  const savedProfile: SalesNoteProfile | undefined = settings.salesNoteProfile;
  const safeLogo = sanitizeCompanyLogo(settings.logo);

  if (savedProfile) {
    const resolvedWebsite =
      savedProfile.addressLine2 !== undefined ? savedProfile.addressLine2.trim() : normalizedWebsiteUpper;
    const resolvedTagline =
      savedProfile.tagline !== undefined ? savedProfile.tagline.trim() : DEFAULT_COMPANY_TAGLINE;
    const resolvedYapePlin = (savedProfile.yapePlin || '').trim();
    const resolvedBankAccounts = (savedProfile.bankAccounts || '').trim();
    const resolvedWarrantyText = (savedProfile.warrantyText || '').trim();

    return {
      company: {
        name: savedProfile.companyName || 'TECRUTA',
        tagline: resolvedTagline,
        ruc: savedProfile.ruc || '',
        addressLine1: savedProfile.addressLine1 || '',
        addressLine2: resolvedWebsite,
        email: savedProfile.email || '',
        phone: syncedWhatsappPhone || savedProfile.phone || '',
        ...(safeLogo ? { logo: safeLogo } : {}),
        ...(resolvedYapePlin ? { yapePlin: resolvedYapePlin } : {}),
        ...(resolvedBankAccounts ? { bankAccounts: resolvedBankAccounts } : {}),
        ...(resolvedWarrantyText ? { warrantyText: resolvedWarrantyText } : {}),
      },
      defaultSeller: savedProfile.defaultSeller || '',
      series: savedProfile.series || 'NV01',
      correlative: Math.max(1, Math.floor(Number(savedProfile.correlative) || 1)),
    };
  }

  const localCounter = loadSavedCorrelative();
  return {
    company: loadSavedCompany(settings.whatsapps, website, safeLogo),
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
    const quantity = Math.max(0, Math.min(100_000, round2(Number(it.quantity) || 0)));
    const unitPrice = safeNonNegative(it.unitPrice);
    const rawItem: SaleNoteItem = {
      id: capString(it.id, 80) || `item-${idx + 1}`,
      productId: capString(it.productId, 100) || undefined,
      sku: capString(it.sku, 60).toUpperCase(),
      quantity,
      unit: capString(it.unit, 16).toUpperCase() || 'NIU',
      description: capString(it.description, 240),
      model: capString(it.model, 80),
      brand: capString(it.brand, 80),
      catalogPrice: safeNonNegative(it.catalogPrice),
      unitPrice,
      discountMode,
      discountValue:
        discountMode === 'percent'
          ? Math.min(100, safeNonNegative(it.discountValue, 100))
          : safeNonNegative(it.discountValue),
    };
    return clampItemDiscount(rawItem);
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
  const normalizedRawStatus = rawStatus === 'PAGADO' ? 'CANCELADO' : rawStatus;
  const status: SaleNoteStatus = VALID_STATUS_SET.has(normalizedRawStatus)
    ? (normalizedRawStatus as SaleNoteStatus)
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

  const sanitizedLogo = sanitizeCompanyLogo(rawCompany.logo);
  const hasTaglineField = typeof rawCompany.tagline === 'string';
  const sanitizedTagline = hasTaglineField ? capString(rawCompany.tagline, 120) : undefined;
  const sanitizedYapePlin = capString(rawCompany.yapePlin, 300);
  const sanitizedBankAccounts = capString(rawCompany.bankAccounts, 600);
  const sanitizedWarrantyText = capString(rawCompany.warrantyText, 500);

  return {
    series,
    correlative,
    company: {
      name: capString(rawCompany.name, 140) || 'TECRUTA',
      ...(sanitizedTagline !== undefined ? { tagline: sanitizedTagline } : {}),
      ruc: capString(rawCompany.ruc, 30),
      addressLine1: capString(rawCompany.addressLine1, 200),
      addressLine2: capString(rawCompany.addressLine2, 200),
      email: capString(rawCompany.email, 140),
      phone: capString(rawCompany.phone, 80),
      ...(sanitizedLogo ? { logo: sanitizedLogo } : {}),
      ...(sanitizedYapePlin ? { yapePlin: sanitizedYapePlin } : {}),
      ...(sanitizedBankAccounts ? { bankAccounts: sanitizedBankAccounts } : {}),
      ...(sanitizedWarrantyText ? { warrantyText: sanitizedWarrantyText } : {}),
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
    showIgvBreakdown: Boolean(obj.showIgvBreakdown),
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
        formatSaleNoteStatusLabel(entry.data.client.status),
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

/**
 * Resolves automatic status transitions when split/manual payments leave a pending balance:
 * - CANCELADO -> PARCIAL when balanceDue > 0 (and grandTotal > 0, not auto-synced)
 * - PARCIAL -> CANCELADO when payment covers the full total again
 * - Never overrides ANULADO or manually chosen PENDIENTE.
 */
export function resolvePaymentStatusTransition(
  currentStatus: SaleNoteStatus,
  grandTotal: number,
  totalPaid: number,
  autoSyncSinglePayment: boolean
): SaleNoteStatus {
  if (currentStatus === 'ANULADO' || round2(grandTotal) <= 0) {
    return currentStatus;
  }
  const rec = computePaymentReconciliation(grandTotal, totalPaid);
  if (!autoSyncSinglePayment && rec.state === 'due') {
    return currentStatus === 'CANCELADO' ? 'PARCIAL' : currentStatus;
  }
  if ((autoSyncSinglePayment || rec.state !== 'due') && currentStatus === 'PARCIAL') {
    return 'CANCELADO';
  }
  return currentStatus;
}

export function serializeSavedNotesToJson(notes: SavedSaleNote[]): string {
  return JSON.stringify(
    {
      format: 'tecruta-sales-notes-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      count: notes.length,
      notes,
    },
    null,
    2
  );
}

function escapeCsvCell(value: unknown, neutralizeFormula = true): string {
  let str = value == null ? '' : String(value);
  if (neutralizeFormula && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const CSV_BACKUP_HEADERS = [
  'id',
  'numero',
  'serie',
  'correlativo',
  'fecha_emision',
  'vencimiento',
  'estado',
  'cliente',
  'documento',
  'telefono',
  'vendedor',
  'condicion_pago',
  'metodos_pago',
  'unidades',
  'descuento',
  'total',
  'desglose_igv',
  'observaciones',
  'resumen_productos',
  'respaldo_json',
] as const;

export function serializeSavedNotesToCsv(notes: SavedSaleNote[]): string {
  const lines: string[] = [CSV_BACKUP_HEADERS.join(',')];

  for (const entry of notes) {
    const totals = computeNoteTotals(
      entry.data.items,
      entry.data.payments,
      entry.data.autoSyncSinglePayment
    );
    const payments = resolveEffectivePayments(
      entry.data.payments,
      totals.grandTotal,
      entry.data.autoSyncSinglePayment
    );
    const itemsSummary = entry.data.items
      .map((it) => `${it.sku ? `${it.sku} ` : ''}${it.description} (x${it.quantity})`)
      .join(' | ');

    const row = [
      escapeCsvCell(entry.id, true),
      escapeCsvCell(formatCorrelative(entry.data.series, entry.data.correlative), true),
      escapeCsvCell(entry.data.series, true),
      escapeCsvCell(String(entry.data.correlative), false),
      escapeCsvCell(entry.data.issueDateTime, true),
      escapeCsvCell(entry.data.dueDate, true),
      escapeCsvCell(entry.data.client.status, true),
      escapeCsvCell(entry.data.client.name, true),
      escapeCsvCell(entry.data.client.docNumber, true),
      escapeCsvCell(entry.data.client.phone, true),
      escapeCsvCell(entry.data.seller, true),
      escapeCsvCell(entry.data.paymentCondition, true),
      escapeCsvCell(payments.map((p) => `${p.method}:${formatAmount(p.amount)}`).join(' + '), true),
      escapeCsvCell(String(totals.totalUnits), false),
      escapeCsvCell(formatAmount(totals.totalDiscount), false),
      escapeCsvCell(formatAmount(totals.grandTotal), false),
      escapeCsvCell(entry.data.showIgvBreakdown ? 'SI' : 'NO', false),
      escapeCsvCell(entry.data.notes, true),
      escapeCsvCell(itemsSummary, true),
      escapeCsvCell(JSON.stringify(entry), false),
    ];
    lines.push(row.join(','));
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

export function parseCsvRows(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(cell);
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

function unescapeFormulaPrefix(value: string): string {
  if (value.startsWith("'") && value.length > 1 && /^[=+\-@\t\r]/.test(value[1])) {
    return value.slice(1);
  }
  return value;
}

function coerceImportedCandidate(raw: unknown, fallbackIndex: number): SavedSaleNote | null {
  const direct = sanitizeSavedSaleNote(raw);
  if (direct) return direct;

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const dataCandidate = obj.data && typeof obj.data === 'object' ? obj.data : obj;
  const sanitizedData = sanitizeSaleNoteData(dataCandidate);
  if (!sanitizedData) return null;

  const nowIso = new Date().toISOString();
  const safeId = isValidNoteId(obj.id)
    ? obj.id
    : `sn_imp_${Date.now()}_${fallbackIndex + 1}`;
  return {
    id: safeId,
    createdAt: capString(obj.createdAt, 40) || nowIso,
    updatedAt: capString(obj.updatedAt, 40) || nowIso,
    data: sanitizedData,
  };
}

export type ParsedNotesImport = {
  notes: SavedSaleNote[];
  skipped: number;
  format: 'json' | 'csv';
};

export function parseImportedSalesNotes(rawText: string, filename = ''): ParsedNotesImport {
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    throw new Error('El archivo está vacío.');
  }

  const lowerName = filename.toLowerCase();
  const looksLikeJson =
    lowerName.endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[');

  if (looksLikeJson) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('El archivo JSON no tiene un formato válido.');
    }

    let rawList: unknown[] = [];
    if (Array.isArray(parsed)) {
      rawList = parsed;
    } else if (parsed && typeof parsed === 'object') {
      const container = parsed as Record<string, unknown>;
      if (Array.isArray(container.notes)) {
        rawList = container.notes;
      } else if (container.data || container.series || container.items) {
        rawList = [container];
      }
    }

    if (rawList.length === 0) {
      throw new Error('No se encontraron notas de venta válidas dentro del archivo JSON.');
    }

    const notes: SavedSaleNote[] = [];
    let skipped = 0;
    rawList.slice(0, 500).forEach((entry, idx) => {
      const valid = coerceImportedCandidate(entry, idx);
      if (valid) notes.push(valid);
      else skipped += 1;
    });

    if (notes.length === 0) {
      throw new Error('Ningún registro del JSON corresponde a una Nota de Venta válida.');
    }
    return { notes: sortSavedNotesNewestFirst(notes), skipped, format: 'json' };
  }

  // CSV parsing
  const rows = parseCsvRows(trimmed);
  if (rows.length < 2) {
    throw new Error('El archivo CSV debe incluir encabezados y al menos una nota de venta.');
  }

  const headers = rows[0].map((h) => norm(h));
  const headerIndex = (names: string[]): number =>
    headers.findIndex((h) => names.includes(h));

  const jsonCol = headerIndex(['respaldo_json', 'backup_json', 'json']);
  const idCol = headerIndex(['id']);
  const serieCol = headerIndex(['serie', 'series']);
  const corrCol = headerIndex(['correlativo', 'correlative']);
  const numCol = headerIndex(['numero', 'number']);
  const issueCol = headerIndex(['fecha_emision', 'issuedatetime']);
  const dueCol = headerIndex(['vencimiento', 'duedate']);
  const statusCol = headerIndex(['estado', 'status']);
  const clientCol = headerIndex(['cliente', 'client']);
  const docCol = headerIndex(['documento', 'dni', 'ruc', 'docnumber']);
  const phoneCol = headerIndex(['telefono', 'phone']);
  const sellerCol = headerIndex(['vendedor', 'seller']);
  const condCol = headerIndex(['condicion_pago', 'condicion', 'paymentcondition']);
  const methodCol = headerIndex(['metodos_pago', 'metodo_pago', 'paymentmethod']);
  const totalCol = headerIndex(['total', 'grandtotal']);
  const igvCol = headerIndex(['desglose_igv', 'showigvbreakdown']);
  const notesCol = headerIndex(['observaciones', 'notes']);
  const summaryCol = headerIndex(['resumen_productos', 'productos', 'items']);

  const notes: SavedSaleNote[] = [];
  let skipped = 0;

  for (let i = 1; i < Math.min(rows.length, 501); i++) {
    const r = rows[i];
    const getCol = (idx: number) => (idx >= 0 && idx < r.length ? unescapeFormulaPrefix(r[idx].trim()) : '');

    if (jsonCol >= 0) {
      const rawJson = getCol(jsonCol);
      if (rawJson) {
        try {
          const parsedRow = JSON.parse(rawJson);
          const coerced = coerceImportedCandidate(parsedRow, i);
          if (coerced) {
            notes.push(coerced);
            continue;
          }
        } catch {
          // Fall through to flat column reconstruction
        }
      }
    }

    const docStr = getCol(numCol);
    const docMatch = docStr.match(/^([A-Za-z0-9]+)-(\d+)$/);
    const series = getCol(serieCol) || (docMatch ? docMatch[1] : 'NV01');
    const correlative = Number(getCol(corrCol) || (docMatch ? docMatch[2] : i));
    const totalVal = Math.max(0, Number(getCol(totalCol).replace(/[^\d.]/g, '')) || 0);
    const summaryText = getCol(summaryCol) || 'PRODUCTOS IMPORTADOS (CSV)';
    const firstMethodRaw = getCol(methodCol).split('+')[0]?.split(':')[0]?.trim() || 'Transferencia';
    const showIgvRaw = norm(getCol(igvCol));

    const candidate = coerceImportedCandidate(
      {
        id: getCol(idCol) || undefined,
        data: {
          series,
          correlative,
          company: createDefaultCompany(),
          client: {
            ...createDefaultClient(),
            name: getCol(clientCol),
            docNumber: getCol(docCol),
            phone: getCol(phoneCol),
            status: getCol(statusCol).toUpperCase() || 'CANCELADO',
          },
          issueDateTime: getCol(issueCol) || undefined,
          dueDate: getCol(dueCol) || undefined,
          seller: getCol(sellerCol),
          items:
            totalVal > 0 || summaryText
              ? [
                  {
                    id: `item-csv-${i}`,
                    sku: 'CSV',
                    quantity: 1,
                    unit: 'NIU',
                    description: summaryText.slice(0, 240),
                    model: '',
                    brand: 'TECRUTA',
                    catalogPrice: totalVal,
                    unitPrice: totalVal,
                    discountMode: 'amount',
                    discountValue: 0,
                  },
                ]
              : [],
          paymentCondition: getCol(condCol) || 'Contado',
          payments: [{ id: `pay-csv-${i}`, method: firstMethodRaw, amount: totalVal }],
          autoSyncSinglePayment: true,
          showIgvBreakdown: showIgvRaw === 'si' || showIgvRaw === 'true' || showIgvRaw === '1',
          notes: getCol(notesCol),
        },
      },
      i
    );

    if (candidate) notes.push(candidate);
    else skipped += 1;
  }

  if (notes.length === 0) {
    throw new Error('No se encontraron filas válidas de Nota de Venta en el archivo CSV.');
  }

  return { notes: sortSavedNotesNewestFirst(notes), skipped, format: 'csv' };
}

export function formatDuplicateNoteNumberMessage(
  series: string,
  correlative: number
): string {
  const docNumber = formatCorrelative(series, correlative);
  return `Ya existe la nota ${docNumber}. Usa el siguiente número.`;
}

export function findDuplicateNoteNumber(
  notes: SavedSaleNote[],
  series: string,
  correlative: number,
  excludeId?: string | null
): SavedSaleNote | null {
  const targetDoc = formatCorrelative(series, correlative);
  for (const existing of notes) {
    if (excludeId && existing.id === excludeId) continue;
    if (formatCorrelative(existing.data.series, existing.data.correlative) === targetDoc) {
      return existing;
    }
  }
  return null;
}

export function validateUniqueNoteNumber(
  notes: SavedSaleNote[],
  candidate: { id?: string | null; series: string; correlative: number }
):
  | { ok: true; docNumber: string }
  | { ok: false; docNumber: string; error: string; conflict: SavedSaleNote } {
  const docNumber = formatCorrelative(candidate.series, candidate.correlative);
  const conflict = findDuplicateNoteNumber(
    notes,
    candidate.series,
    candidate.correlative,
    candidate.id
  );
  if (conflict) {
    return {
      ok: false,
      docNumber,
      error: formatDuplicateNoteNumberMessage(candidate.series, candidate.correlative),
      conflict,
    };
  }
  return { ok: true, docNumber };
}

export function mergeImportedSavedNotes(
  existing: SavedSaleNote[],
  incoming: SavedSaleNote[]
): { merged: SavedSaleNote[]; added: number; updated: number; duplicateSkipped: number } {
  const byId = new Map<string, SavedSaleNote>();
  for (const n of existing) {
    byId.set(n.id, n);
  }
  let added = 0;
  let updated = 0;
  let duplicateSkipped = 0;

  for (const note of incoming) {
    const check = validateUniqueNoteNumber(Array.from(byId.values()), {
      id: note.id,
      series: note.data.series,
      correlative: note.data.correlative,
    });
    if (!check.ok) {
      duplicateSkipped += 1;
      continue;
    }

    if (byId.has(note.id)) {
      updated += 1;
    } else {
      added += 1;
    }
    byId.set(note.id, note);
  }
  return {
    merged: sortSavedNotesNewestFirst(Array.from(byId.values())),
    added,
    updated,
    duplicateSkipped,
  };
}

/**
 * Displays "PAGADO" in place of the legacy internal value "CANCELADO"
 * while keeping saved notes and imports 100% backward compatible.
 */
export function formatSaleNoteStatusLabel(status: SaleNoteStatus): string {
  if (status === 'CANCELADO') return 'PAGADO';
  return status;
}

/**
 * Automatically derives the sales note status from actual payment amounts.
 * Preserves ANULADO until explicitly reactivated by the user.
 */
export function computeAutoSaleNoteStatus(
  currentStatus: SaleNoteStatus,
  grandTotal: number,
  totalPaid: number,
  autoSyncSinglePayment: boolean
): SaleNoteStatus {
  if (currentStatus === 'ANULADO') return 'ANULADO';
  const total = round2(Math.max(0, grandTotal));
  const paid = round2(Math.max(0, totalPaid));

  if (autoSyncSinglePayment) return 'CANCELADO';
  if (total <= 0) {
    return paid <= 0 && currentStatus === 'PENDIENTE' ? 'PENDIENTE' : 'CANCELADO';
  }
  if (paid <= 0) return 'PENDIENTE';
  if (paid + 0.005 < total) return 'PARCIAL';
  return 'CANCELADO';
}

/**
 * Converts stored ISO dates ("2026-12-15" or "2026-12-15 / 14:30:00")
 * into user-friendly "dd/mm/aaaa" without mutating persisted values.
 */
export function formatNoteDateDisplay(rawDateOrDateTime: string): string {
  const value = (rawDateOrDateTime || '').trim();
  if (!value) return '';
  const isoMatch = value.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  const dmyMatch = value.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (dmyMatch) {
    return `${dmyMatch[1]}/${dmyMatch[2]}/${dmyMatch[3]}`;
  }
  return value;
}

export type VisibleTableColumns = {
  showSku: boolean;
  showDiscount: boolean;
  showBrand: boolean;
};

function stripCompanySuffixes(normalizedName: string): string {
  return normalizedName
    .replace(/\./g, ' ')
    .replace(/\b(s\s*a\s*c|s\s*r\s*l|e\s*i\s*r\s*l|s\s*a|peru)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Returns the item brand only when it is non-empty and distinct from the company's own name
 * (e.g., hides "TECRUTA" when the company is TECRUTA / TECRUTA S.A.C.).
 */
export function formatItemBrandForDisplay(brand: string, companyName = 'TECRUTA'): string {
  const trimmed = (brand || '').trim();
  if (!trimmed) return '';

  const brandNorm = norm(trimmed);
  if (!brandNorm) return '';

  const companyNorm = norm(companyName || 'TECRUTA');
  if (companyNorm) {
    if (brandNorm === companyNorm) return '';
    const companyBase = stripCompanySuffixes(companyNorm);
    const brandBase = stripCompanySuffixes(brandNorm);
    if (companyBase && (brandNorm === companyBase || brandBase === companyBase)) {
      return '';
    }
  }

  return trimmed;
}

/**
 * Formats SUNAT/internal unit codes for human-readable display on A4 & PDF
 * without mutating the underlying saved unit codes.
 */
export function formatUnitForDisplay(unit: string): string {
  const code = (unit || '').trim().toUpperCase();
  if (!code || code === 'NIU') return 'UND';
  if (code === 'ZZ') return 'SERV';
  return code;
}

/**
 * Shows the due date row ONLY when payment condition is "Crédito"
 * and the due date differs from the issue date.
 */
export function shouldShowDueDate(
  note: Pick<SaleNoteDocumentData, 'paymentCondition' | 'issueDateTime' | 'dueDate'>
): boolean {
  if (note.paymentCondition !== 'Crédito') return false;
  const dueDisplay = formatNoteDateDisplay(note.dueDate);
  if (!dueDisplay) return false;
  const issueDisplay = formatNoteDateDisplay(note.issueDateTime);
  if (issueDisplay && dueDisplay === issueDisplay) return false;
  return true;
}

/**
 * Finds the first item missing a product name (1-based index for user messaging).
 */
export function findFirstUnnamedItem(
  items: SaleNoteItem[]
): { id: string; index: number } | null {
  for (let i = 0; i < items.length; i++) {
    if (!(items[i].description || '').trim()) {
      return { id: items[i].id, index: i + 1 };
    }
  }
  return null;
}

/**
 * Determines which optional columns have data so empty columns (code, discount, brand)
 * are hidden and their width is reclaimed for a wider, easier-to-read description column.
 * The MARCA column is shown only when at least one item has a brand distinct from companyName.
 */
export function getVisibleTableColumns(
  items: SaleNoteItem[],
  companyName = 'TECRUTA'
): VisibleTableColumns {
  if (items.length === 0) {
    return { showSku: false, showDiscount: false, showBrand: false };
  }
  const showSku = items.some((it) => Boolean((it.sku || '').trim()));
  const showDiscount = items.some((it) => computeItemTotals(it).discountAmount > 0);
  const showBrand = items.some((it) =>
    Boolean(formatItemBrandForDisplay(it.brand, companyName))
  );
  return { showSku, showDiscount, showBrand };
}

/**
 * Shows the "Cómo pagar" block ONLY when there is a pending balance to collect
 * (status is PENDIENTE/PARCIAL or manual payments leave balanceDue > 0) and note is not ANULADO.
 */
export function shouldShowHowToPayBlock(
  note: SaleNoteDocumentData,
  totals: ComputedNoteTotals,
  reconciliation: PaymentReconciliation
): boolean {
  if (note.client.status === 'ANULADO') return false;
  if (note.client.status === 'PENDIENTE' || note.client.status === 'PARCIAL') {
    return true;
  }
  return !note.autoSyncSinglePayment && reconciliation.state === 'due' && reconciliation.balanceDue > 0;
}

/**
 * Extracts the primary WhatsApp phone number digits (with Peru 51 prefix if 9-digit local number)
 * for generating a scannable WhatsApp QR code. Returns empty string when no valid phone exists.
 */
export function extractPrimaryWhatsappDigits(phoneLine: string): string {
  const firstSegment = (phoneLine || '').split(/[/,;|\n]+/)[0] || '';
  const digits = firstSegment.replace(/\D+/g, '');
  if (digits.length < 8) return '';
  if (digits.length === 9 && digits.startsWith('9')) {
    return `51${digits}`;
  }
  return digits;
}

export function buildSalesNoteWhatsappUrl(
  phoneLine: string,
  docNumber: string,
  companyName = 'TECRUTA'
): string {
  const digits = extractPrimaryWhatsappDigits(phoneLine);
  if (!digits) return '';
  const brand = (companyName || 'TECRUTA').trim() || 'TECRUTA';
  const msg = `Hola ${brand}, consulto por la Nota de Venta ${docNumber}.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}

/**
 * Splits items into logical A4 pages for the live preview so multi-page notes (e.g. 30 items)
 * repeat the table header on each page and match the downloaded PDF layout cleanly.
 */
export function paginateSalesNoteItems(
  items: SaleNoteItem[],
  charsPerLine = 44
): SaleNoteItem[][] {
  if (items.length === 0) return [[]];

  const estimateWeight = (item: SaleNoteItem): number => {
    const descLen = (item.description || '').trim().length;
    const descLines = Math.max(1, Math.ceil(descLen / Math.max(24, charsPerLine)));
    return 1 + (descLines - 1) * 0.52;
  };

  // Page 1 has header + client block (~13 standard rows comfortable before footer/totals);
  // Continuation pages have only compact header + table header (~22 standard rows).
  const firstPageUnits = 13.5;
  const continuationPageUnits = 21.5;

  const pages: SaleNoteItem[][] = [];
  let current: SaleNoteItem[] = [];
  let used = 0;

  for (const item of items) {
    const w = estimateWeight(item);
    const limit = pages.length === 0 ? firstPageUnits : continuationPageUnits;
    if (current.length > 0 && used + w > limit) {
      pages.push(current);
      current = [item];
      used = w;
    } else {
      current.push(item);
      used += w;
    }
  }

  if (current.length > 0) {
    pages.push(current);
  }

  return pages;
}



