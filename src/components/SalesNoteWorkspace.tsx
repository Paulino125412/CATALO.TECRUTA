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
  Save,
  X,
  Archive,
  Truck,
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
    return <Package className="w-4 h-4 text-[#404040]/50" />;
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

function StatusIndicatorDot({ status, active }: { status: SaleNoteStatus; active: boolean }) {
  if (status === 'CANCELADO') {
    return (
      <span
        aria-hidden="true"
        className={`inline-block w-2 h-2 rounded-full shrink-0 ${
          active ? 'bg-white' : 'bg-[#111111]'
        }`}
      />
    );
  }
  if (status === 'PARCIAL') {
    return (
      <span
        aria-hidden="true"
        className={`inline-block w-2 h-2 rounded-full border-[1.5px] shrink-0 ${
          active ? 'border-white bg-white/45' : 'border-[#111111] bg-[#404040]/45'
        }`}
      />
    );
  }
  if (status === 'PENDIENTE') {
    return (
      <span
        aria-hidden="true"
        className={`inline-block w-2 h-2 rounded-full border-[1.5px] shrink-0 ${
          active ? 'border-white bg-transparent' : 'border-[#404040] bg-white'
        }`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`inline-block w-2 h-0.5 rounded-full shrink-0 ${
        active ? 'bg-white/80' : 'bg-[#404040]'
      }`}
    />
  );
}

const A4_LOGICAL_WIDTH = 794;
const A4_LOGICAL_MIN_HEIGHT = 1123;

/**
 * Scales the full 794x1123 A4 document proportionally to fit the available column width
 * with zero horizontal scrolling, centered cleanly, while printing at native 1:1 A4 size.
 */
function ScaledA4Preview({ note }: { note: SaleNoteDocumentData }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const sheetMeasureRef = useRef<HTMLDivElement>(null);
  const [stageWidth, setStageWidth] = useState(560);
  const [sheetHeight, setSheetHeight] = useState(A4_LOGICAL_MIN_HEIGHT);

  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl || typeof ResizeObserver === 'undefined') return;
    const updateWidth = () => {
      const next = stageEl.clientWidth;
      if (next > 0) setStageWidth(next);
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(stageEl);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const sheetEl = sheetMeasureRef.current;
    if (!sheetEl || typeof ResizeObserver === 'undefined') return;
    const updateHeight = () => {
      const h = sheetEl.offsetHeight;
      if (h > 0) setSheetHeight(Math.max(A4_LOGICAL_MIN_HEIGHT, h));
    };
    updateHeight();
    const ro = new ResizeObserver(updateHeight);
    ro.observe(sheetEl);
    return () => ro.disconnect();
  }, [note]);

  const scale = Math.min(1, Math.max(0.32, stageWidth / A4_LOGICAL_WIDTH));
  const scaledW = Math.round(A4_LOGICAL_WIDTH * scale);
  const scaledH = Math.ceil(sheetHeight * scale);

  return (
    <div
      ref={stageRef}
      data-testid="sales-note-preview-stage"
      className="sales-note-scale-outer w-full flex justify-center overflow-hidden"
    >
      <div
        className="relative shrink-0 shadow-[0_6px_24px_rgba(17,17,17,0.08)] ring-1 ring-[#E5E5E5] rounded-[2px] bg-white overflow-hidden print:shadow-none print:ring-0 print:rounded-none"
        style={{ width: `${scaledW}px`, height: `${scaledH}px` }}
      >
        <div
          ref={sheetMeasureRef}
          className="sales-note-scale-inner origin-top-left"
          style={{
            width: `${A4_LOGICAL_WIDTH}px`,
            transform: `scale(${scale})`,
          }}
        >
          <SalesNoteDocument id="sales-note-printable" note={note} />
        </div>
      </div>
    </div>
  );
}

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
  const [expandedItemIds, setExpandedItemIds] = useState<Record<string, boolean>>({});
  const [mobileView, setMobileView] = useState<'editor' | 'preview'>('editor');
  const [exportingPdf, setExportingPdf] = useState(false);
  const [confirmingNewNote, setConfirmingNewNote] = useState(false);
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const clientContainerRef = useRef<HTMLDivElement>(null);
  const lastSyncedSharedCompanyRef = useRef<string>(
    JSON.stringify({
      profile: data.settings.salesNoteProfile || null,
      whatsapps: data.settings.whatsapps || [],
      website: data.settings.pdfDesign?.coverWebsite || '',
      logo: data.settings.logo || '',
    })
  );
  const prevDefaultSellerRef = useRef<string>(
    data.settings.salesNoteProfile?.defaultSeller || ''
  );
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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

  // Global keyboard shortcut: "/" or Ctrl+K focuses product search; Escape closes new-note confirmation
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && confirmingNewNote) {
        setConfirmingNewNote(false);
        return;
      }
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
  }, [activeSubTab, confirmingNewNote]);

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

  // Sync shared company profile & WhatsApp ONLY for new unsaved drafts (never mutates historical notes)
  useEffect(() => {
    const incomingJson = JSON.stringify({
      profile: data.settings.salesNoteProfile || null,
      whatsapps: data.settings.whatsapps || [],
      website: data.settings.pdfDesign?.coverWebsite || '',
      logo: data.settings.logo || '',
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

  // Keep localStorage fallback synced only for non-historical drafts
  useEffect(() => {
    if (!editingNoteId) {
      saveCompanyProfile(note.company);
    }
  }, [note.company, editingNoteId]);

  useEffect(() => {
    if (!editingNoteId) {
      saveCorrelative(note.series, note.correlative);
    }
  }, [note.series, note.correlative, editingNoteId]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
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

  const hasDraftInput = useMemo(() => {
    if (editingNoteId) return false;
    return (
      note.items.length > 0 ||
      note.client.name.trim().length > 0 ||
      note.client.docNumber.trim().length > 0 ||
      note.client.phone.trim().length > 0 ||
      note.notes.trim().length > 0
    );
  }, [
    editingNoteId,
    note.items.length,
    note.client.name,
    note.client.docNumber,
    note.client.phone,
    note.notes,
  ]);

  const needsNewNoteConfirmation = hasUnsavedChanges || hasDraftInput;

  useEffect(() => {
    if (!needsNewNoteConfirmation && confirmingNewNote) {
      setConfirmingNewNote(false);
    }
  }, [needsNewNoteConfirmation, confirmingNewNote]);

  const docNumber = formatCorrelative(note.series, note.correlative);

  /**
   * Builds the persisted correlative profile from current shared settings (NOT from a historical note's company),
   * guaranteeing that saving an edited historical note never overwrites global company config.
   */
  const buildCorrelativeProfilePayload = useCallback(
    (overrideCorrelative: number, overrideSeries?: string): SalesNoteProfile => {
      const currentDefaults = resolveSalesNoteDefaults(data.settings);
      return {
        companyName: currentDefaults.company.name.trim() || 'TECRUTA',
        ruc: currentDefaults.company.ruc.trim(),
        addressLine1: currentDefaults.company.addressLine1.trim(),
        addressLine2: currentDefaults.company.addressLine2.trim(),
        email: currentDefaults.company.email.trim(),
        phone: currentDefaults.company.phone.trim(),
        defaultSeller: currentDefaults.defaultSeller.trim(),
        series: (overrideSeries ?? currentDefaults.series).trim().toUpperCase() || 'NV01',
        correlative: Math.max(1, Math.floor(overrideCorrelative)),
      };
    },
    [data.settings]
  );

  function handleAddCatalogProduct(product: Product) {
    const existing = note.items.find((item) => item.productId === product.id);
    const targetItemId = existing ? existing.id : nextRowId('item');
    const nextQty = (addedQtyByProductId.get(product.id) || 0) + 1;
    const availableStock = Math.max(0, Number(product.stock) || 0);
    const exceedsStock = nextQty > availableStock;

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

    const skuLabel = (product.sku || '').toUpperCase() || 'SKU';
    if (exceedsStock) {
      onNotify(
        `Aviso de stock: ${skuLabel} · ${product.name} (×${nextQty} — disponible: ${availableStock})`,
        'error'
      );
    } else {
      onNotify(`Agregado: ${skuLabel} · ${product.name} (×${nextQty})`, 'success');
    }

    setHighlightedItemId(targetItemId);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => setHighlightedItemId(null), 1800);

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
      const updatedProfile = buildCorrelativeProfilePayload(
        nextAvailableCorr,
        isUpdate ? undefined : savedEntry.data.series
      );
      lastSyncedSharedCompanyRef.current = JSON.stringify({
        profile: updatedProfile,
        whatsapps: data.settings.whatsapps || [],
        website: data.settings.pdfDesign?.coverWebsite || '',
        logo: data.settings.logo || '',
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
    setConfirmingNewNote(false);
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
    const resolved = resolveSalesNoteDefaults(data.settings);
    const nextCorrelative = getNextCorrelativeForSeries(
      savedNotes,
      entry.data.series,
      1
    );
    const cloned = structuredClone(entry.data);
    cloned.company = resolved.company;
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
    setConfirmingNewNote(false);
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

  function executeNewNote() {
    const { issueDateTime, dueDate } = getLimaDateAndTime();
    const resolved = resolveSalesNoteDefaults(data.settings);
    const activeSeries = note.series || resolved.series;
    const nextCorrelative = getNextCorrelativeForSeries(savedNotes, activeSeries, 1);
    const nextProfile = buildCorrelativeProfilePayload(nextCorrelative, activeSeries);
    lastSyncedSharedCompanyRef.current = JSON.stringify({
      profile: nextProfile,
      whatsapps: data.settings.whatsapps || [],
      website: data.settings.pdfDesign?.coverWebsite || '',
      logo: data.settings.logo || '',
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
      seller: resolved.defaultSeller || prev.seller,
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
    setConfirmingNewNote(false);
    setHighlightedItemId(null);
    setQuery('');
    setDropdownOpen(false);
    setActiveSubTab('editor');
    setMobileView('editor');
    onNotify(`Nueva nota lista: ${formatCorrelative(activeSeries, nextCorrelative)}`, 'success');
  }

  function handleRequestNewNote() {
    if (needsNewNoteConfirmation) {
      setConfirmingNewNote(true);
      return;
    }
    executeNewNote();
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
    <div className="bg-[#F5F5F5] text-[#111111] -mx-4 sm:-mx-6 px-4 sm:px-6 py-5 rounded-2xl border border-[#E5E5E5] space-y-5 print:bg-white print:border-0 print:p-0 print:m-0">
      {/* Top Executive Monochrome Toolbar (Hidden when printing) */}
      <section className="no-print space-y-4 pb-4 border-b border-[#E5E5E5]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-display font-bold tracking-tight text-[#111111]">
              Nota de Venta
            </h1>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[#404040] mt-1">
              <span className="font-mono tabular-nums font-bold text-[#111111]">{docNumber}</span>
              <span aria-hidden="true" className="text-[#E5E5E5]">|</span>
              <span className="font-mono tabular-nums">
                {totals.totalUnits} {totals.totalUnits === 1 ? 'ud.' : 'uds.'}
              </span>
              <span aria-hidden="true" className="text-[#E5E5E5]">|</span>
              <span className="font-mono tabular-nums font-bold text-[#111111]">
                S/ {formatAmount(totals.grandTotal)}
              </span>
              <span aria-hidden="true" className="text-[#E5E5E5]">|</span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[#404040]">
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rounded-full ${
                    editingNoteId && !hasUnsavedChanges
                      ? 'bg-[#111111]'
                      : hasUnsavedChanges
                        ? 'border border-[#111111] bg-white'
                        : 'bg-[#404040]/40'
                  }`}
                />
                <span>
                  {editingNoteId
                    ? hasUnsavedChanges
                      ? 'Cambios sin guardar'
                      : 'Guardada'
                    : note.items.length > 0
                      ? 'Borrador sin guardar'
                      : 'Lista para emitir'}
                </span>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {confirmingNewNote ? (
              <div
                role="alertdialog"
                aria-label="Confirmar nueva nota"
                data-testid="new-note-confirm-bar"
                className="inline-flex flex-wrap items-center gap-2 min-h-9 px-3 py-1 bg-white border border-[#111111] rounded-lg text-xs"
              >
                <span className="font-semibold text-[#111111] whitespace-nowrap">
                  ¿Limpiar nota actual?
                </span>
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={executeNewNote}
                    className="h-7 px-2.5 text-[11px] font-semibold text-white bg-[#111111] hover:bg-[#404040] rounded-md transition-colors whitespace-nowrap"
                  >
                    Sí, nueva nota
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingNewNote(false)}
                    className="h-7 px-2.5 text-[11px] font-semibold text-[#404040] bg-[#F5F5F5] border border-[#E5E5E5] hover:border-[#111111] hover:text-[#111111] rounded-md transition-colors whitespace-nowrap"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleRequestNewNote}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-[#111111] bg-white border border-[#E5E5E5] hover:border-[#111111] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <FilePlus2 className="w-3.5 h-3.5 text-[#404040]" />
                <span>Nueva Nota</span>
              </button>
            )}

            {activeSubTab === 'editor' && (
              <>
                <button
                  type="button"
                  onClick={() => void persistCurrentNoteToServer()}
                  disabled={savingNote}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-[#111111] bg-white border border-[#E5E5E5] hover:border-[#111111] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Save className="w-3.5 h-3.5 text-[#111111]" />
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
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-[#111111] bg-white border border-[#E5E5E5] hover:border-[#111111] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Printer className="w-3.5 h-3.5 text-[#404040]" />
                  <span>Imprimir</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={exportingPdf}
                  className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold text-white bg-[#111111] hover:bg-[#404040] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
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
          <div className="w-full sm:w-auto inline-flex items-center gap-1 p-1 bg-white rounded-lg border border-[#E5E5E5]">
            <button
              type="button"
              role="tab"
              aria-selected={activeSubTab === 'editor'}
              onClick={() => setActiveSubTab('editor')}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap min-w-0 ${
                activeSubTab === 'editor'
                  ? 'bg-[#111111] text-white'
                  : 'text-[#404040] hover:text-[#111111] hover:bg-[#F5F5F5]'
              }`}
            >
              <Pencil className="w-3.5 h-3.5 shrink-0" />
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
              className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                activeSubTab === 'saved'
                  ? 'bg-[#111111] text-white'
                  : 'text-[#404040] hover:text-[#111111] hover:bg-[#F5F5F5]'
              }`}
            >
              <Archive className="w-3.5 h-3.5 shrink-0" />
              <span>Notas Guardadas</span>
              <span
                className={`ml-0.5 text-[11px] font-mono tabular-nums font-semibold ${
                  activeSubTab === 'saved' ? 'text-white/80' : 'text-[#404040]'
                }`}
              >
                {savedNotes.length}
              </span>
            </button>
          </div>

          {activeSubTab === 'editor' && (
            <div className="xl:hidden w-full sm:w-auto flex items-center gap-1 p-1 bg-white rounded-lg border border-[#E5E5E5]">
              <button
                type="button"
                onClick={() => setMobileView('editor')}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  mobileView === 'editor'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#404040] hover:text-[#111111]'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Formulario</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileView('preview')}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 py-1.5 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  mobileView === 'preview'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#404040] hover:text-[#111111]'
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
          className="no-print flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-white border border-[#111111]/25 border-l-2 border-l-[#111111] rounded-lg text-xs text-[#111111]"
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-bold uppercase tracking-wider text-[10px] text-[#404040]">
              Nota histórica en edición
            </span>
            <span aria-hidden="true" className="text-[#E5E5E5]">|</span>
            <span className="font-mono tabular-nums font-bold text-[#111111]">{docNumber}</span>
            {note.client.name.trim() && (
              <>
                <span aria-hidden="true" className="text-[#E5E5E5]">·</span>
                <span className="font-medium text-[#404040]">{note.client.name.trim()}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setActiveSubTab('saved')}
              className="text-xs font-semibold text-[#404040] hover:text-[#111111] underline underline-offset-2 whitespace-nowrap"
            >
              Ver historial
            </button>
            <button
              type="button"
              onClick={handleRequestNewNote}
              className="px-2.5 py-1 text-xs font-semibold text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] hover:border-[#111111] rounded-md whitespace-nowrap transition-colors"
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
          onCreateNewNote={handleRequestNewNote}
          onExportBackup={handleExportSavedNotes}
          onImportBackupFile={handleImportSavedNotesFile}
        />
      ) : (
        /* Main Split Workspace: Left Minimalist Editor (6 cols) + Right True-Scale A4 Preview (6 cols) */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: Structured Monochrome Editor */}
          <div
            className={`no-print xl:col-span-6 space-y-4 ${
              mobileView === 'preview' ? 'hidden xl:block' : 'block'
            }`}
          >
            {/* 1. PRODUCTOS */}
            <section className="bg-white border border-[#E5E5E5] rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E5E5]">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-md bg-[#111111] text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                    01
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-[#111111] leading-tight">Productos</h2>
                    <p className="text-[11px] text-[#404040]">
                      Busca por SKU, nombre o marca y ajusta cantidades o descuentos
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAddDeliveryItem}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#404040] bg-[#F5F5F5] border border-[#E5E5E5] hover:border-[#111111] hover:text-[#111111] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Truck className="w-3.5 h-3.5" />
                    <span>+ Delivery</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAddManualItem}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#111111] bg-white border border-[#111111]/30 hover:border-[#111111] hover:bg-[#F5F5F5] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Ítem manual</span>
                  </button>
                </div>
              </div>

              {/* Search Combobox */}
              <div ref={searchContainerRef} className="relative">
                <div className="relative">
                  <Search
                    aria-hidden="true"
                    className="w-4 h-4 text-[#404040] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
                        ? 'Buscar otro producto por SKU, marca o nombre… (atajo: /)'
                        : 'Buscar por código SKU (ej. CM496, BV24) o nombre del producto…'
                    }
                    className="w-full h-10 pl-10 pr-10 text-xs sm:text-[13px] bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg text-[#111111] placeholder:text-[#404040]/55 focus:bg-white focus:outline-none focus:border-[#111111] transition-colors"
                  />
                  {dropdownOpen || query ? (
                    <button
                      type="button"
                      aria-label="Cerrar lista de productos"
                      onClick={() => {
                        setQuery('');
                        setDropdownOpen(false);
                        searchInputRef.current?.blur();
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#404040] hover:text-[#111111] rounded-md transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  ) : (
                    <kbd
                      aria-hidden="true"
                      className="hidden sm:inline-block absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-[#404040] bg-white border border-[#E5E5E5] rounded"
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
                    className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-white border border-[#111111]/20 rounded-xl shadow-[0_12px_32px_rgba(17,17,17,0.12)] max-h-80 overflow-y-auto divide-y divide-[#E5E5E5]"
                  >
                    {searchResults.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-[#404040]">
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
                            className={`w-full text-left px-3.5 py-2.5 flex items-center gap-3 transition-colors ${
                              active ? 'bg-[#F5F5F5]' : 'bg-white hover:bg-[#F5F5F5]/70'
                            }`}
                          >
                            <div className="w-10 h-10 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] overflow-hidden shrink-0 flex items-center justify-center">
                              <ProductThumb src={imageSource(product)} />
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#404040]">
                                <span className="font-mono font-bold text-[#111111]">
                                  {product.sku || 'SIN-SKU'}
                                </span>
                                <span aria-hidden="true" className="text-[#E5E5E5]">|</span>
                                <span className="font-medium uppercase">{brandName}</span>
                                <span aria-hidden="true" className="text-[#E5E5E5]">|</span>
                                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                  <span
                                    aria-hidden="true"
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      product.stock > 0
                                        ? 'bg-[#111111]'
                                        : 'border border-[#404040] bg-white'
                                    }`}
                                  />
                                  <span>{product.stock > 0 ? `Stock ${product.stock}` : 'Agotado'}</span>
                                </span>
                                {existingQty > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#111111] text-white text-[10px] font-mono font-semibold">
                                    En nota ×{existingQty}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs font-semibold text-[#111111] truncate mt-0.5">
                                {product.name}
                              </p>
                            </div>

                            <div className="shrink-0 text-right pl-2">
                              <p className="text-xs font-mono tabular-nums font-bold text-[#111111]">
                                {money(product.price)}
                              </p>
                              <span className="text-[11px] font-semibold text-[#404040]">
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

              {/* Organized Products Table/List */}
              {note.items.length === 0 ? (
                <div className="border border-[#E5E5E5] rounded-lg py-8 px-4 text-center space-y-1.5 bg-[#F5F5F5]/60">
                  <p className="text-xs font-semibold text-[#111111]">
                    Sin productos agregados todavía
                  </p>
                  <p className="text-xs text-[#404040] max-w-sm mx-auto">
                    Usa el buscador superior para añadir productos del catálogo o agrega un ítem manual.
                  </p>
                </div>
              ) : (
                <div className="border border-[#E5E5E5] rounded-lg overflow-hidden">
                  {/* Table Column Header Strip */}
                  <div className="hidden sm:grid sm:grid-cols-12 gap-2 px-3.5 py-2 bg-[#F5F5F5] border-b border-[#E5E5E5] text-[10px] font-bold uppercase tracking-[0.06em] text-[#404040]">
                    <span className="col-span-3">Cant.</span>
                    <span className="col-span-3 text-right">P. Unit (S/)</span>
                    <span className="col-span-3 text-right">Descuento</span>
                    <span className="col-span-3 text-right">Importe</span>
                  </div>

                  <div className="divide-y divide-[#E5E5E5] bg-white">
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
                          className={`px-3.5 py-3 space-y-2.5 transition-colors duration-200 ${
                            isJustAdded ? 'bg-[#F5F5F5]' : 'bg-white'
                          }`}
                        >
                          {/* Top Row: SKU / Brand / Stock + Full Non-overlapping Description + Actions */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#404040]">
                                <span className="font-mono font-bold text-[#111111]">
                                  {item.sku || 'MANUAL'}
                                </span>
                                <span aria-hidden="true" className="text-[#E5E5E5]">|</span>
                                <span className="uppercase">{item.brand || 'TECRUTA'}</span>
                                <span aria-hidden="true" className="text-[#E5E5E5]">|</span>
                                <span className="font-mono uppercase text-[10px]">
                                  {item.unit || 'NIU'}
                                </span>
                                {availableStock !== null && (
                                  <>
                                    <span aria-hidden="true" className="text-[#E5E5E5]">|</span>
                                    <span
                                      className={`font-mono tabular-nums ${
                                        exceedsStock ? 'font-bold text-[#111111]' : 'text-[#404040]'
                                      }`}
                                    >
                                      Stock: {availableStock}
                                    </span>
                                  </>
                                )}
                              </div>
                              <p className="text-xs font-semibold text-[#111111] leading-snug mt-0.5 break-words">
                                {item.description || 'Producto sin descripción'}
                              </p>
                              {exceedsStock && (
                                <div
                                  role="alert"
                                  data-testid={`stock-warning-${item.id}`}
                                  className="mt-1.5 inline-flex items-center gap-1.5 px-2 py-1 rounded bg-[#F5F5F5] border border-[#111111]/40 text-[11px] font-semibold text-[#111111]"
                                >
                                  <AlertTriangle className="w-3.5 h-3.5 text-[#111111] shrink-0" />
                                  <span>
                                    {availableStock === 0
                                      ? `Sin stock disponible en catálogo (en nota: ${totalQtyForProduct})`
                                      : `Supera stock disponible (stock: ${availableStock} · en nota: ${totalQtyForProduct})`}
                                  </span>
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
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
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap ${
                                  isExpanded
                                    ? 'bg-[#111111] text-white border-[#111111]'
                                    : 'bg-[#F5F5F5] text-[#404040] border-[#E5E5E5] hover:border-[#111111] hover:text-[#111111] hover:bg-white'
                                }`}
                              >
                                <SlidersHorizontal className="w-3 h-3 shrink-0" />
                                <span>Detalles</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveItem(item.id)}
                                aria-label={`Quitar ${item.description || 'producto'}`}
                                className="p-1.5 text-[#404040] hover:text-[#111111] hover:bg-[#F5F5F5] rounded-md transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Aligned Numeric Controls Grid */}
                          <div className="grid grid-cols-12 gap-2.5 items-end">
                            {/* Quantity */}
                            <div className="col-span-4 sm:col-span-3 space-y-1">
                              <span className="sm:hidden block text-[10px] font-bold uppercase text-[#404040]">
                                Cant.
                              </span>
                              <div className="flex items-center h-8 border border-[#E5E5E5] rounded-lg bg-[#F5F5F5] overflow-hidden focus-within:border-[#111111] focus-within:bg-white transition-colors">
                                <button
                                  type="button"
                                  aria-label={`Disminuir cantidad de ${item.description || 'producto'}`}
                                  onClick={() =>
                                    handleUpdateItem(item.id, {
                                      quantity: Math.max(1, item.quantity - 1),
                                    })
                                  }
                                  className="px-2 h-full text-[#404040] hover:bg-[#E5E5E5]/70 hover:text-[#111111] transition-colors"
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
                                  className="w-full min-w-0 h-full text-center text-xs font-mono tabular-nums font-bold text-[#111111] bg-transparent focus:outline-none"
                                />
                                <button
                                  type="button"
                                  aria-label={`Aumentar cantidad de ${item.description || 'producto'}`}
                                  onClick={() =>
                                    handleUpdateItem(item.id, { quantity: item.quantity + 1 })
                                  }
                                  className="px-2 h-full text-[#404040] hover:bg-[#E5E5E5]/70 hover:text-[#111111] transition-colors"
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
                                  className="sm:hidden text-[10px] font-bold uppercase text-[#404040]"
                                >
                                  P. Unit
                                </label>
                                {priceWasEdited && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateItem(item.id, { unitPrice: item.catalogPrice })
                                    }
                                    title={`Restaurar precio catálogo S/ ${formatAmount(item.catalogPrice)}`}
                                    aria-label={`Restaurar precio catálogo de ${item.description || 'producto'}`}
                                    className="ml-auto text-[10px] font-mono font-semibold text-[#404040] hover:text-[#111111] underline inline-flex items-center gap-0.5"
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
                                className="w-full h-8 px-2.5 text-xs font-mono tabular-nums font-semibold text-right text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg focus:bg-white focus:outline-none focus:border-[#111111] transition-colors"
                              />
                            </div>

                            {/* Discount (S/ or %) */}
                            <div className="col-span-4 sm:col-span-3 space-y-1">
                              <label
                                htmlFor={`dto-${item.id}`}
                                className="sm:hidden block text-[10px] font-bold uppercase text-[#404040]"
                              >
                                Descuento
                              </label>
                              <div className="flex items-stretch h-8 border border-[#E5E5E5] rounded-lg bg-[#F5F5F5] overflow-hidden focus-within:bg-white focus-within:border-[#111111] transition-colors">
                                <SmartNumberInput
                                  id={`dto-${item.id}`}
                                  value={item.discountValue}
                                  min={0}
                                  max={item.discountMode === 'percent' ? 100 : computed.gross}
                                  ariaLabel={`Descuento de ${item.description || 'producto'}`}
                                  onValueChange={(next) =>
                                    handleUpdateItem(item.id, { discountValue: next })
                                  }
                                  className="w-full min-w-0 px-2 text-xs font-mono tabular-nums text-right text-[#111111] bg-transparent focus:outline-none"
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
                                  className="px-2 text-[11px] font-mono font-bold bg-white text-[#111111] hover:bg-[#111111] hover:text-white border-l border-[#E5E5E5] transition-colors shrink-0"
                                >
                                  {item.discountMode === 'amount' ? 'S/' : '%'}
                                </button>
                              </div>
                            </div>

                            {/* Aligned Line Total */}
                            <div className="col-span-12 sm:col-span-3 flex sm:flex-col items-center sm:items-end justify-between sm:justify-center h-8 pt-1 sm:pt-0">
                              <span className="text-[10px] font-mono tabular-nums text-[#404040]">
                                {computed.discountAmount > 0
                                  ? `Dto. -S/ ${formatAmount(computed.discountAmount)}`
                                  : 'Importe'}
                              </span>
                              <span className="text-xs sm:text-[13px] font-mono tabular-nums font-bold text-[#111111]">
                                S/ {formatAmount(computed.lineTotal)}
                              </span>
                            </div>
                          </div>

                          {/* Expandable Full Line Fields */}
                          {isExpanded && (
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-3 border-t border-[#E5E5E5]">
                              <label className="sm:col-span-4 space-y-1">
                                <span className="text-[11px] font-semibold text-[#404040]">
                                  Código (SKU)
                                </span>
                                <input
                                  type="text"
                                  value={item.sku}
                                  onChange={(e) => handleUpdateItem(item.id, { sku: e.target.value })}
                                  className="w-full h-8 px-2.5 text-xs font-mono text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-md focus:bg-white focus:outline-none focus:border-[#111111]"
                                />
                              </label>

                              <label className="sm:col-span-3 space-y-1">
                                <span className="text-[11px] font-semibold text-[#404040]">
                                  Unidad
                                </span>
                                <select
                                  value={item.unit}
                                  onChange={(e) => handleUpdateItem(item.id, { unit: e.target.value })}
                                  className="w-full h-8 px-2.5 text-xs text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-md focus:bg-white focus:outline-none focus:border-[#111111]"
                                >
                                  {DEFAULT_UNITS.map((u) => (
                                    <option key={u} value={u}>
                                      {u}
                                    </option>
                                  ))}
                                </select>
                              </label>

                              <label className="sm:col-span-5 space-y-1">
                                <span className="text-[11px] font-semibold text-[#404040]">
                                  Modelo
                                </span>
                                <input
                                  type="text"
                                  value={item.model}
                                  onChange={(e) => handleUpdateItem(item.id, { model: e.target.value })}
                                  className="w-full h-8 px-2.5 text-xs font-mono text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-md focus:bg-white focus:outline-none focus:border-[#111111]"
                                />
                              </label>

                              <label className="sm:col-span-8 space-y-1">
                                <span className="text-[11px] font-semibold text-[#404040]">
                                  Descripción en la Nota
                                </span>
                                <input
                                  type="text"
                                  value={item.description}
                                  onChange={(e) =>
                                    handleUpdateItem(item.id, { description: e.target.value })
                                  }
                                  className="w-full h-8 px-2.5 text-xs text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-md focus:bg-white focus:outline-none focus:border-[#111111]"
                                />
                              </label>

                              <label className="sm:col-span-4 space-y-1">
                                <span className="text-[11px] font-semibold text-[#404040]">Marca</span>
                                <input
                                  type="text"
                                  value={item.brand}
                                  onChange={(e) => handleUpdateItem(item.id, { brand: e.target.value })}
                                  className="w-full h-8 px-2.5 text-xs text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-md focus:bg-white focus:outline-none focus:border-[#111111]"
                                />
                              </label>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Products Summary Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg text-xs">
                <div className="flex items-center gap-3">
                  <span className="font-mono tabular-nums font-semibold text-[#404040]">
                    Productos: <strong className="text-[#111111]">{totals.totalUnits}</strong>
                  </span>
                  {totals.totalDiscount > 0 && (
                    <>
                      <span aria-hidden="true" className="text-[#E5E5E5]">|</span>
                      <span className="font-mono tabular-nums text-[#404040]">
                        Subtotal: S/ {formatAmount(totals.subtotalGross)}
                      </span>
                    </>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3.5">
                  {totals.totalDiscount > 0 && (
                    <span className="font-mono tabular-nums font-semibold text-[#404040]">
                      Dto. -S/ {formatAmount(totals.totalDiscount)}
                    </span>
                  )}
                  <span className="text-sm font-mono tabular-nums font-extrabold text-[#111111]">
                    TOTAL: S/ {formatAmount(totals.grandTotal)}
                  </span>
                </div>
              </div>
            </section>

            {/* 2. CLIENTE Y ESTADO */}
            <section className="bg-white border border-[#E5E5E5] rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E5E5]">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-md bg-[#111111] text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                    02
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-[#111111] leading-tight">
                      Cliente y estado
                    </h2>
                    <p className="text-[11px] text-[#404040]">
                      Datos del comprador, numeración correlativa, fechas y estado de venta
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setNote((prev) => ({
                      ...prev,
                      client: { ...prev.client, name: 'CLIENTES VARIOS' },
                    }))
                  }
                  className="px-2.5 py-1 text-xs font-semibold text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] hover:border-[#111111] rounded-md transition-colors whitespace-nowrap"
                >
                  Usar Clientes Varios
                </button>
              </div>

              {/* Client Primary Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div ref={clientContainerRef} className="sm:col-span-6 space-y-1 relative">
                  <label
                    htmlFor="sales-note-client-name"
                    className="block text-[11px] font-semibold uppercase tracking-[0.04em] text-[#404040]"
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
                    placeholder="Nombre completo o razón social"
                    className="w-full h-9 px-3 text-xs font-medium text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg placeholder:text-[#404040]/50 focus:bg-white focus:outline-none focus:border-[#111111] transition-colors"
                  />

                  {clientDropdownOpen && clientSuggestions.length > 0 && (
                    <div
                      role="listbox"
                      aria-label="Clientes frecuentes guardados"
                      className="absolute left-0 right-0 top-full mt-1 z-20 bg-white border border-[#111111]/20 rounded-lg shadow-lg divide-y divide-[#E5E5E5] max-h-52 overflow-y-auto"
                    >
                      <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#404040] bg-[#F5F5F5]">
                        Clientes recientes
                      </div>
                      {clientSuggestions.map((client) => (
                        <button
                          key={client.name}
                          type="button"
                          onClick={() => handleApplyClientSuggestion(client)}
                          className="w-full text-left px-3 py-2 hover:bg-[#F5F5F5] transition-colors flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#111111] truncate flex items-center gap-1.5">
                              <UserCheck className="w-3.5 h-3.5 text-[#404040] shrink-0" />
                              <span className="truncate">{client.name}</span>
                            </p>
                            {(client.docNumber || client.phone) && (
                              <p className="text-[11px] font-mono text-[#404040] truncate mt-0.5">
                                {[client.docNumber, client.phone].filter(Boolean).join(' · ')}
                              </p>
                            )}
                          </div>
                          <span className="text-[10px] font-mono text-[#404040] shrink-0">
                            {client.notesCount} {client.notesCount === 1 ? 'nota' : 'notas'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <label className="sm:col-span-3 space-y-1">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.04em] text-[#404040]">
                    DNI / RUC
                  </span>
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
                    className="w-full h-9 px-3 text-xs font-mono tabular-nums text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg placeholder:text-[#404040]/50 focus:bg-white focus:outline-none focus:border-[#111111] transition-colors"
                  />
                </label>

                <label className="sm:col-span-3 space-y-1">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.04em] text-[#404040]">
                    Teléfono
                  </span>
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
                    className="w-full h-9 px-3 text-xs font-mono tabular-nums text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg placeholder:text-[#404040]/50 focus:bg-white focus:outline-none focus:border-[#111111] transition-colors"
                  />
                </label>

                <label className="sm:col-span-12 space-y-1">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.04em] text-[#404040]">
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
                    className="w-full h-9 px-3 text-xs text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg placeholder:text-[#404040]/50 focus:bg-white focus:outline-none focus:border-[#111111] transition-colors"
                  />
                </label>
              </div>

              {/* Numeración, Fechas y Vendedor */}
              <div className="pt-3 border-t border-[#E5E5E5] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#404040]">
                    Numeración, fechas y vendedor
                  </span>
                  <button
                    type="button"
                    onClick={handleRefreshTimestamp}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#404040] hover:text-[#111111] transition-colors"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Actualizar hora</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <label className="sm:col-span-3 space-y-1">
                    <span className="block text-[11px] font-medium text-[#404040]">Serie</span>
                    <input
                      type="text"
                      value={note.series}
                      onChange={(e) => setNote((prev) => ({ ...prev, series: e.target.value }))}
                      className="w-full h-9 px-3 text-xs font-mono uppercase font-semibold text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg focus:bg-white focus:outline-none focus:border-[#111111] transition-colors"
                    />
                  </label>

                  <label className="sm:col-span-4 space-y-1">
                    <span className="block text-[11px] font-medium text-[#404040]">
                      Correlativo
                    </span>
                    <SmartNumberInput
                      value={note.correlative}
                      min={1}
                      max={99_999_999}
                      integer
                      ariaLabel="Número correlativo"
                      onValueChange={(next) => setNote((prev) => ({ ...prev, correlative: next }))}
                      className="w-full h-9 px-3 text-xs font-mono tabular-nums font-semibold text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg focus:bg-white focus:outline-none focus:border-[#111111] transition-colors"
                    />
                  </label>

                  <label className="sm:col-span-5 space-y-1">
                    <span className="block text-[11px] font-medium text-[#404040]">Vendedor</span>
                    <input
                      type="text"
                      value={note.seller}
                      onChange={(e) => setNote((prev) => ({ ...prev, seller: e.target.value }))}
                      placeholder="Nombre del vendedor"
                      className="w-full h-9 px-3 text-xs text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg placeholder:text-[#404040]/50 focus:bg-white focus:outline-none focus:border-[#111111] transition-colors"
                    />
                  </label>

                  <label className="sm:col-span-7 space-y-1">
                    <span className="block text-[11px] font-medium text-[#404040]">
                      Fecha de emisión
                    </span>
                    <input
                      id="sales-note-issue-dt"
                      type="text"
                      value={note.issueDateTime}
                      onChange={(e) =>
                        setNote((prev) => ({ ...prev, issueDateTime: e.target.value }))
                      }
                      className="w-full h-9 px-3 text-xs font-mono tabular-nums text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg focus:bg-white focus:outline-none focus:border-[#111111] transition-colors"
                    />
                  </label>

                  <label className="sm:col-span-5 space-y-1">
                    <span className="block text-[11px] font-medium text-[#404040]">
                      Vencimiento
                    </span>
                    <input
                      type="date"
                      value={note.dueDate}
                      onChange={(e) => setNote((prev) => ({ ...prev, dueDate: e.target.value }))}
                      className="w-full h-9 px-3 text-xs font-mono tabular-nums text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg focus:bg-white focus:outline-none focus:border-[#111111] transition-colors"
                    />
                  </label>
                </div>
              </div>

              {/* Discreet Monochrome Status Selector */}
              <div className="pt-3 border-t border-[#E5E5E5] space-y-2">
                <span className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#404040]">
                  Estado de la venta
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
                        className={`inline-flex items-center justify-center gap-2 py-2 px-2.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-white text-[#404040] border-[#E5E5E5] hover:border-[#111111] hover:text-[#111111]'
                        } ${st === 'ANULADO' && active ? 'line-through' : ''}`}
                      >
                        <StatusIndicatorDot status={st} active={active} />
                        <span>{st}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 3. PAGO Y OBSERVACIONES */}
            <section className="bg-white border border-[#E5E5E5] rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E5E5]">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-md bg-[#111111] text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                    03
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-[#111111] leading-tight">
                      Pago y observaciones
                    </h2>
                    <p className="text-[11px] text-[#404040]">
                      Condición, métodos de pago, referencias, saldo y notas adicionales
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleAddPaymentLine}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] hover:border-[#111111] rounded-lg transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Dividir pago</span>
                </button>
              </div>

              {/* Single-Payment 1-Click Method Selector (hidden when split into multiple lines) */}
              {effectivePayments.length <= 1 && (
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.04em] text-[#404040]">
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
                          className={`py-2 px-2.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[#111111] text-white border-[#111111]'
                              : 'bg-white text-[#404040] border-[#E5E5E5] hover:border-[#111111] hover:text-[#111111]'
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
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-4 space-y-1.5">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.04em] text-[#404040]">
                    Condición de pago
                  </span>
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
                          className={`py-2 px-3 text-xs font-semibold rounded-lg border text-center sm:text-left transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[#111111] text-white border-[#111111]'
                              : 'bg-white text-[#404040] border-[#E5E5E5] hover:border-[#111111] hover:text-[#111111]'
                          }`}
                        >
                          {cond}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="sm:col-span-8 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#404040]">
                      {effectivePayments.length > 1
                        ? `Pagos divididos (${effectivePayments.length})`
                        : `Monto recibido (${activePaymentMethod})`}
                    </span>
                    {!note.autoSyncSinglePayment && (
                      <button
                        type="button"
                        onClick={handleSyncPaymentToTotal}
                        className="text-[11px] font-semibold text-[#111111] underline underline-offset-2 whitespace-nowrap"
                      >
                        Igualar al total
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {effectivePayments.map((payment, idx) => (
                      <div
                        key={payment.id}
                        className="p-2.5 bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg space-y-2"
                      >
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
                              className="flex-1 min-w-0 h-8 px-2.5 text-xs font-semibold text-[#111111] bg-white border border-[#E5E5E5] rounded-md focus:outline-none focus:border-[#111111]"
                            >
                              {PAYMENT_METHODS.map((m) => (
                                <option key={m} value={m}>
                                  {m}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="h-8 px-2.5 inline-flex items-center text-xs font-mono font-bold text-[#404040] bg-white border border-[#E5E5E5] rounded-md shrink-0">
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
                            } h-8 px-2.5 text-xs font-mono tabular-nums font-bold text-right text-[#111111] bg-white border border-[#E5E5E5] rounded-md focus:outline-none focus:border-[#111111]`}
                          />

                          {effectivePayments.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemovePaymentLine(payment.id)}
                              aria-label={`Eliminar pago ${idx + 1}`}
                              className="p-1.5 text-[#404040] hover:text-[#111111] hover:bg-white rounded-md shrink-0 transition-colors"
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
                          className="w-full h-7 px-2.5 text-[11px] text-[#111111] bg-white border border-[#E5E5E5] rounded-md placeholder:text-[#404040]/50 focus:outline-none focus:border-[#111111]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Highlighted Received Total & Pending Balance Reconciliation Bar */}
              <div className="grid grid-cols-2 gap-2.5 p-3 bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg">
                <div className="space-y-0.5">
                  <span className="block text-[10px] font-bold uppercase tracking-[0.06em] text-[#404040]">
                    Total recibido
                  </span>
                  <p className="text-sm font-mono tabular-nums font-extrabold text-[#111111]">
                    S/ {formatAmount(totals.totalPaid)}
                  </p>
                </div>

                <div className="space-y-0.5 text-right border-l border-[#E5E5E5] pl-3">
                  <span className="block text-[10px] font-bold uppercase tracking-[0.06em] text-[#404040]">
                    {reconciliation.state === 'due' && !note.autoSyncSinglePayment
                      ? 'Saldo pendiente'
                      : reconciliation.state === 'change' && !note.autoSyncSinglePayment
                        ? 'Vuelto'
                        : 'Saldo pendiente'}
                  </span>
                  <p
                    className={`text-sm font-mono tabular-nums font-extrabold ${
                      reconciliation.state === 'due' && !note.autoSyncSinglePayment
                        ? 'text-[#111111]'
                        : 'text-[#404040]'
                    }`}
                  >
                    {reconciliation.state === 'due' && !note.autoSyncSinglePayment
                      ? `S/ ${formatAmount(reconciliation.balanceDue)}`
                      : reconciliation.state === 'change' && !note.autoSyncSinglePayment
                        ? `S/ ${formatAmount(reconciliation.changeAmount)}`
                        : 'S/ 0.00'}
                  </p>
                </div>

                {!note.autoSyncSinglePayment &&
                  totals.grandTotal > 0 &&
                  reconciliation.state === 'due' && (
                    <div className="col-span-2 pt-2 mt-0.5 border-t border-[#E5E5E5] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#111111]">
                      <span>
                        {note.client.status === 'PARCIAL'
                          ? 'Estado ajustado automáticamente a PARCIAL por saldo pendiente.'
                          : note.client.status === 'CANCELADO'
                            ? 'Existe saldo pendiente con estado CANCELADO.'
                            : 'Queda saldo pendiente por cobrar.'}
                      </span>
                      <div className="flex items-center gap-3">
                        {note.client.status === 'CANCELADO' && (
                          <button
                            type="button"
                            onClick={() =>
                              setNote((prev) => ({
                                ...prev,
                                client: { ...prev.client, status: 'PARCIAL' },
                              }))
                            }
                            className="font-bold underline underline-offset-2 whitespace-nowrap"
                          >
                            Cambiar a PARCIAL
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleSyncPaymentToTotal}
                          className="font-bold underline underline-offset-2 whitespace-nowrap"
                        >
                          Completar saldo
                        </button>
                      </div>
                    </div>
                  )}
              </div>

              {/* Optional IGV (18%) Breakdown Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5]">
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
                    className="w-4 h-4 rounded border-[#404040] accent-[#111111]"
                  />
                  <span className="text-xs font-semibold text-[#111111]">
                    Mostrar desglose de IGV (18%)
                  </span>
                </label>
                {igvPreview ? (
                  <span className="text-[11px] font-mono tabular-nums text-[#404040]">
                    Op. Gravada:{' '}
                    <strong className="text-[#111111]">
                      S/ {formatAmount(igvPreview.taxableBase)}
                    </strong>{' '}
                    · IGV:{' '}
                    <strong className="text-[#111111]">
                      S/ {formatAmount(igvPreview.igvAmount)}
                    </strong>
                  </span>
                ) : (
                  <span className="text-[11px] text-[#404040]">
                    Opcional en vista A4 y PDF
                  </span>
                )}
              </div>

              {/* Observations */}
              <label className="block space-y-1.5">
                <span className="block text-[11px] font-semibold uppercase tracking-[0.04em] text-[#404040]">
                  Observaciones / Entrega (opcional)
                </span>
                <textarea
                  rows={2}
                  value={note.notes}
                  onChange={(e) => setNote((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder="Ej. Entrega en estación del tren / Garantía directa TecRuta…"
                  className="w-full px-3 py-2 text-xs text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg placeholder:text-[#404040]/50 focus:bg-white focus:outline-none focus:border-[#111111] transition-colors"
                />
              </label>
            </section>
          </div>

          {/* RIGHT COLUMN: Sticky True-Scale Live A4 Preview & Print Target */}
          <div
            className={`sales-note-print-container xl:col-span-6 xl:sticky xl:top-20 ${
              mobileView === 'editor' ? 'hidden xl:block' : 'block'
            }`}
          >
            <div className="no-print flex items-center justify-between gap-2 mb-2.5 px-0.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#111111]">
                  Vista previa A4
                </span>
                <span className="text-[10px] font-mono text-[#404040] px-1.5 py-0.5 bg-white border border-[#E5E5E5] rounded">
                  210 × 297 mm
                </span>
              </div>
              <span className="text-[11px] text-[#404040]">
                Idéntica al PDF descargado
              </span>
            </div>

            <div className="bg-[#EBEBEB]/75 border border-[#E5E5E5] rounded-xl p-3 sm:p-4 print:p-0 print:bg-transparent print:border-0 print:rounded-none">
              <ScaledA4Preview note={note} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
