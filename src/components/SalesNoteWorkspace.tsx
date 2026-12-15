import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  Printer,
  Download,
  RotateCcw,
  SlidersHorizontal,
  FilePlus2,
  RefreshCw,
  Eye,
  Pencil,
  CheckCircle2,
  Save,
  X,
  Archive,
  Truck,
  ChevronDown,
  ChevronUp,
  UserCheck,
  Package,
  AlertTriangle,
} from 'lucide-react';
import {
  type Catalog,
  type Product,
  type SalesNoteProfile,
  displayBrand,
  imageSource,
  money,
} from '../lib/catalog';
import {
  type SaleNoteDocumentData,
  type SaleNoteItem,
  type SaleNotePayment,
  type SavedSaleNote,
  type PaymentCondition,
  type SaleNoteStatus,
  type PaymentMethod,
  type RecentClientSuggestion,
  DEFAULT_UNITS,
  PAYMENT_CONDITIONS,
  PAYMENT_METHODS,
  SALE_NOTE_STATUSES,
  clampItemDiscount,
  computeIgvBreakdown,
  computeItemTotals,
  computeNoteTotals,
  computePaymentReconciliation,
  createBlankManualItem,
  createDefaultClient,
  createDeliveryItem,
  createSaleNoteItemFromProduct,
  deleteSavedNoteFromList,
  extractRecentClientsFromSavedNotes,
  formatAmount,
  formatCorrelative,
  getLimaDateAndTime,
  getNextCorrelativeForSeries,
  loadCachedSavedNotes,
  mergeImportedSavedNotes,
  parseImportedSalesNotes,
  resolveEffectivePayments,
  resolvePaymentStatusTransition,
  resolveSalesNoteDefaults,
  round2,
  saveCachedSavedNotes,
  saveCompanyProfile,
  saveCorrelative,
  searchCatalogProducts,
  serializeSavedNotesToCsv,
  serializeSavedNotesToJson,
  upsertSavedNote,
} from '../lib/salesNote';
import { downloadSalesNotePdf } from '../lib/salesNotePdf';
import { SalesNoteDocument } from './SalesNoteDocument';
import { SavedSalesNotesPanel } from './SavedSalesNotesPanel';

type Props = {
  data: Catalog;
  onNotify: (message: string, type?: 'success' | 'error') => void;
  onSaveProfile: (profile: SalesNoteProfile, toastMessage?: string) => void;
};

let rowSequence = 1;
function nextRowId(prefix: string): string {
  rowSequence += 1;
  return `${prefix}-${Date.now()}-${rowSequence}`;
}

function ProductThumb({ src }: { src?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return <Package className="w-4 h-4 text-slate-400" />;
  }
  return (
    <img
      src={src}
      alt=""
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className="w-full h-full object-contain p-0.5"
    />
  );
}

type SmartNumberInputProps = {
  id?: string;
  value: number;
  min?: number;
  max?: number;
  integer?: boolean;
  ariaLabel?: string;
  className?: string;
  onValueChange: (next: number) => void;
};

/**
 * Controlled numeric input that eliminates the classic "sticky zero" bug:
 * selects text on focus, lets users clear/type decimals freely, and clamps safely on blur.
 */
function SmartNumberInput({
  id,
  value,
  min = 0,
  max = 10_000_000,
  integer = false,
  ariaLabel,
  className,
  onValueChange,
}: SmartNumberInputProps) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState('');

  const displayValue = focused ? draft : String(value);

  return (
    <input
      id={id}
      type="text"
      inputMode={integer ? 'numeric' : 'decimal'}
      aria-label={ariaLabel}
      value={displayValue}
      onFocus={(e) => {
        setFocused(true);
        setDraft(String(value));
        const inputEl = e.currentTarget;
        requestAnimationFrame(() => inputEl.select());
      }}
      onChange={(e) => {
        const raw = e.target.value.replace(',', '.');
        if (raw === '' || (integer ? /^\d*$/.test(raw) : /^\d*\.?\d*$/.test(raw))) {
          if (raw !== '' && raw !== '.') {
            const parsed = Number(raw);
            if (Number.isFinite(parsed)) {
              const clamped = Math.min(max, Math.max(0, integer ? Math.floor(parsed) : round2(parsed)));
              setDraft(parsed > max ? String(clamped) : raw);
              onValueChange(clamped);
              return;
            }
          }
          setDraft(raw);
        }
      }}
      onBlur={() => {
        setFocused(false);
        const parsed = Number(draft);
        const safe = Number.isFinite(parsed)
          ? Math.min(max, Math.max(min, integer ? Math.floor(parsed) : round2(parsed)))
          : min;
        onValueChange(safe);
      }}
      className={className}
    />
  );
}

const STATUS_BUTTON_ACTIVE: Record<SaleNoteStatus, string> = {
  CANCELADO: 'bg-emerald-50 text-emerald-800 border-emerald-500/50 ring-1 ring-emerald-500/20',
  PENDIENTE: 'bg-amber-50 text-amber-800 border-amber-500/50 ring-1 ring-amber-500/20',
  PARCIAL: 'bg-blue-50 text-[#0752CE] border-[#0752CE]/50 ring-1 ring-[#0752CE]/20',
  ANULADO: 'bg-slate-100 text-slate-800 border-slate-400/70 ring-1 ring-slate-400/20',
};

export function SalesNoteWorkspace({ data, onNotify, onSaveProfile }: Props) {
  const [note, setNote] = useState<SaleNoteDocumentData>(() => {
    const resolved = resolveSalesNoteDefaults(data.settings);
    const { issueDateTime, dueDate } = getLimaDateAndTime();
    return {
      series: resolved.series,
      correlative: resolved.correlative,
      company: resolved.company,
      client: createDefaultClient(),
      issueDateTime,
      dueDate,
      seller: resolved.defaultSeller,
      items: [],
      paymentCondition: 'Contado',
      payments: [{ id: 'pay-1', method: 'Yape', amount: 0 }],
      autoSyncSinglePayment: true,
      showIgvBreakdown: false,
      notes: '',
    };
  });

  const [activeSubTab, setActiveSubTab] = useState<'editor' | 'saved'>('editor');
  const [savedNotes, setSavedNotes] = useState<SavedSaleNote[]>(() => loadCachedSavedNotes());
  const [loadingSavedNotes, setLoadingSavedNotes] = useState(true);
  const [savingNote, setSavingNote] = useState(false);
  const [importingBackup, setImportingBackup] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [lastSavedSnapshot, setLastSavedSnapshot] = useState<string>('');
  const [busySavedNoteId, setBusySavedNoteId] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [clientDropdownOpen, setClientDropdownOpen] = useState(false);
  const [showExtraDocFields, setShowExtraDocFields] = useState(false);
  const [expandedItemIds, setExpandedItemIds] = useState<Record<string, boolean>>({});
  const [mobileView, setMobileView] = useState<'editor' | 'preview'>('editor');
  const [exportingPdf, setExportingPdf] = useState(false);
  const [lastAdded, setLastAdded] = useState<{
    itemId: string;
    sku: string;
    name: string;
    quantity: number;
    unitPrice: number;
    exceedsStock?: boolean;
    availableStock?: number;
  } | null>(null);
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const clientContainerRef = useRef<HTMLDivElement>(null);
  const lastSyncedSharedCompanyRef = useRef<string>(
    JSON.stringify({
      profile: data.settings.salesNoteProfile || null,
      whatsapps: data.settings.whatsapps || [],
      website: data.settings.pdfDesign?.coverWebsite || '',
    })
  );
  const prevDefaultSellerRef = useRef<string>(
    data.settings.salesNoteProfile?.defaultSeller || ''
  );
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasInitializedCorrelativeRef = useRef(false);
  const savingLockRef = useRef(false);
  const editingNoteIdRef = useRef<string | null>(null);
  const pendingPrintRef = useRef(false);

  useEffect(() => {
    editingNoteIdRef.current = editingNoteId;
  }, [editingNoteId]);

  // Safe print trigger after switching from Saved tab to Editor tab
  useEffect(() => {
    if (!pendingPrintRef.current || activeSubTab !== 'editor') return;
    pendingPrintRef.current = false;
    const raf1 = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.print();
      });
    });
    return () => cancelAnimationFrame(raf1);
  }, [activeSubTab, note]);

  // Global keyboard shortcut: "/" or Ctrl+K focuses product search immediately
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (activeSubTab !== 'editor') return;
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setDropdownOpen(true);
      } else if (!isInputFocused && e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setDropdownOpen(true);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeSubTab]);

  // Load persisted sales notes from Express server on mount
  useEffect(() => {
    let active = true;
    async function loadFromServer() {
      try {
        const res = await fetch('/api/sales-notes', { cache: 'no-store' });
        if (!res.ok) return;
        const payload = (await res.json()) as { notes?: SavedSaleNote[] };
        if (!active || !Array.isArray(payload.notes)) return;
        setSavedNotes(payload.notes);
        saveCachedSavedNotes(payload.notes);
        if (!hasInitializedCorrelativeRef.current) {
          hasInitializedCorrelativeRef.current = true;
          setNote((prev) => {
            if (prev.items.length > 0 || editingNoteIdRef.current) return prev;
            const nextCorr = getNextCorrelativeForSeries(
              payload.notes || [],
              prev.series,
              prev.correlative
            );
            return nextCorr !== prev.correlative ? { ...prev, correlative: nextCorr } : prev;
          });
        }
      } catch {
        // Keep local cache fallback if offline
      } finally {
        if (active) setLoadingSavedNotes(false);
      }
    }
    void loadFromServer();
    return () => {
      active = false;
    };
  }, []);

  // Sync shared company profile & WhatsApp when updated from header modal or server
  useEffect(() => {
    const incomingJson = JSON.stringify({
      profile: data.settings.salesNoteProfile || null,
      whatsapps: data.settings.whatsapps || [],
      website: data.settings.pdfDesign?.coverWebsite || '',
    });
    if (incomingJson === lastSyncedSharedCompanyRef.current || editingNoteId) return;
    lastSyncedSharedCompanyRef.current = incomingJson;
    const resolved = resolveSalesNoteDefaults(data.settings);
    const prevDefaultSeller = prevDefaultSellerRef.current;
    prevDefaultSellerRef.current = resolved.defaultSeller;
    setNote((prev) => ({
      ...prev,
      company: resolved.company,
      series: resolved.series,
      correlative: getNextCorrelativeForSeries(savedNotes, resolved.series, resolved.correlative),
      seller:
        !prev.seller || prev.seller === prevDefaultSeller
          ? resolved.defaultSeller
          : prev.seller,
    }));
  }, [data.settings, editingNoteId, savedNotes]);

  // Keep localStorage fallback synced
  useEffect(() => {
    saveCompanyProfile(note.company);
  }, [note.company]);

  useEffect(() => {
    if (!editingNoteId) {
      saveCorrelative(note.series, note.correlative);
    }
  }, [note.series, note.correlative, editingNoteId]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  // Close search & client dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const targetNode = event.target as Node;
      if (searchContainerRef.current && !searchContainerRef.current.contains(targetNode)) {
        setDropdownOpen(false);
      }
      if (clientContainerRef.current && !clientContainerRef.current.contains(targetNode)) {
        setClientDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchResults = useMemo(
    () => searchCatalogProducts(data.products, query, 14),
    [data.products, query]
  );

  const clientSuggestions = useMemo(
    () => extractRecentClientsFromSavedNotes(savedNotes, note.client.name, 5),
    [savedNotes, note.client.name]
  );

  const productById = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of data.products) {
      map.set(p.id, p);
    }
    return map;
  }, [data.products]);

  const addedQtyByProductId = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of note.items) {
      if (item.productId) {
        map.set(item.productId, (map.get(item.productId) || 0) + item.quantity);
      }
    }
    return map;
  }, [note.items]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [query, searchResults.length]);

  const totals = useMemo(
    () => computeNoteTotals(note.items, note.payments, note.autoSyncSinglePayment),
    [note.items, note.payments, note.autoSyncSinglePayment]
  );

  const effectivePayments = useMemo(
    () => resolveEffectivePayments(note.payments, totals.grandTotal, note.autoSyncSinglePayment),
    [note.payments, totals.grandTotal, note.autoSyncSinglePayment]
  );

  const reconciliation = useMemo(
    () => computePaymentReconciliation(totals.grandTotal, totals.totalPaid),
    [totals.grandTotal, totals.totalPaid]
  );

  const igvPreview = useMemo(
    () => (note.showIgvBreakdown ? computeIgvBreakdown(totals.grandTotal) : null),
    [note.showIgvBreakdown, totals.grandTotal]
  );

  const applyPaymentStatusTransition = useCallback(
    (nextNote: SaleNoteDocumentData): SaleNoteDocumentData => {
      const nextTotals = computeNoteTotals(
        nextNote.items,
        nextNote.payments,
        nextNote.autoSyncSinglePayment
      );
      const nextStatus = resolvePaymentStatusTransition(
        nextNote.client.status,
        nextTotals.grandTotal,
        nextTotals.totalPaid,
        nextNote.autoSyncSinglePayment
      );
      if (nextStatus === nextNote.client.status) return nextNote;
      return {
        ...nextNote,
        client: {
          ...nextNote.client,
          status: nextStatus,
        },
      };
    },
    []
  );

  const currentSnapshot = useMemo(() => JSON.stringify(note), [note]);
  const hasUnsavedChanges = useMemo(() => {
    if (!editingNoteId) return note.items.length > 0;
    return currentSnapshot !== lastSavedSnapshot;
  }, [editingNoteId, note.items.length, currentSnapshot, lastSavedSnapshot]);

  const docNumber = formatCorrelative(note.series, note.correlative);

  const buildProfilePayload = useCallback(
    (overrideCorrelative?: number): SalesNoteProfile => ({
      companyName: note.company.name.trim() || 'TECRUTA',
      ruc: note.company.ruc.trim(),
      addressLine1: note.company.addressLine1.trim(),
      addressLine2: note.company.addressLine2.trim(),
      email: note.company.email.trim(),
      phone: note.company.phone.trim(),
      defaultSeller: note.seller.trim(),
      series: note.series.trim().toUpperCase() || 'NV01',
      correlative: Math.max(1, Math.floor(overrideCorrelative ?? note.correlative)),
    }),
    [note.company, note.seller, note.series, note.correlative]
  );

  function handleAddCatalogProduct(product: Product) {
    const existing = note.items.find((item) => item.productId === product.id);
    const targetItemId = existing ? existing.id : nextRowId('item');
    const nextQty = (addedQtyByProductId.get(product.id) || 0) + 1;
    const availableStock = Math.max(0, Number(product.stock) || 0);
    const exceedsStock = nextQty > availableStock;
    const itemUnitPrice = existing
      ? existing.unitPrice
      : round2(Math.max(0, Number(product.price) || 0));

    setNote((prev) => {
      const existingIndex = prev.items.findIndex((item) => item.productId === product.id);
      const nextItems =
        existingIndex >= 0
          ? prev.items.map((item, idx) =>
              idx === existingIndex
                ? clampItemDiscount({ ...item, quantity: item.quantity + 1 })
                : item
            )
          : [...prev.items, createSaleNoteItemFromProduct(product, targetItemId)];
      return applyPaymentStatusTransition({ ...prev, items: nextItems });
    });

    setLastAdded({
      itemId: targetItemId,
      sku: (product.sku || '').toUpperCase() || 'SKU',
      name: product.name,
      quantity: nextQty,
      unitPrice: itemUnitPrice,
      exceedsStock,
      availableStock,
    });
    setHighlightedItemId(targetItemId);

    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => setHighlightedItemId(null), 1800);

    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setLastAdded(null), exceedsStock ? 6000 : 4000);

    setQuery('');
    setDropdownOpen(false);
    searchInputRef.current?.blur();
  }

  function handleAddManualItem() {
    const blank = createBlankManualItem(nextRowId('manual'));
    setNote((prev) => applyPaymentStatusTransition({ ...prev, items: [...prev.items, blank] }));
    setExpandedItemIds((prev) => ({ ...prev, [blank.id]: true }));
    setHighlightedItemId(blank.id);
  }

  function handleAddDeliveryItem() {
    const existing = note.items.find((item) => item.sku === 'ENVIO');
    if (existing) {
      setHighlightedItemId(existing.id);
      onNotify('Ya existe una fila de Delivery en esta nota. Puedes ajustar su precio.', 'success');
      return;
    }
    const delivery = createDeliveryItem(nextRowId('delivery'), 10);
    setNote((prev) => applyPaymentStatusTransition({ ...prev, items: [...prev.items, delivery] }));
    setHighlightedItemId(delivery.id);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => setHighlightedItemId(null), 1800);
  }

  function handleUpdateItem(id: string, patch: Partial<SaleNoteItem>) {
    setNote((prev) =>
      applyPaymentStatusTransition({
        ...prev,
        items: prev.items.map((item) =>
          item.id === id ? clampItemDiscount({ ...item, ...patch }) : item
        ),
      })
    );
  }

  function handleRemoveItem(id: string) {
    setNote((prev) =>
      applyPaymentStatusTransition({
        ...prev,
        items: prev.items.filter((item) => item.id !== id),
      })
    );
  }

  function handleApplyClientSuggestion(suggestion: RecentClientSuggestion) {
    setNote((prev) => ({
      ...prev,
      client: {
        ...prev.client,
        name: suggestion.name,
        docLabel: suggestion.docLabel || prev.client.docLabel,
        docNumber: suggestion.docNumber || prev.client.docNumber,
        address: suggestion.address || prev.client.address,
        phone: suggestion.phone || prev.client.phone,
      },
    }));
    setClientDropdownOpen(false);
  }

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!dropdownOpen && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setDropdownOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        searchResults.length > 0 ? (prev + 1) % searchResults.length : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        searchResults.length > 0 ? (prev - 1 + searchResults.length) % searchResults.length : 0
      );
    } else if (e.key === 'Enter' && searchResults.length > 0) {
      e.preventDefault();
      const target = searchResults[highlightedIndex] || searchResults[0];
      if (target) handleAddCatalogProduct(target);
    } else if (e.key === 'Escape') {
      setDropdownOpen(false);
      searchInputRef.current?.blur();
    }
  }

  function handleQuickSelectPaymentMethod(method: PaymentMethod) {
    setNote((prev) => {
      if (prev.payments.length === 0) {
        return {
          ...prev,
          payments: [{ id: nextRowId('pay'), method, amount: 0 }],
          autoSyncSinglePayment: true,
        };
      }
      const nextPayments = prev.payments.map((p, idx) =>
        idx === prev.payments.length - 1 ? { ...p, method } : p
      );
      return { ...prev, payments: nextPayments };
    });
  }

  function handleUpdatePayment(id: string, patch: Partial<SaleNotePayment>) {
    setNote((prev) => {
      const currentTotals = computeNoteTotals(prev.items, prev.payments, prev.autoSyncSinglePayment);
      const basePayments = resolveEffectivePayments(
        prev.payments,
        currentTotals.grandTotal,
        prev.autoSyncSinglePayment
      );
      const nextPayments = basePayments.map((p) => (p.id === id ? { ...p, ...patch } : p));
      const disableAutoSync =
        patch.amount !== undefined ? false : prev.autoSyncSinglePayment;
      return applyPaymentStatusTransition({
        ...prev,
        payments: nextPayments,
        autoSyncSinglePayment: disableAutoSync,
      });
    });
  }

  function handleSyncPaymentToTotal() {
    setNote((prev) => {
      const currentTotals = computeNoteTotals(prev.items, prev.payments, prev.autoSyncSinglePayment);
      if (prev.payments.length <= 1) {
        const firstMethod = prev.payments[0]?.method || 'Yape';
        const firstId = prev.payments[0]?.id || nextRowId('pay');
        const firstRef = prev.payments[0]?.reference;
        return applyPaymentStatusTransition({
          ...prev,
          payments: [
            {
              id: firstId,
              method: firstMethod,
              amount: currentTotals.grandTotal,
              ...(firstRef ? { reference: firstRef } : {}),
            },
          ],
          autoSyncSinglePayment: true,
        });
      }
      const paidExceptLast = prev.payments
        .slice(0, -1)
        .reduce((sum, p) => sum + Math.max(0, Number(p.amount) || 0), 0);
      const remaining = round2(Math.max(0, currentTotals.grandTotal - paidExceptLast));
      return applyPaymentStatusTransition({
        ...prev,
        payments: prev.payments.map((p, idx) =>
          idx === prev.payments.length - 1 ? { ...p, amount: remaining } : p
        ),
      });
    });
  }

  function handleAddPaymentLine() {
    setNote((prev) => {
      const currentTotals = computeNoteTotals(prev.items, prev.payments, prev.autoSyncSinglePayment);
      const syncedFirst = resolveEffectivePayments(
        prev.payments,
        currentTotals.grandTotal,
        prev.autoSyncSinglePayment
      );
      const paidSoFar = syncedFirst.reduce((sum, p) => sum + p.amount, 0);
      const remaining = round2(Math.max(0, currentTotals.grandTotal - paidSoFar));
      const nextMethod: PaymentMethod =
        syncedFirst[0]?.method === 'Yape' ? 'Efectivo' : 'Yape';
      return applyPaymentStatusTransition({
        ...prev,
        autoSyncSinglePayment: false,
        payments: [
          ...syncedFirst,
          { id: nextRowId('pay'), method: nextMethod, amount: remaining },
        ],
      });
    });
  }

  function handleRemovePaymentLine(id: string) {
    setNote((prev) => {
      const remaining = prev.payments.filter((p) => p.id !== id);
      if (remaining.length <= 1) {
        return applyPaymentStatusTransition({
          ...prev,
          payments:
            remaining.length === 1
              ? remaining
              : [{ id: nextRowId('pay'), method: 'Yape', amount: 0 }],
          autoSyncSinglePayment: true,
        });
      }
      return applyPaymentStatusTransition({ ...prev, payments: remaining });
    });
  }

  async function persistCurrentNoteToServer(options?: {
    silent?: boolean;
  }): Promise<SavedSaleNote | null> {
    if (savingLockRef.current) return null;
    if (note.items.length === 0) {
      if (!options?.silent) {
        onNotify('Agrega al menos un producto antes de guardar la Nota de Venta.', 'error');
        searchInputRef.current?.focus();
      }
      return null;
    }

    savingLockRef.current = true;
    setSavingNote(true);
    try {
      const currentId = editingNoteIdRef.current;
      const isUpdate = Boolean(currentId);
      const endpoint = isUpdate ? `/api/sales-notes/${currentId}` : '/api/sales-notes';
      const method = isUpdate ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: note }),
      });

      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'No se pudo almacenar la nota en el servidor.');
      }

      const payload = (await res.json()) as { note: SavedSaleNote; notes?: SavedSaleNote[] };
      const savedEntry = payload.note;
      const nextList = Array.isArray(payload.notes)
        ? payload.notes
        : upsertSavedNote(savedNotes, savedEntry);

      setSavedNotes(nextList);
      saveCachedSavedNotes(nextList);
      editingNoteIdRef.current = savedEntry.id;
      setEditingNoteId(savedEntry.id);
      setLastSavedSnapshot(JSON.stringify(note));

      const nextAvailableCorr = getNextCorrelativeForSeries(
        nextList,
        savedEntry.data.series,
        savedEntry.data.correlative + 1
      );
      const updatedProfile = buildProfilePayload(nextAvailableCorr);
      lastSyncedSharedCompanyRef.current = JSON.stringify({
        profile: updatedProfile,
        whatsapps: data.settings.whatsapps || [],
        website: data.settings.pdfDesign?.coverWebsite || '',
      });
      onSaveProfile(updatedProfile);

      if (!options?.silent) {
        const savedDocNumber = formatCorrelative(
          savedEntry.data.series,
          savedEntry.data.correlative
        );
        onNotify(
          isUpdate
            ? `Cambios guardados en la nota ${savedDocNumber}.`
            : `Nota ${savedDocNumber} almacenada en el historial.`,
          'success'
        );
      }

      return savedEntry;
    } catch (e) {
      if (!options?.silent) {
        onNotify((e as Error).message || 'No se pudo guardar la nota de venta.', 'error');
      }
      return null;
    } finally {
      savingLockRef.current = false;
      setSavingNote(false);
    }
  }

  function handleEditSavedNote(entry: SavedSaleNote) {
    const cloned = structuredClone(entry.data);
    setNote(cloned);
    editingNoteIdRef.current = entry.id;
    setEditingNoteId(entry.id);
    setLastSavedSnapshot(JSON.stringify(cloned));
    setExpandedItemIds({});
    setLastAdded(null);
    setHighlightedItemId(null);
    setQuery('');
    setDropdownOpen(false);
    setActiveSubTab('editor');
    setMobileView('editor');
    onNotify(
      `Editando nota ${formatCorrelative(entry.data.series, entry.data.correlative)}.`,
      'success'
    );
  }

  function handleDuplicateSavedNote(entry: SavedSaleNote) {
    const { issueDateTime, dueDate } = getLimaDateAndTime();
    const nextCorrelative = getNextCorrelativeForSeries(
      savedNotes,
      entry.data.series,
      1
    );
    const cloned = structuredClone(entry.data);
    cloned.correlative = nextCorrelative;
    cloned.issueDateTime = issueDateTime;
    cloned.dueDate = dueDate;
    cloned.items = cloned.items.map((item) => ({ ...item, id: nextRowId('item') }));
    cloned.payments = cloned.payments.map((p) => ({ ...p, id: nextRowId('pay') }));

    setNote(cloned);
    editingNoteIdRef.current = null;
    setEditingNoteId(null);
    setLastSavedSnapshot('');
    setExpandedItemIds({});
    setLastAdded(null);
    setHighlightedItemId(null);
    setActiveSubTab('editor');
    setMobileView('editor');
    onNotify(
      `Nota duplicada como nueva: ${formatCorrelative(cloned.series, nextCorrelative)}.`,
      'success'
    );
  }

  async function handleDeleteSavedNote(entry: SavedSaleNote) {
    setBusySavedNoteId(entry.id);
    try {
      const res = await fetch(`/api/sales-notes/${entry.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'No se pudo eliminar la nota.');
      }
      const payload = (await res.json()) as { notes?: SavedSaleNote[] };
      const nextList = Array.isArray(payload.notes)
        ? payload.notes
        : deleteSavedNoteFromList(savedNotes, entry.id);

      setSavedNotes(nextList);
      saveCachedSavedNotes(nextList);
      if (editingNoteIdRef.current === entry.id) {
        editingNoteIdRef.current = null;
        setEditingNoteId(null);
        setLastSavedSnapshot('');
      }
      onNotify(
        `Nota ${formatCorrelative(entry.data.series, entry.data.correlative)} eliminada.`,
        'success'
      );
    } catch (e) {
      onNotify((e as Error).message || 'No se pudo eliminar la nota.', 'error');
    } finally {
      setBusySavedNoteId(null);
    }
  }

  async function handleQuickStatusChange(entry: SavedSaleNote, nextStatus: SaleNoteStatus) {
    setBusySavedNoteId(entry.id);
    try {
      const updatedData: SaleNoteDocumentData = {
        ...entry.data,
        client: {
          ...entry.data.client,
          status: nextStatus,
        },
      };
      const res = await fetch(`/api/sales-notes/${entry.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: updatedData }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'No se pudo actualizar el estado.');
      }
      const payload = (await res.json()) as { note: SavedSaleNote; notes?: SavedSaleNote[] };
      const nextList = Array.isArray(payload.notes)
        ? payload.notes
        : upsertSavedNote(savedNotes, payload.note);

      setSavedNotes(nextList);
      saveCachedSavedNotes(nextList);
      if (editingNoteIdRef.current === entry.id) {
        setNote((prev) => {
          const updatedNote = { ...prev, client: { ...prev.client, status: nextStatus } };
          setLastSavedSnapshot(JSON.stringify(updatedNote));
          return updatedNote;
        });
      }
      onNotify(
        `Estado de ${formatCorrelative(entry.data.series, entry.data.correlative)} actualizado a ${nextStatus}.`,
        'success'
      );
    } catch (e) {
      onNotify((e as Error).message || 'No se pudo actualizar el estado.', 'error');
    } finally {
      setBusySavedNoteId(null);
    }
  }

  async function handleDownloadSavedNotePdf(entry: SavedSaleNote) {
    setBusySavedNoteId(entry.id);
    try {
      const fileName = await downloadSalesNotePdf(entry.data);
      onNotify(`PDF "${fileName}" descargado con éxito.`, 'success');
    } catch (e) {
      onNotify((e as Error).message || 'No se pudo generar el PDF.', 'error');
    } finally {
      setBusySavedNoteId(null);
    }
  }

  function handlePrintSavedNote(entry: SavedSaleNote) {
    const cloned = structuredClone(entry.data);
    pendingPrintRef.current = true;
    setNote(cloned);
    editingNoteIdRef.current = entry.id;
    setEditingNoteId(entry.id);
    setLastSavedSnapshot(JSON.stringify(cloned));
    setActiveSubTab('editor');
  }

  function handleNewNote() {
    const { issueDateTime, dueDate } = getLimaDateAndTime();
    const resolved = resolveSalesNoteDefaults(data.settings);
    const activeSeries = note.series || resolved.series;
    const nextCorrelative = getNextCorrelativeForSeries(savedNotes, activeSeries, 1);
    const nextProfile = buildProfilePayload(nextCorrelative);
    lastSyncedSharedCompanyRef.current = JSON.stringify({
      profile: nextProfile,
      whatsapps: data.settings.whatsapps || [],
      website: data.settings.pdfDesign?.coverWebsite || '',
    });
    onSaveProfile(nextProfile);

    setNote((prev) => ({
      ...prev,
      company: resolved.company,
      series: activeSeries,
      correlative: nextCorrelative,
      client: createDefaultClient(),
      issueDateTime,
      dueDate,
      seller: prev.seller || resolved.defaultSeller,
      items: [],
      paymentCondition: 'Contado',
      payments: [{ id: nextRowId('pay'), method: 'Yape', amount: 0 }],
      autoSyncSinglePayment: true,
      showIgvBreakdown: false,
      notes: '',
    }));
    editingNoteIdRef.current = null;
    setEditingNoteId(null);
    setLastSavedSnapshot('');
    setExpandedItemIds({});
    setLastAdded(null);
    setHighlightedItemId(null);
    setQuery('');
    setDropdownOpen(false);
    setActiveSubTab('editor');
    setMobileView('editor');
    onNotify(`Nueva nota lista: ${formatCorrelative(activeSeries, nextCorrelative)}`, 'success');
  }

  function handleExportSavedNotes(format: 'json' | 'csv') {
    if (savedNotes.length === 0) {
      onNotify('No hay notas guardadas para exportar.', 'error');
      return;
    }
    const { dueDate } = getLimaDateAndTime();
    const content =
      format === 'json'
        ? serializeSavedNotesToJson(savedNotes)
        : serializeSavedNotesToCsv(savedNotes);
    const mime =
      format === 'json' ? 'application/json;charset=utf-8' : 'text/csv;charset=utf-8';
    const fileName = `respaldo-notas-tecruta-${dueDate}.${format}`;
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify(
      `Respaldo ${format.toUpperCase()} descargado (${savedNotes.length} ${
        savedNotes.length === 1 ? 'nota' : 'notas'
      }).`,
      'success'
    );
  }

  async function handleImportSavedNotesFile(file: File) {
    if (importingBackup) return;
    if (file.size > 5 * 1024 * 1024) {
      onNotify('El archivo supera el tamaño máximo permitido (5 MB).', 'error');
      return;
    }

    setImportingBackup(true);
    try {
      const rawText = await file.text();
      const parsed = parseImportedSalesNotes(rawText, file.name);

      let nextList: SavedSaleNote[];
      let added = 0;
      let updated = 0;

      try {
        const res = await fetch('/api/sales-notes/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ notes: parsed.notes }),
        });
        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errBody.error || 'El servidor rechazó el archivo de respaldo.');
        }
        const payload = (await res.json()) as {
          notes: SavedSaleNote[];
          added: number;
          updated: number;
        };
        nextList = payload.notes;
        added = payload.added;
        updated = payload.updated;
      } catch (serverErr) {
        const fallback = mergeImportedSavedNotes(savedNotes, parsed.notes);
        nextList = fallback.merged;
        added = fallback.added;
        updated = fallback.updated;
        if (serverErr instanceof Error && serverErr.message.includes('rechazó')) {
          throw serverErr;
        }
      }

      setSavedNotes(nextList);
      saveCachedSavedNotes(nextList);
      setNote((prev) => {
        if (prev.items.length > 0 || editingNoteIdRef.current) return prev;
        const nextCorr = getNextCorrelativeForSeries(nextList, prev.series, prev.correlative);
        return nextCorr !== prev.correlative ? { ...prev, correlative: nextCorr } : prev;
      });

      const parts: string[] = [];
      if (added > 0) parts.push(`${added} nueva${added === 1 ? '' : 's'}`);
      if (updated > 0) parts.push(`${updated} actualizada${updated === 1 ? '' : 's'}`);
      if (parsed.skipped > 0) parts.push(`${parsed.skipped} omitida${parsed.skipped === 1 ? '' : 's'}`);

      onNotify(
        `Respaldo ${parsed.format.toUpperCase()} importado (${parts.join(', ') || 'sin cambios'}).`,
        'success'
      );
    } catch (e) {
      onNotify(
        (e as Error).message || 'No se pudo leer el archivo de respaldo (JSON o CSV).',
        'error'
      );
    } finally {
      setImportingBackup(false);
    }
  }

  function handleRefreshTimestamp() {
    const { issueDateTime, dueDate } = getLimaDateAndTime();
    setNote((prev) => ({ ...prev, issueDateTime, dueDate }));
  }

  async function handleDownloadPdf() {
    if (exportingPdf) return;
    if (note.items.length === 0) {
      onNotify('Agrega al menos un producto antes de descargar la Nota de Venta.', 'error');
      searchInputRef.current?.focus();
      return;
    }
    setExportingPdf(true);
    try {
      await persistCurrentNoteToServer({ silent: true });
      const fileName = await downloadSalesNotePdf(note);
      onNotify(`Nota guardada y PDF "${fileName}" descargado con éxito.`, 'success');
    } catch (e) {
      onNotify((e as Error).message || 'No se pudo generar el PDF de la Nota de Venta.', 'error');
    } finally {
      setExportingPdf(false);
    }
  }

  async function handlePrint() {
    if (note.items.length === 0) {
      onNotify('Agrega al menos un producto antes de imprimir la Nota de Venta.', 'error');
      searchInputRef.current?.focus();
      return;
    }
    await persistCurrentNoteToServer({ silent: true });
    window.print();
  }

  const activePaymentMethod = effectivePayments[effectivePayments.length - 1]?.method || 'Yape';

  return (
    <div className="space-y-5">
      {/* Top Executive Toolbar (Hidden when printing) */}
      <section className="no-print space-y-3.5 pb-4 border-b border-slate-200/80">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-display font-bold tracking-tight text-slate-950">
              Nota de Venta
            </h1>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-1">
              <span className="font-mono tabular-nums font-semibold text-slate-800">{docNumber}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-mono tabular-nums">
                {totals.totalUnits} {totals.totalUnits === 1 ? 'ud.' : 'uds.'}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                S/ {formatAmount(totals.grandTotal)}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span
                className={
                  editingNoteId && !hasUnsavedChanges
                    ? 'font-medium text-emerald-700'
                    : hasUnsavedChanges
                      ? 'font-medium text-amber-700'
                      : 'text-slate-500'
                }
              >
                {editingNoteId
                  ? hasUnsavedChanges
                    ? 'Cambios sin guardar'
                    : 'Guardada'
                  : note.items.length > 0
                    ? 'Borrador sin guardar'
                    : 'Lista para emitir'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleNewNote}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200/90 hover:border-slate-300 hover:bg-slate-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <FilePlus2 className="w-3.5 h-3.5 text-slate-500" />
              <span>Nueva Nota</span>
            </button>

            {activeSubTab === 'editor' && (
              <>
                <button
                  type="button"
                  onClick={() => void persistCurrentNoteToServer()}
                  disabled={savingNote}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-slate-800 bg-white border border-slate-200/90 hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  <Save className="w-3.5 h-3.5 text-emerald-600" />
                  <span>
                    {savingNote
                      ? 'Guardando…'
                      : editingNoteId
                        ? 'Guardar cambios'
                        : 'Guardar Nota'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void handlePrint()}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200/90 hover:border-slate-300 hover:bg-slate-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-500" />
                  <span>Imprimir</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={exportingPdf}
                  className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold text-white bg-[#0752CE] hover:bg-[#0645B0] disabled:opacity-60 rounded-xl shadow-xs transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{exportingPdf ? 'Generando PDF…' : 'Descargar PDF'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Workspace Mode Switcher: Editor vs Saved Notes Archive */}
        <div
          role="tablist"
          aria-label="Vistas de Nota de Venta"
          className="flex flex-wrap items-center justify-between gap-2.5"
        >
          <div className="w-full sm:w-auto inline-flex items-center gap-1 p-1 bg-slate-100/90 rounded-xl border border-slate-200/60">
            <button
              type="button"
              role="tab"
              aria-selected={activeSubTab === 'editor'}
              onClick={() => setActiveSubTab('editor')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap min-w-0 ${
                activeSubTab === 'editor'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Pencil
                className={`w-3.5 h-3.5 shrink-0 ${
                  activeSubTab === 'editor' ? 'text-[#0752CE]' : 'text-slate-400'
                }`}
              />
              {editingNoteId ? (
                <>
                  <span className="sm:hidden">Editando nota</span>
                  <span className="hidden sm:inline">Editando {docNumber}</span>
                </>
              ) : (
                <span>Crear / Editar Nota</span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeSubTab === 'saved'}
              onClick={() => setActiveSubTab('saved')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                activeSubTab === 'saved'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Archive
                className={`w-3.5 h-3.5 shrink-0 ${
                  activeSubTab === 'saved' ? 'text-[#0752CE]' : 'text-slate-400'
                }`}
              />
              <span>Notas Guardadas</span>
              <span
                className={`ml-0.5 text-[11px] font-mono tabular-nums font-semibold ${
                  activeSubTab === 'saved' ? 'text-[#0752CE]' : 'text-slate-400'
                }`}
              >
                {savedNotes.length}
              </span>
            </button>
          </div>

          {activeSubTab === 'editor' && (
            <div className="xl:hidden w-full sm:w-auto flex items-center gap-1 p-1 bg-slate-100/90 rounded-xl border border-slate-200/60">
              <button
                type="button"
                onClick={() => setMobileView('editor')}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  mobileView === 'editor'
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Formulario</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileView('preview')}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  mobileView === 'preview'
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Vista A4</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Editing Existing Saved Note Contextual Strip */}
      {activeSubTab === 'editor' && editingNoteId && (
        <div
          role="status"
          className="no-print flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-blue-50/80 border border-blue-200 rounded-xl text-xs text-slate-800"
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-bold text-[#0752CE]">Editando nota almacenada:</span>
            <span className="font-mono tabular-nums font-extrabold text-slate-950">
              {docNumber}
            </span>
            {note.client.name.trim() && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-slate-700">{note.client.name.trim()}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setActiveSubTab('saved')}
              className="text-xs font-bold text-slate-700 hover:text-slate-950 underline underline-offset-2 whitespace-nowrap"
            >
              Ver historial
            </button>
            <button
              type="button"
              onClick={handleNewNote}
              className="px-2.5 py-1 text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md whitespace-nowrap"
            >
              Crear nueva
            </button>
          </div>
        </div>
      )}

      {/* Saved Notes History & Management View */}
      {activeSubTab === 'saved' ? (
        <SavedSalesNotesPanel
          notes={savedNotes}
          loading={loadingSavedNotes}
          importingBackup={importingBackup}
          activeNoteId={editingNoteId}
          busyNoteId={busySavedNoteId}
          onEditNote={handleEditSavedNote}
          onDuplicateNote={handleDuplicateSavedNote}
          onDeleteNote={handleDeleteSavedNote}
          onQuickStatusChange={handleQuickStatusChange}
          onDownloadNotePdf={handleDownloadSavedNotePdf}
          onPrintNote={handlePrintSavedNote}
          onCreateNewNote={handleNewNote}
          onExportBackup={handleExportSavedNotes}
          onImportBackupFile={handleImportSavedNotesFile}
        />
      ) : (
        /* Main Split Workspace: Left Fast Editor (6 cols) + Right Live A4 Preview (6 cols) */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: Fast POS-grade Editor */}
          <div
            className={`no-print xl:col-span-6 space-y-4 ${
              mobileView === 'preview' ? 'hidden xl:block' : 'block'
            }`}
          >
            {/* 1. Fast Product Picker by SKU or Name */}
            <section className="bg-white border border-slate-200/85 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-50 text-[#0752CE] font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <h2 className="text-[13.5px] font-semibold text-slate-900">
                    Productos (SKU o nombre)
                  </h2>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleAddDeliveryItem}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-950 transition-colors whitespace-nowrap"
                  >
                    <Truck className="w-3.5 h-3.5 text-slate-400" />
                    <span>+ Delivery</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAddManualItem}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0752CE] hover:text-[#0645B0] transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Ítem manual</span>
                  </button>
                </div>
              </div>

              <div ref={searchContainerRef} className="relative">
                <div className="relative">
                  <Search
                    aria-hidden="true"
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    role="combobox"
                    aria-label="Buscar producto por código SKU o nombre"
                    aria-expanded={dropdownOpen}
                    aria-controls="sales-note-product-results"
                    value={query}
                    onFocus={() => setDropdownOpen(true)}
                    onClick={() => setDropdownOpen(true)}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setDropdownOpen(true);
                    }}
                    onKeyDown={handleSearchKeyDown}
                    placeholder={
                      note.items.length > 0
                        ? 'Buscar otro producto por SKU o nombre… (atajo: /)'
                        : 'Escribe código SKU (ej. CM496, BV24) o nombre del producto…'
                    }
                    className="w-full pl-10 pr-10 py-2.5 text-sm bg-slate-50/70 border border-slate-200/90 rounded-xl text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0752CE]/20 focus:border-[#0752CE]"
                  />
                  {(dropdownOpen || query) ? (
                    <button
                      type="button"
                      aria-label="Cerrar lista de productos"
                      onClick={() => {
                        setQuery('');
                        setDropdownOpen(false);
                        searchInputRef.current?.blur();
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded-md transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  ) : (
                    <kbd
                      aria-hidden="true"
                      className="hidden sm:inline-block absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-slate-400 bg-white border border-slate-200 rounded"
                    >
                      /
                    </kbd>
                  )}
                </div>

                {dropdownOpen && (
                  <div
                    id="sales-note-product-results"
                    role="listbox"
                    aria-label="Resultados de productos"
                    className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white border border-slate-200 rounded-xl shadow-lg max-h-80 overflow-y-auto divide-y divide-slate-100"
                  >
                    {searchResults.length === 0 ? (
                      <div className="px-4 py-5 text-center text-xs text-slate-500">
                        No se encontraron productos para &ldquo;{query}&rdquo;.
                      </div>
                    ) : (
                      searchResults.map((product, idx) => {
                        const active = idx === highlightedIndex;
                        const brandName = displayBrand(product);
                        const existingQty = addedQtyByProductId.get(product.id) || 0;
                        return (
                          <button
                            key={product.id}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onMouseEnter={() => setHighlightedIndex(idx)}
                            onClick={() => handleAddCatalogProduct(product)}
                            className={`w-full text-left px-3 py-2.5 flex items-center gap-3 transition-colors ${
                              active ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="w-9 h-9 rounded-md bg-slate-100 border border-slate-200/80 overflow-hidden shrink-0 flex items-center justify-center">
                              <ProductThumb src={imageSource(product)} />
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500">
                                <span className="font-mono font-bold text-[#0752CE]">
                                  {product.sku || 'SIN-SKU'}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-slate-700">{brandName}</span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={
                                    product.stock > 0
                                      ? 'font-mono tabular-nums text-emerald-700'
                                      : 'font-mono tabular-nums text-amber-700'
                                  }
                                >
                                  {product.stock > 0 ? `Stock ${product.stock}` : 'Agotado'}
                                </span>
                                {existingQty > 0 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-bold text-emerald-700">
                                      En nota ×{existingQty}
                                    </span>
                                  </>
                                )}
                              </div>
                              <p className="text-xs font-semibold text-slate-900 truncate mt-0.5">
                                {product.name}
                              </p>
                            </div>

                            <div className="shrink-0 text-right">
                              <p className="text-xs font-mono tabular-nums font-bold text-slate-950">
                                {money(product.price)}
                              </p>
                              <span className="text-[11px] font-semibold text-[#0752CE]">
                                {existingQty > 0 ? '+1 más' : '+ Agregar'}
                              </span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {/* Instant Confirmation / Stock Warning Strip */}
              {lastAdded && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`flex items-center justify-between gap-3 px-3.5 py-2 rounded-lg border text-xs ${
                    lastAdded.exceedsStock
                      ? 'bg-amber-50 border-amber-300 text-amber-950'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {lastAdded.exceedsStock ? (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    )}
                    <p className="truncate">
                      <span className="font-bold">
                        {lastAdded.exceedsStock ? 'Aviso de stock:' : 'Agregado:'}
                      </span>{' '}
                      <span className="font-mono font-semibold">{lastAdded.sku}</span> ·{' '}
                      <span>{lastAdded.name}</span>{' '}
                      <span className="font-mono tabular-nums font-bold">
                        (×{lastAdded.quantity})
                      </span>
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                      lastAdded.exceedsStock ? 'text-amber-800' : 'text-emerald-700'
                    }`}
                  >
                    {lastAdded.exceedsStock
                      ? `Stock disponible: ${lastAdded.availableStock ?? 0}`
                      : 'Listo para otro'}
                  </span>
                </div>
              )}

              {/* Added Items List */}
              {note.items.length === 0 ? (
                <div className="border border-dashed border-slate-200 rounded-lg py-7 px-4 text-center space-y-1.5 bg-slate-50/60">
                  <p className="text-xs font-semibold text-slate-700">
                    Busca un producto arriba para comenzar
                  </p>
                  <p className="text-xs text-slate-500">
                    El precio se jala del catálogo y puedes editar cantidad, precio unitario o
                    descuento al instante.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
                  {note.items.map((item) => {
                    const computed = computeItemTotals(item);
                    const isExpanded = Boolean(expandedItemIds[item.id]);
                    const isJustAdded = highlightedItemId === item.id;
                    const priceWasEdited =
                      item.catalogPrice > 0 && round2(item.unitPrice) !== round2(item.catalogPrice);
                    const catalogProduct = item.productId
                      ? productById.get(item.productId)
                      : undefined;
                    const totalQtyForProduct = item.productId
                      ? addedQtyByProductId.get(item.productId) || item.quantity
                      : item.quantity;
                    const availableStock = catalogProduct
                      ? Math.max(0, Number(catalogProduct.stock) || 0)
                      : null;
                    const exceedsStock =
                      availableStock !== null && totalQtyForProduct > availableStock;

                    return (
                      <div
                        key={item.id}
                        className={`py-3 space-y-2.5 transition-colors duration-200 ${
                          isJustAdded
                            ? 'bg-blue-50/70 -mx-2.5 px-2.5 rounded-lg ring-1 ring-[#0752CE]/30'
                            : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500">
                              <span className="font-mono font-bold text-slate-700">
                                {item.sku || 'MANUAL'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{item.brand || 'TECRUTA'}</span>
                              {availableStock !== null && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span
                                    className={`font-mono tabular-nums font-semibold ${
                                      exceedsStock ? 'text-amber-700' : 'text-slate-500'
                                    }`}
                                  >
                                    Stock: {availableStock}
                                  </span>
                                </>
                              )}
                            </div>
                            <p className="text-xs font-bold text-slate-900 leading-snug mt-0.5">
                              {item.description || 'Producto sin descripción'}
                            </p>
                            {exceedsStock && (
                              <div
                                role="alert"
                                data-testid={`stock-warning-${item.id}`}
                                className="mt-1.5 inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-amber-50 border border-amber-300 text-[11px] font-semibold text-amber-900"
                              >
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                <span>
                                  {availableStock === 0
                                    ? `Sin stock disponible en catálogo (en nota: ${totalQtyForProduct})`
                                    : `Supera stock disponible (stock: ${availableStock} · en nota: ${totalQtyForProduct})`}
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedItemIds((prev) => ({
                                  ...prev,
                                  [item.id]: !prev[item.id],
                                }))
                              }
                              aria-expanded={isExpanded}
                              aria-label={`Editar detalles de ${item.description || 'producto'}`}
                              title="Editar código, descripción, unidad, modelo o marca"
                              className={`p-1.5 rounded-md transition-colors ${
                                isExpanded
                                  ? 'bg-slate-900 text-white'
                                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                              }`}
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(item.id)}
                              aria-label={`Quitar ${item.description || 'producto'}`}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Bug-free Numeric Controls Row */}
                        <div className="grid grid-cols-12 gap-2 items-end">
                          {/* Quantity */}
                          <div className="col-span-4 sm:col-span-3 space-y-1">
                            <span className="block text-[11px] font-semibold text-slate-500">
                              Cant.
                            </span>
                            <div className="flex items-center border border-slate-200 rounded-lg bg-slate-50 overflow-hidden">
                              <button
                                type="button"
                                aria-label={`Disminuir cantidad de ${item.description || 'producto'}`}
                                onClick={() =>
                                  handleUpdateItem(item.id, {
                                    quantity: Math.max(1, item.quantity - 1),
                                  })
                                }
                                className="px-2 py-1.5 text-slate-600 hover:bg-slate-200 transition-colors"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <SmartNumberInput
                                value={item.quantity}
                                min={1}
                                max={100_000}
                                integer
                                ariaLabel={`Cantidad de ${item.description || 'producto'}`}
                                onValueChange={(next) =>
                                  handleUpdateItem(item.id, { quantity: next })
                                }
                                className="w-full min-w-0 text-center text-xs font-mono tabular-nums font-bold bg-transparent py-1.5 focus:outline-none focus:bg-white"
                              />
                              <button
                                type="button"
                                aria-label={`Aumentar cantidad de ${item.description || 'producto'}`}
                                onClick={() =>
                                  handleUpdateItem(item.id, { quantity: item.quantity + 1 })
                                }
                                className="px-2 py-1.5 text-slate-600 hover:bg-slate-200 transition-colors"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          {/* Unit Price */}
                          <div className="col-span-4 sm:col-span-3 space-y-1">
                            <div className="flex items-center justify-between gap-1">
                              <label
                                htmlFor={`price-${item.id}`}
                                className="text-[11px] font-semibold text-slate-500"
                              >
                                P. Unit (S/)
                              </label>
                              {priceWasEdited && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateItem(item.id, { unitPrice: item.catalogPrice })
                                  }
                                  title={`Restaurar precio catálogo S/ ${formatAmount(item.catalogPrice)}`}
                                  aria-label={`Restaurar precio catálogo de ${item.description || 'producto'}`}
                                  className="text-[10px] font-semibold text-[#0752CE] hover:underline inline-flex items-center gap-0.5"
                                >
                                  <RotateCcw className="w-2.5 h-2.5" />
                                  <span>{formatAmount(item.catalogPrice)}</span>
                                </button>
                              )}
                            </div>
                            <SmartNumberInput
                              id={`price-${item.id}`}
                              value={item.unitPrice}
                              min={0}
                              ariaLabel={`Precio unitario de ${item.description || 'producto'}`}
                              onValueChange={(next) =>
                                handleUpdateItem(item.id, { unitPrice: next })
                              }
                              className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums font-semibold text-right bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0752CE]/30 focus:border-[#0752CE]"
                            />
                          </div>

                          {/* Discount (S/ or %) */}
                          <div className="col-span-4 sm:col-span-3 space-y-1">
                            <label
                              htmlFor={`dto-${item.id}`}
                              className="block text-[11px] font-semibold text-slate-500"
                            >
                              Descuento
                            </label>
                            <div className="flex items-stretch border border-slate-200 rounded-lg bg-white overflow-hidden focus-within:ring-2 focus-within:ring-[#0752CE]/30 focus-within:border-[#0752CE]">
                              <SmartNumberInput
                                id={`dto-${item.id}`}
                                value={item.discountValue}
                                min={0}
                                max={item.discountMode === 'percent' ? 100 : computed.gross}
                                ariaLabel={`Descuento de ${item.description || 'producto'}`}
                                onValueChange={(next) =>
                                  handleUpdateItem(item.id, { discountValue: next })
                                }
                                className="w-full min-w-0 px-2 py-1.5 text-xs font-mono tabular-nums text-right bg-transparent focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateItem(item.id, {
                                    discountMode:
                                      item.discountMode === 'amount' ? 'percent' : 'amount',
                                    discountValue: item.discountValue,
                                  })
                                }
                                aria-label={`Cambiar tipo de descuento de ${item.description || 'producto'} (actualmente ${item.discountMode === 'amount' ? 'Soles' : 'Porcentaje'})`}
                                title="Alternar descuento en Soles (S/) o Porcentaje (%)"
                                className="px-2 text-[11px] font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 border-l border-slate-200 transition-colors shrink-0"
                              >
                                {item.discountMode === 'amount' ? 'S/' : '%'}
                              </button>
                            </div>
                          </div>

                          {/* Line Total */}
                          <div className="col-span-12 sm:col-span-3 flex sm:flex-col items-center sm:items-end justify-between sm:justify-end pt-1 sm:pt-0">
                            <span className="text-[11px] text-slate-500">
                              {computed.discountAmount > 0
                                ? `Dto. -S/ ${formatAmount(computed.discountAmount)}`
                                : 'Total ítem'}
                            </span>
                            <span className="text-sm font-mono tabular-nums font-extrabold text-slate-950">
                              S/ {formatAmount(computed.lineTotal)}
                            </span>
                          </div>
                        </div>

                        {/* Expandable Full Line Fields */}
                        {isExpanded && (
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2.5 border-t border-slate-100">
                            <label className="sm:col-span-4 space-y-1">
                              <span className="text-[11px] font-semibold text-slate-600">
                                Código (SKU)
                              </span>
                              <input
                                type="text"
                                value={item.sku}
                                onChange={(e) => handleUpdateItem(item.id, { sku: e.target.value })}
                                className="w-full px-2.5 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-[#0752CE]"
                              />
                            </label>

                            <label className="sm:col-span-3 space-y-1">
                              <span className="text-[11px] font-semibold text-slate-600">
                                Unidad
                              </span>
                              <select
                                value={item.unit}
                                onChange={(e) => handleUpdateItem(item.id, { unit: e.target.value })}
                                className="w-full px-2 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-[#0752CE]"
                              >
                                {DEFAULT_UNITS.map((u) => (
                                  <option key={u} value={u}>
                                    {u}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <label className="sm:col-span-5 space-y-1">
                              <span className="text-[11px] font-semibold text-slate-600">
                                Modelo
                              </span>
                              <input
                                type="text"
                                value={item.model}
                                onChange={(e) => handleUpdateItem(item.id, { model: e.target.value })}
                                className="w-full px-2.5 py-1.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-[#0752CE]"
                              />
                            </label>

                            <label className="sm:col-span-8 space-y-1">
                              <span className="text-[11px] font-semibold text-slate-600">
                                Descripción en la Nota
                              </span>
                              <input
                                type="text"
                                value={item.description}
                                onChange={(e) =>
                                  handleUpdateItem(item.id, { description: e.target.value })
                                }
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-[#0752CE]"
                              />
                            </label>

                            <label className="sm:col-span-4 space-y-1">
                              <span className="text-[11px] font-semibold text-slate-600">Marca</span>
                              <input
                                type="text"
                                value={item.brand}
                                onChange={(e) => handleUpdateItem(item.id, { brand: e.target.value })}
                                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-[#0752CE]"
                              />
                            </label>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Totals Summary Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
                <span className="font-mono tabular-nums font-bold text-slate-700">
                  Productos: {totals.totalUnits}
                </span>
                <div className="flex flex-wrap items-center gap-4">
                  {totals.totalDiscount > 0 && (
                    <span className="font-mono tabular-nums text-emerald-700 font-semibold">
                      Descuento: - S/ {formatAmount(totals.totalDiscount)}
                    </span>
                  )}
                  <span className="text-sm font-mono tabular-nums font-extrabold text-[#0752CE]">
                    TOTAL: S/ {formatAmount(totals.grandTotal)}
                  </span>
                </div>
              </div>
            </section>

            {/* 2. Fast Client & Status Section */}
            <section className="bg-white border border-slate-200/85 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-50 text-[#0752CE] font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <h2 className="text-[13.5px] font-semibold text-slate-900">Cliente y estado</h2>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setNote((prev) => ({
                      ...prev,
                      client: { ...prev.client, name: 'CLIENTES VARIOS' },
                    }))
                  }
                  className="text-xs font-semibold text-[#0752CE] hover:underline whitespace-nowrap"
                >
                  Usar Clientes Varios
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                {/* Client Name with Returning Customer Autocomplete */}
                <div ref={clientContainerRef} className="sm:col-span-6 space-y-1 relative">
                  <label
                    htmlFor="sales-note-client-name"
                    className="block text-xs font-semibold text-slate-600"
                  >
                    Cliente
                  </label>
                  <input
                    id="sales-note-client-name"
                    type="text"
                    value={note.client.name}
                    onFocus={() => {
                      if (clientSuggestions.length > 0) setClientDropdownOpen(true);
                    }}
                    onChange={(e) => {
                      setNote((prev) => ({
                        ...prev,
                        client: { ...prev.client, name: e.target.value },
                      }));
                      if (savedNotes.length > 0) setClientDropdownOpen(true);
                    }}
                    placeholder="Nombre o razón social"
                    className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0752CE]/30 focus:border-[#0752CE]"
                  />

                  {clientDropdownOpen && clientSuggestions.length > 0 && (
                    <div
                      role="listbox"
                      aria-label="Clientes frecuentes guardados"
                      className="absolute left-0 right-0 top-full mt-1 z-20 bg-white border border-slate-200 rounded-lg shadow-lg divide-y divide-slate-100 max-h-52 overflow-y-auto"
                    >
                      <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-400 bg-slate-50">
                        Clientes de tus notas guardadas
                      </div>
                      {clientSuggestions.map((client) => (
                        <button
                          key={client.name}
                          type="button"
                          onClick={() => handleApplyClientSuggestion(client)}
                          className="w-full text-left px-3 py-2 hover:bg-blue-50/70 transition-colors flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 truncate flex items-center gap-1.5">
                              <UserCheck className="w-3.5 h-3.5 text-[#0752CE] shrink-0" />
                              <span className="truncate">{client.name}</span>
                            </p>
                            {(client.docNumber || client.phone) && (
                              <p className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                                {[client.docNumber, client.phone].filter(Boolean).join(' · ')}
                              </p>
                            )}
                          </div>
                          <span className="text-[10px] font-mono text-slate-400 shrink-0">
                            {client.notesCount} {client.notesCount === 1 ? 'nota' : 'notas'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <label className="sm:col-span-3 space-y-1">
                  <span className="block text-xs font-semibold text-slate-600">DNI / RUC</span>
                  <input
                    type="text"
                    value={note.client.docNumber}
                    onChange={(e) =>
                      setNote((prev) => ({
                        ...prev,
                        client: { ...prev.client, docNumber: e.target.value },
                      }))
                    }
                    placeholder="Opcional"
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#0752CE]"
                  />
                </label>

                <label className="sm:col-span-3 space-y-1">
                  <span className="block text-xs font-semibold text-slate-600">Teléfono</span>
                  <input
                    type="text"
                    value={note.client.phone}
                    onChange={(e) =>
                      setNote((prev) => ({
                        ...prev,
                        client: { ...prev.client, phone: e.target.value },
                      }))
                    }
                    placeholder="Opcional"
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#0752CE]"
                  />
                </label>
              </div>

              {/* 1-Click Status Selector */}
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-slate-600">
                  Estado del pedido
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {SALE_NOTE_STATUSES.map((st) => {
                    const active = note.client.status === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setNote((prev) => ({
                            ...prev,
                            client: { ...prev.client, status: st },
                          }))
                        }
                        className={`py-2 px-2 text-xs font-bold rounded-lg border transition-colors whitespace-nowrap ${
                          active
                            ? STATUS_BUTTON_ACTIVE[st]
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
                        }`}
                      >
                        {st}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Collapsible Secondary Document Fields (keeps editor fast & uncluttered) */}
              <div className="pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowExtraDocFields((v) => !v)}
                  aria-expanded={showExtraDocFields}
                  className="w-full flex items-center justify-between gap-2 text-xs font-semibold text-slate-600 hover:text-slate-950 py-1"
                >
                  <span>
                    Numeración, fechas, dirección y vendedor{' '}
                    <span className="font-mono text-slate-400 font-normal">
                      ({docNumber} · {note.dueDate})
                    </span>
                  </span>
                  {showExtraDocFields ? (
                    <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                </button>

                {showExtraDocFields && (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-3">
                    <label className="sm:col-span-3 space-y-1">
                      <span className="text-xs font-semibold text-slate-600">Serie</span>
                      <input
                        type="text"
                        value={note.series}
                        onChange={(e) => setNote((prev) => ({ ...prev, series: e.target.value }))}
                        className="w-full px-3 py-2 text-xs font-mono uppercase bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#0752CE]"
                      />
                    </label>

                    <label className="sm:col-span-3 space-y-1">
                      <span className="text-xs font-semibold text-slate-600">N° Correlativo</span>
                      <SmartNumberInput
                        value={note.correlative}
                        min={1}
                        max={99_999_999}
                        integer
                        ariaLabel="Número correlativo"
                        onValueChange={(next) => setNote((prev) => ({ ...prev, correlative: next }))}
                        className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#0752CE]"
                      />
                    </label>

                    <label className="sm:col-span-6 space-y-1">
                      <span className="text-xs font-semibold text-slate-600">Vendedor</span>
                      <input
                        type="text"
                        value={note.seller}
                        onChange={(e) => setNote((prev) => ({ ...prev, seller: e.target.value }))}
                        placeholder="Opcional"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#0752CE]"
                      />
                    </label>

                    <label className="sm:col-span-12 space-y-1">
                      <span className="text-xs font-semibold text-slate-600">
                        Dirección del cliente
                      </span>
                      <input
                        type="text"
                        value={note.client.address}
                        onChange={(e) =>
                          setNote((prev) => ({
                            ...prev,
                            client: { ...prev.client, address: e.target.value },
                          }))
                        }
                        placeholder="Dirección de entrega o domicilio (opcional)"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#0752CE]"
                      />
                    </label>

                    <div className="sm:col-span-7 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="sales-note-issue-dt"
                          className="text-xs font-semibold text-slate-600"
                        >
                          Fecha de emisión
                        </label>
                        <button
                          type="button"
                          onClick={handleRefreshTimestamp}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0752CE] hover:underline"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Hora actual</span>
                        </button>
                      </div>
                      <input
                        id="sales-note-issue-dt"
                        type="text"
                        value={note.issueDateTime}
                        onChange={(e) =>
                          setNote((prev) => ({ ...prev, issueDateTime: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#0752CE]"
                      />
                    </div>

                    <label className="sm:col-span-5 space-y-1">
                      <span className="text-xs font-semibold text-slate-600">Vencimiento</span>
                      <input
                        type="date"
                        value={note.dueDate}
                        onChange={(e) => setNote((prev) => ({ ...prev, dueDate: e.target.value }))}
                        className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#0752CE]"
                      />
                    </label>
                  </div>
                )}
              </div>
            </section>

            {/* 3. Fast 1-Click Payment & Observations */}
            <section className="bg-white border border-slate-200/85 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-50 text-[#0752CE] font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <h2 className="text-[13.5px] font-semibold text-slate-900">Pago y observaciones</h2>
                </div>
                <button
                  type="button"
                  onClick={handleAddPaymentLine}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0752CE] hover:text-[#0645B0] whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Dividir pago</span>
                </button>
              </div>

              {/* Single-Payment 1-Click Method Selector (hidden when split into multiple lines) */}
              {effectivePayments.length <= 1 && (
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-slate-600">
                    Método de pago
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {PAYMENT_METHODS.map((method) => {
                      const active = activePaymentMethod === method;
                      return (
                        <button
                          key={method}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleQuickSelectPaymentMethod(method)}
                          className={`py-2 px-2.5 text-xs font-semibold rounded-xl border transition-all whitespace-nowrap ${
                            active
                              ? 'bg-blue-50/85 text-[#0752CE] border-[#0752CE]/50 ring-1 ring-[#0752CE]/15'
                              : 'bg-white text-slate-600 border-slate-200/90 hover:bg-slate-50 hover:text-slate-900'
                          }`}
                        >
                          {method}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Condition + Payment Amount(s) */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5 space-y-1.5">
                  <span className="block text-xs font-medium text-slate-600">Condición</span>
                  <div className="grid grid-cols-3 sm:grid-cols-1 gap-1.5">
                    {PAYMENT_CONDITIONS.map((cond) => {
                      const active = note.paymentCondition === cond;
                      return (
                        <button
                          key={cond}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setNote((prev) => ({
                              ...prev,
                              paymentCondition: cond as PaymentCondition,
                            }))
                          }
                          className={`py-1.5 px-2.5 text-xs font-semibold rounded-xl border text-center sm:text-left transition-all whitespace-nowrap ${
                            active
                              ? 'bg-blue-50/85 text-[#0752CE] border-[#0752CE]/50 ring-1 ring-[#0752CE]/15'
                              : 'bg-white text-slate-600 border-slate-200/90 hover:bg-slate-50'
                          }`}
                        >
                          {cond}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="sm:col-span-7 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-600">
                      {effectivePayments.length > 1
                        ? 'Pagos divididos'
                        : `Monto recibido (${activePaymentMethod})`}
                    </span>
                    {!note.autoSyncSinglePayment && (
                      <button
                        type="button"
                        onClick={handleSyncPaymentToTotal}
                        className="text-[11px] font-bold text-[#0752CE] hover:underline whitespace-nowrap"
                      >
                        Igualar al total
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {effectivePayments.map((payment, idx) => (
                      <div key={payment.id} className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          {effectivePayments.length > 1 ? (
                            <select
                              aria-label={`Método de pago ${idx + 1}`}
                              value={payment.method}
                              onChange={(e) =>
                                handleUpdatePayment(payment.id, {
                                  method: e.target.value as PaymentMethod,
                                })
                              }
                              className="flex-1 min-w-0 px-2.5 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#0752CE]"
                            >
                              {PAYMENT_METHODS.map((m) => (
                                <option key={m} value={m}>
                                  {m}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="px-2.5 py-2 text-xs font-mono font-bold text-slate-500 bg-slate-100 border border-slate-200 rounded-lg shrink-0">
                              S/
                            </span>
                          )}

                          <SmartNumberInput
                            value={payment.amount}
                            min={0}
                            ariaLabel={`Monto de pago ${idx + 1} en soles`}
                            onValueChange={(next) =>
                              handleUpdatePayment(payment.id, { amount: next })
                            }
                            className={`${
                              effectivePayments.length > 1 ? 'w-28' : 'flex-1 min-w-0'
                            } px-2.5 py-2 text-xs font-mono tabular-nums font-bold text-right bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#0752CE]`}
                          />

                          {effectivePayments.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemovePaymentLine(payment.id)}
                              aria-label={`Eliminar pago ${idx + 1}`}
                              className="p-2 text-slate-400 hover:text-red-600 rounded-md shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <input
                          type="text"
                          value={payment.reference || ''}
                          onChange={(e) =>
                            handleUpdatePayment(payment.id, { reference: e.target.value })
                          }
                          placeholder="Referencia / N° de operación (opcional)"
                          className="w-full px-2.5 py-1.5 text-[11px] bg-slate-50/70 border border-slate-200/80 rounded-md focus:bg-white focus:outline-none focus:border-[#0752CE]"
                        />
                      </div>
                    ))}
                  </div>

                  {/* Live Payment Reconciliation Feedback */}
                  {!note.autoSyncSinglePayment && totals.grandTotal > 0 && (
                    <div
                      className={`px-3 py-2 rounded-lg text-xs space-y-1.5 ${
                        reconciliation.state === 'due'
                          ? 'bg-amber-50 border border-amber-200 text-amber-900'
                          : reconciliation.state === 'change'
                            ? 'bg-blue-50 border border-blue-200 text-blue-900'
                            : 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold font-mono tabular-nums">
                          {reconciliation.state === 'due'
                            ? `Saldo pendiente: S/ ${formatAmount(reconciliation.balanceDue)}`
                            : reconciliation.state === 'change'
                              ? `Vuelto: S/ ${formatAmount(reconciliation.changeAmount)}`
                              : 'Pago cuadrado con el total'}
                        </span>
                        {reconciliation.state === 'due' && (
                          <button
                            type="button"
                            onClick={handleSyncPaymentToTotal}
                            className="text-[11px] font-bold underline whitespace-nowrap"
                          >
                            Completar
                          </button>
                        )}
                      </div>
                      {reconciliation.state === 'due' && note.client.status === 'PARCIAL' && (
                        <p className="text-[11px] text-amber-800">
                          Estado ajustado automáticamente a <strong>PARCIAL</strong> por saldo
                          pendiente.
                        </p>
                      )}
                      {reconciliation.state === 'due' && note.client.status === 'CANCELADO' && (
                        <div className="flex items-center justify-between gap-2 text-[11px] text-amber-900">
                          <span>Hay saldo pendiente con estado CANCELADO.</span>
                          <button
                            type="button"
                            onClick={() =>
                              setNote((prev) => ({
                                ...prev,
                                client: { ...prev.client, status: 'PARCIAL' },
                              }))
                            }
                            className="font-bold underline whitespace-nowrap"
                          >
                            Cambiar a PARCIAL
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Optional IGV (18%) Breakdown Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-50/80 border border-slate-200/80">
                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={Boolean(note.showIgvBreakdown)}
                    onChange={(e) =>
                      setNote((prev) => ({
                        ...prev,
                        showIgvBreakdown: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 rounded border-slate-300 text-[#0752CE] focus:ring-[#0752CE]"
                  />
                  <span className="text-xs font-semibold text-slate-800">
                    Mostrar desglose de IGV (18%)
                  </span>
                </label>
                {igvPreview ? (
                  <span className="text-[11px] font-mono tabular-nums text-slate-600">
                    Op. Gravada: <strong>S/ {formatAmount(igvPreview.taxableBase)}</strong> · IGV:{' '}
                    <strong>S/ {formatAmount(igvPreview.igvAmount)}</strong>
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-500">
                    Opcional en vista A4 y PDF
                  </span>
                )}
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600">
                  Observaciones / Entrega (opcional)
                </span>
                <textarea
                  rows={2}
                  value={note.notes}
                  onChange={(e) => setNote((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder="Ej. Entrega estación del tren / Garantía directa TecRuta…"
                  className="w-full px-3 py-2 text-xs bg-slate-50/70 border border-slate-200/90 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0752CE]/20 focus:border-[#0752CE]"
                />
              </label>
            </section>
          </div>

          {/* RIGHT COLUMN: Sticky Executive Live A4 Preview & Print Target */}
          <div
            className={`sales-note-print-container xl:col-span-6 xl:sticky xl:top-20 ${
              mobileView === 'editor' ? 'hidden xl:block' : 'block'
            }`}
          >
            <div className="no-print flex items-center justify-between mb-2.5 px-1">
              <span className="text-xs font-semibold text-slate-800">
                Vista previa en vivo · Formato A4
              </span>
              <span className="text-[11px] text-slate-500">
                Mismo diseño exacto al descargar PDF o imprimir
              </span>
            </div>

            <div className="bg-slate-100/80 border border-slate-200/80 rounded-2xl p-3 sm:p-4 print:p-0 print:bg-transparent print:border-0 print:rounded-none">
              <SalesNoteDocument id="sales-note-printable" note={note} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
