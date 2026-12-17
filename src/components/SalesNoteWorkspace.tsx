import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  Download,
  RotateCcw,
  SlidersHorizontal,
  FilePlus2,
  Eye,
  Pencil,
  Save,
  X,
  Archive,
  Truck,
  UserCheck,
  Package,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Ban,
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
  clampItemDiscount,
  computeAutoSaleNoteStatus,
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
  findFirstUnnamedItem,
  formatAmount,
  formatCorrelative,
  formatDuplicateNoteNumberMessage,
  formatNoteDateDisplay,
  formatSaleNoteStatusLabel,
  getLimaDateAndTime,
  getNextCorrelativeForSeries,
  loadCachedSavedNotes,
  mergeImportedSavedNotes,
  parseImportedSalesNotes,
  resolveEffectivePayments,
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
    return <Package className="w-4 h-4 text-[#6B6B6B]/60" />;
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
 * Controlled numeric input that eliminates the "sticky zero" issue:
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
              const clamped = Math.min(
                max,
                Math.max(0, integer ? Math.floor(parsed) : round2(parsed))
              );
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

const A4_LOGICAL_WIDTH = 794;
const A4_LOGICAL_MIN_HEIGHT = 1123;

/**
 * Scales the full 794px-wide A4 document (1 page or multi-page) proportionally to fit
 * the available column width with zero horizontal scrolling, centered cleanly.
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
        className="relative shrink-0 shadow-[0_4px_20px_rgba(43,43,43,0.08)] ring-1 ring-[#DDDDDD] rounded-[2px] bg-[#F3F3F3] overflow-hidden print:shadow-none print:ring-0 print:rounded-none"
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
  const [clientMoreOpen, setClientMoreOpen] = useState(false);
  const [paymentMoreOpen, setPaymentMoreOpen] = useState(false);
  const [confirmingAnnul, setConfirmingAnnul] = useState(false);
  const [mobileView, setMobileView] = useState<'editor' | 'preview'>('editor');
  const [exportingPdf, setExportingPdf] = useState(false);
  const [confirmingNewNote, setConfirmingNewNote] = useState(false);
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);
  const [unnamedItemIds, setUnnamedItemIds] = useState<Record<string, boolean>>({});

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const clientContainerRef = useRef<HTMLDivElement>(null);
  const itemNameInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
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
  const lastPersistConflictRef = useRef<string>('');

  useEffect(() => {
    editingNoteIdRef.current = editingNoteId;
  }, [editingNoteId]);

  // Global keyboard shortcut: "/" or Ctrl+K focuses product search; Escape closes inline confirmations
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (confirmingNewNote) {
          setConfirmingNewNote(false);
          return;
        }
        if (confirmingAnnul) {
          setConfirmingAnnul(false);
          return;
        }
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
  }, [activeSubTab, confirmingNewNote, confirmingAnnul]);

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

  const applyAutoStatus = useCallback(
    (nextNote: SaleNoteDocumentData): SaleNoteDocumentData => {
      const nextTotals = computeNoteTotals(
        nextNote.items,
        nextNote.payments,
        nextNote.autoSyncSinglePayment
      );
      const nextStatus = computeAutoSaleNoteStatus(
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
  const statusDisplayLabel = formatSaleNoteStatusLabel(note.client.status);
  const isAnnulled = note.client.status === 'ANULADO';

  /**
   * Builds the persisted correlative profile from current shared settings (NOT from a historical note's company),
   * preserving optional Yape/Plin, bank accounts, and warranty text cleanly.
   */
  const buildCorrelativeProfilePayload = useCallback(
    (overrideCorrelative: number, overrideSeries?: string): SalesNoteProfile => {
      const currentDefaults = resolveSalesNoteDefaults(data.settings);
      return {
        companyName: currentDefaults.company.name.trim() || 'TECRUTA',
        tagline: (currentDefaults.company.tagline || '').trim(),
        ruc: currentDefaults.company.ruc.trim(),
        addressLine1: currentDefaults.company.addressLine1.trim(),
        addressLine2: currentDefaults.company.addressLine2.trim(),
        email: currentDefaults.company.email.trim(),
        phone: currentDefaults.company.phone.trim(),
        defaultSeller: currentDefaults.defaultSeller.trim(),
        series: (overrideSeries ?? currentDefaults.series).trim().toUpperCase() || 'NV01',
        correlative: Math.max(1, Math.floor(overrideCorrelative)),
        yapePlin: (currentDefaults.company.yapePlin || '').trim(),
        bankAccounts: (currentDefaults.company.bankAccounts || '').trim(),
        warrantyText: (currentDefaults.company.warrantyText || '').trim(),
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
      return applyAutoStatus({ ...prev, items: nextItems });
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
    highlightTimerRef.current = setTimeout(() => setHighlightedItemId(null), 1600);

    setQuery('');
    setDropdownOpen(false);
    searchInputRef.current?.blur();
  }

  function handleAddManualItem() {
    const blank = createBlankManualItem(nextRowId('manual'));
    setNote((prev) => applyAutoStatus({ ...prev, items: [...prev.items, blank] }));
    setHighlightedItemId(blank.id);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => setHighlightedItemId(null), 1600);
  }

  function handleAddDeliveryItem() {
    const existing = note.items.find((item) => item.sku === 'ENVIO');
    if (existing) {
      setHighlightedItemId(existing.id);
      onNotify('Ya existe una fila de Delivery en esta nota. Puedes ajustar su precio.', 'success');
      return;
    }
    const delivery = createDeliveryItem(nextRowId('delivery'), 10);
    setNote((prev) => applyAutoStatus({ ...prev, items: [...prev.items, delivery] }));
    setHighlightedItemId(delivery.id);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => setHighlightedItemId(null), 1600);
  }

  function handleUpdateItem(id: string, patch: Partial<SaleNoteItem>) {
    if (patch.description !== undefined && patch.description.trim().length > 0) {
      setUnnamedItemIds((prev) => {
        if (!prev[id]) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
    setNote((prev) =>
      applyAutoStatus({
        ...prev,
        items: prev.items.map((item) =>
          item.id === id ? clampItemDiscount({ ...item, ...patch }) : item
        ),
      })
    );
  }

  function handleRemoveItem(id: string) {
    setUnnamedItemIds((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setNote((prev) =>
      applyAutoStatus({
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
        return applyAutoStatus({
          ...prev,
          payments: [{ id: nextRowId('pay'), method, amount: 0 }],
          autoSyncSinglePayment: true,
        });
      }
      const nextPayments = prev.payments.map((p, idx) =>
        idx === prev.payments.length - 1 ? { ...p, method } : p
      );
      return applyAutoStatus({ ...prev, payments: nextPayments });
    });
  }

  function handleSetFullPaid() {
    setNote((prev) => {
      const currentTotals = computeNoteTotals(prev.items, prev.payments, prev.autoSyncSinglePayment);
      const firstMethod = prev.payments[0]?.method || 'Yape';
      const firstId = prev.payments[0]?.id || nextRowId('pay');
      const firstRef = prev.payments[0]?.reference;
      return applyAutoStatus({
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
    });
  }

  function handleSetCustomPaidAmount(amount: number) {
    setNote((prev) => {
      const firstMethod = prev.payments[0]?.method || 'Yape';
      const firstId = prev.payments[0]?.id || nextRowId('pay');
      const firstRef = prev.payments[0]?.reference;
      const safeAmount = round2(Math.max(0, amount));
      return applyAutoStatus({
        ...prev,
        autoSyncSinglePayment: false,
        payments: [
          {
            id: firstId,
            method: firstMethod,
            amount: safeAmount,
            ...(firstRef ? { reference: firstRef } : {}),
          },
        ],
      });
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
      const disableAutoSync = patch.amount !== undefined ? false : prev.autoSyncSinglePayment;
      return applyAutoStatus({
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
        return applyAutoStatus({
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
      return applyAutoStatus({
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
      return applyAutoStatus({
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
        return applyAutoStatus({
          ...prev,
          payments:
            remaining.length === 1
              ? remaining
              : [{ id: nextRowId('pay'), method: 'Yape', amount: 0 }],
          autoSyncSinglePayment: true,
        });
      }
      return applyAutoStatus({ ...prev, payments: remaining });
    });
  }

  function handleToggleAnnul(annul: boolean) {
    setNote((prev) => {
      if (annul) {
        return {
          ...prev,
          client: {
            ...prev.client,
            status: 'ANULADO',
          },
        };
      }
      const nextTotals = computeNoteTotals(prev.items, prev.payments, prev.autoSyncSinglePayment);
      const restoredStatus = computeAutoSaleNoteStatus(
        'CANCELADO',
        nextTotals.grandTotal,
        nextTotals.totalPaid,
        prev.autoSyncSinglePayment
      );
      return {
        ...prev,
        client: {
          ...prev.client,
          status: restoredStatus,
        },
      };
    });
    setConfirmingAnnul(false);
    onNotify(annul ? `Nota ${docNumber} marcada como ANULADA.` : `Anulación retirada de ${docNumber}.`, 'success');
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

    if (!validateItemsHaveNames()) {
      return null;
    }

    lastPersistConflictRef.current = '';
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
        if (res.status === 409) {
          const conflictMsg =
            errBody.error || formatDuplicateNoteNumberMessage(note.series, note.correlative);
          lastPersistConflictRef.current = conflictMsg;
          onNotify(conflictMsg, 'error');
          return null;
        }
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
    setClientMoreOpen(false);
    setPaymentMoreOpen(false);
    setConfirmingAnnul(false);
    setConfirmingNewNote(false);
    setHighlightedItemId(null);
    setUnnamedItemIds({});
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
    const nextCorrelative = getNextCorrelativeForSeries(savedNotes, entry.data.series, 1);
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
    setClientMoreOpen(false);
    setPaymentMoreOpen(false);
    setConfirmingAnnul(false);
    setConfirmingNewNote(false);
    setHighlightedItemId(null);
    setUnnamedItemIds({});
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
        `Estado de ${formatCorrelative(entry.data.series, entry.data.correlative)} actualizado a ${formatSaleNoteStatusLabel(nextStatus)}.`,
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
    setClientMoreOpen(false);
    setPaymentMoreOpen(false);
    setConfirmingAnnul(false);
    setConfirmingNewNote(false);
    setHighlightedItemId(null);
    setUnnamedItemIds({});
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
      let duplicateSkipped = 0;
      let serverRejected = false;

      try {
        const res = await fetch('/api/sales-notes/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ notes: parsed.notes }),
        });
        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as { error?: string };
          serverRejected = true;
          throw new Error(errBody.error || 'El servidor rechazó el archivo de respaldo.');
        }
        const payload = (await res.json()) as {
          notes: SavedSaleNote[];
          added: number;
          updated: number;
          duplicateSkipped?: number;
        };
        nextList = payload.notes;
        added = payload.added;
        updated = payload.updated;
        duplicateSkipped = payload.duplicateSkipped ?? 0;
      } catch (serverErr) {
        if (serverRejected) {
          throw serverErr;
        }
        const fallback = mergeImportedSavedNotes(savedNotes, parsed.notes);
        nextList = fallback.merged;
        added = fallback.added;
        updated = fallback.updated;
        duplicateSkipped = fallback.duplicateSkipped;
      }

      setSavedNotes(nextList);
      saveCachedSavedNotes(nextList);
      setNote((prev) => {
        if (prev.items.length > 0 || editingNoteIdRef.current) return prev;
        const nextCorr = getNextCorrelativeForSeries(nextList, prev.series, prev.correlative);
        return nextCorr !== prev.correlative ? { ...prev, correlative: nextCorr } : prev;
      });

      const parts: string[] = [
        `${added} agregada${added === 1 ? '' : 's'}`,
        `${updated} actualizada${updated === 1 ? '' : 's'}`,
        `${duplicateSkipped} omitida${duplicateSkipped === 1 ? '' : 's'} por número repetido`,
      ];
      if (parsed.skipped > 0) {
        parts.push(`${parsed.skipped} inválida${parsed.skipped === 1 ? '' : 's'}`);
      }

      onNotify(
        `Respaldo ${parsed.format.toUpperCase()} importado (${parts.join(', ')}).`,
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

  function validateItemsHaveNames(): boolean {
    const firstMissing = findFirstUnnamedItem(note.items);
    if (!firstMissing) {
      setUnnamedItemIds({});
      return true;
    }

    const missingMap: Record<string, boolean> = {};
    for (const item of note.items) {
      if (!(item.description || '').trim()) {
        missingMap[item.id] = true;
      }
    }
    setUnnamedItemIds(missingMap);
    setMobileView('editor');
    onNotify(`Falta el nombre del producto en el ítem ${firstMissing.index}`, 'error');

    requestAnimationFrame(() => {
      const targetInput = itemNameInputRefs.current[firstMissing.id];
      if (targetInput) {
        targetInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
        targetInput.focus();
      }
    });
    return false;
  }

  async function handleDownloadPdf() {
    if (exportingPdf) return;
    if (note.items.length === 0) {
      onNotify('Agrega al menos un producto antes de descargar la Nota de Venta.', 'error');
      searchInputRef.current?.focus();
      return;
    }
    if (!validateItemsHaveNames()) {
      return;
    }
    setExportingPdf(true);
    try {
      await persistCurrentNoteToServer({ silent: true });
      if (lastPersistConflictRef.current) {
        return;
      }
      const fileName = await downloadSalesNotePdf(note);
      onNotify(`Nota guardada y PDF "${fileName}" descargado con éxito.`, 'success');
    } catch (e) {
      onNotify((e as Error).message || 'No se pudo generar el PDF de la Nota de Venta.', 'error');
    } finally {
      setExportingPdf(false);
    }
  }

  const activePaymentMethod = effectivePayments[effectivePayments.length - 1]?.method || 'Yape';
  const isSingleAutoPaid = note.payments.length <= 1 && note.autoSyncSinglePayment;
  const isSplitPayment = note.payments.length > 1;

  const extraClientFilledCount = useMemo(() => {
    let count = 0;
    if (note.client.docNumber.trim()) count += 1;
    if (note.client.phone.trim()) count += 1;
    if (note.client.address.trim()) count += 1;
    return count;
  }, [note.client.docNumber, note.client.phone, note.client.address]);

  const extraPaymentFilledCount = useMemo(() => {
    let count = 0;
    if (note.paymentCondition !== 'Contado') count += 1;
    if (note.payments.length > 1) count += 1;
    if (note.showIgvBreakdown) count += 1;
    if (note.notes.trim()) count += 1;
    if (isAnnulled) count += 1;
    return count;
  }, [note.paymentCondition, note.payments.length, note.showIgvBreakdown, note.notes, isAnnulled]);

  return (
    <div
      className={`bg-[#F3F3F3] text-[#2B2B2B] -mx-4 sm:-mx-6 px-4 sm:px-6 pt-5 ${
        activeSubTab === 'editor' ? 'pb-28' : 'pb-8'
      } rounded-2xl border border-[#DDDDDD] space-y-5 print:bg-white print:border-0 print:p-0 print:m-0`}
    >
      {/* Top Soft-Monochrome Toolbar */}
      <section className="no-print space-y-2.5 pb-3.5 border-b border-[#DDDDDD]">
        <div className="flex flex-wrap items-start sm:items-center justify-between gap-2.5">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-display font-bold tracking-tight text-[#2B2B2B] leading-tight">
              Nota de Venta
            </h1>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6B6B6B] mt-0.5">
              <span className="font-mono tabular-nums font-bold text-[#2B2B2B]">{docNumber}</span>
              <span aria-hidden="true" className="text-[#DDDDDD]">|</span>
              <span className="font-mono tabular-nums">
                {formatNoteDateDisplay(note.issueDateTime)}
              </span>
              <span aria-hidden="true" className="text-[#DDDDDD]">|</span>
              <span
                data-testid="toolbar-status-badge"
                className={`px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded border ${
                  isAnnulled
                    ? 'bg-[#F3F3F3] text-[#6B6B6B] border-[#DDDDDD] line-through'
                    : 'bg-white text-[#2B2B2B] border-[#BFBFBF]'
                }`}
              >
                {statusDisplayLabel}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {confirmingNewNote ? (
              <div
                role="alertdialog"
                aria-label="Confirmar nueva nota"
                data-testid="new-note-confirm-bar"
                className="inline-flex flex-wrap items-center gap-2 min-h-9 px-2.5 py-1 bg-white border border-[#2B2B2B] rounded-lg text-xs"
              >
                <span className="font-semibold text-[#2B2B2B] whitespace-nowrap">
                  ¿Limpiar nota actual?
                </span>
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={executeNewNote}
                    className="h-7 px-2.5 text-[11px] font-semibold text-white bg-[#2B2B2B] hover:bg-[#404040] rounded-md transition-colors whitespace-nowrap"
                  >
                    Sí, nueva nota
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingNewNote(false)}
                    className="h-7 px-2.5 text-[11px] font-semibold text-[#6B6B6B] bg-[#F3F3F3] border border-[#DDDDDD] hover:border-[#2B2B2B] hover:text-[#2B2B2B] rounded-md transition-colors whitespace-nowrap"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleRequestNewNote}
                className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 text-xs font-semibold text-[#2B2B2B] bg-white border border-[#DDDDDD] hover:border-[#2B2B2B] rounded-lg transition-colors whitespace-nowrap"
              >
                <FilePlus2 className="w-3.5 h-3.5 text-[#6B6B6B]" />
                <span>Nueva Nota</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void persistCurrentNoteToServer()}
              disabled={savingNote || note.items.length === 0}
              className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 text-xs font-semibold text-[#2B2B2B] bg-white border border-[#DDDDDD] hover:border-[#2B2B2B] disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5 text-[#6B6B6B]" />
              <span>{savingNote ? 'Guardando…' : editingNoteId ? 'Actualizar' : 'Guardar'}</span>
            </button>
          </div>
        </div>

        {/* Sub-navigation: Editor vs Saved Archive + Mobile Vista A4 Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex bg-white border border-[#DDDDDD] rounded-lg p-0.5 gap-0.5">
            <button
              type="button"
              onClick={() => setActiveSubTab('editor')}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                activeSubTab === 'editor'
                  ? 'bg-[#2B2B2B] text-white'
                  : 'text-[#6B6B6B] hover:text-[#2B2B2B]'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>{editingNoteId ? `Editando ${docNumber}` : 'Emitir Nota'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('saved')}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                activeSubTab === 'saved'
                  ? 'bg-[#2B2B2B] text-white'
                  : 'text-[#6B6B6B] hover:text-[#2B2B2B]'
              }`}
            >
              <Archive className="w-3.5 h-3.5" />
              <span>Guardadas</span>
              <span
                className={`px-1.5 py-0.5 text-[10px] font-mono font-bold rounded ${
                  activeSubTab === 'saved'
                    ? 'bg-white/20 text-white'
                    : 'bg-[#F3F3F3] text-[#2B2B2B]'
                }`}
              >
                {savedNotes.length}
              </span>
            </button>
          </div>

          {activeSubTab === 'editor' && (
            <div className="xl:hidden inline-flex bg-white border border-[#DDDDDD] rounded-lg p-0.5 gap-0.5">
              <button
                type="button"
                onClick={() => setMobileView('editor')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  mobileView === 'editor'
                    ? 'bg-[#2B2B2B] text-white'
                    : 'text-[#6B6B6B] hover:text-[#2B2B2B]'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Form</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileView('preview')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  mobileView === 'preview'
                    ? 'bg-[#2B2B2B] text-white'
                    : 'text-[#6B6B6B] hover:text-[#2B2B2B]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Vista A4</span>
              </button>
            </div>
          )}
        </div>

        {/* Editing historical note banner */}
        {activeSubTab === 'editor' && editingNoteId && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-white border border-[#2B2B2B]/40 rounded-lg text-xs">
            <span className="text-[#2B2B2B]">
              Editando nota guardada{' '}
              <strong className="font-mono">{docNumber}</strong>. Sus datos históricos se mantienen
              intactos.
            </span>
            <button
              type="button"
              onClick={handleRequestNewNote}
              className="text-xs font-semibold text-[#2B2B2B] underline hover:opacity-75 whitespace-nowrap"
            >
              Crear nueva nota
            </button>
          </div>
        )}
      </section>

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
          onCreateNewNote={handleRequestNewNote}
          onExportBackup={handleExportSavedNotes}
          onImportBackupFile={handleImportSavedNotesFile}
        />
      ) : (
        /* Main Split Workspace: Left 1-2-3 Fast Form, Right Scaled Live A4 Preview */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN: 1) Productos -> 2) Cliente -> 3) Pago */}
          <div
            className={`no-print xl:col-span-6 space-y-4 ${
              mobileView === 'preview' ? 'hidden xl:block' : 'block'
            }`}
          >
            {/* 1. PRODUCTOS */}
            <section
              aria-label="1. Productos"
              className="bg-white border border-[#DDDDDD] rounded-xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-md bg-[#2B2B2B] text-white text-xs font-mono font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-[#2B2B2B] leading-tight">Productos</h2>
                    <p className="text-[11px] text-[#6B6B6B]">
                      {note.items.length === 0
                        ? 'Busca del catálogo o agrega un ítem manual'
                        : `${note.items.length} ${
                            note.items.length === 1 ? 'producto' : 'productos'
                          } · ${totals.totalUnits} ${totals.totalUnits === 1 ? 'ud.' : 'uds.'}`}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleAddDeliveryItem}
                    className="inline-flex items-center gap-1 h-9 px-2.5 text-xs font-semibold text-[#2B2B2B] bg-[#F3F3F3] border border-[#DDDDDD] hover:border-[#2B2B2B] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Truck className="w-3.5 h-3.5 text-[#6B6B6B]" />
                    <span>+ Delivery</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAddManualItem}
                    className="inline-flex items-center gap-1 h-9 px-2.5 text-xs font-semibold text-[#2B2B2B] bg-white border border-[#DDDDDD] hover:border-[#2B2B2B] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#6B6B6B]" />
                    <span>Manual</span>
                  </button>
                </div>
              </div>

              {/* Search Combobox */}
              <div ref={searchContainerRef} className="relative">
                <div className="relative flex items-center">
                  <Search
                    aria-hidden="true"
                    className="w-4 h-4 text-[#6B6B6B] absolute left-3.5 pointer-events-none"
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    role="combobox"
                    aria-expanded={dropdownOpen}
                    aria-controls="sales-note-product-listbox"
                    aria-label="Buscar producto del catálogo"
                    value={query}
                    onFocus={() => setDropdownOpen(true)}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setDropdownOpen(true);
                    }}
                    onKeyDown={handleSearchKeyDown}
                    placeholder="Buscar producto por nombre, SKU o marca…"
                    className="w-full h-11 pl-10 pr-10 text-sm bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] placeholder:text-[#6B6B6B]/75 focus:bg-white focus:outline-none focus:border-[#2B2B2B] transition-colors"
                  />
                  {query && (
                    <button
                      type="button"
                      aria-label="Limpiar búsqueda"
                      onClick={() => {
                        setQuery('');
                        searchInputRef.current?.focus();
                      }}
                      className="absolute right-2 p-1.5 text-[#6B6B6B] hover:text-[#2B2B2B] rounded-md"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Dropdown Results */}
                {dropdownOpen && (
                  <div
                    id="sales-note-product-listbox"
                    role="listbox"
                    className="absolute z-30 mt-1.5 w-full bg-white border border-[#DDDDDD] rounded-xl shadow-[0_12px_28px_rgba(43,43,43,0.12)] max-h-[340px] overflow-y-auto divide-y divide-[#F3F3F3]"
                  >
                    {searchResults.length === 0 ? (
                      <div className="p-4 text-center space-y-2">
                        <p className="text-xs text-[#6B6B6B]">
                          Sin coincidencias para <strong className="text-[#2B2B2B]">"{query}"</strong>.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setDropdownOpen(false);
                            handleAddManualItem();
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#2B2B2B] hover:bg-[#404040] rounded-lg"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Agregar producto manual</span>
                        </button>
                      </div>
                    ) : (
                      searchResults.map((p, idx) => {
                        const isActive = idx === highlightedIndex;
                        const stockCount = Number(p.stock) || 0;
                        const inNoteQty = addedQtyByProductId.get(p.id) || 0;
                        const brandLabel = displayBrand(p);

                        return (
                          <button
                            key={p.id}
                            type="button"
                            role="option"
                            aria-selected={isActive}
                            onMouseEnter={() => setHighlightedIndex(idx)}
                            onClick={() => handleAddCatalogProduct(p)}
                            className={`w-full text-left px-3.5 py-2.5 flex items-center gap-3 transition-colors ${
                              isActive ? 'bg-[#F3F3F3]' : 'bg-white hover:bg-[#F3F3F3]/60'
                            }`}
                          >
                            <div className="w-10 h-10 rounded-lg border border-[#DDDDDD] bg-white shrink-0 flex items-center justify-center overflow-hidden">
                              <ProductThumb src={imageSource(p)} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 text-[11px] flex-wrap">
                                {p.sku && (
                                  <span className="font-mono font-bold text-[#2B2B2B]">
                                    {p.sku.toUpperCase()}
                                  </span>
                                )}
                                {brandLabel && (
                                  <span className="text-[#6B6B6B]">· {brandLabel}</span>
                                )}
                                <span
                                  className={`font-mono text-[10px] px-1.5 py-0.5 rounded border ${
                                    stockCount > 0
                                      ? 'border-[#DDDDDD] text-[#2B2B2B] bg-white'
                                      : 'border-[#DDDDDD] text-[#6B6B6B] bg-[#F3F3F3]'
                                  }`}
                                >
                                  {stockCount > 0 ? `Stock ${stockCount}` : 'Sin stock'}
                                </span>
                                {inNoteQty > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#2B2B2B] text-white font-mono text-[10px] font-bold">
                                    En nota ×{inNoteQty}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs font-semibold text-[#2B2B2B] line-clamp-2 leading-snug mt-0.5">
                                {p.name}
                              </p>
                            </div>
                            <div className="shrink-0 text-right">
                              <div className="font-mono tabular-nums text-xs font-bold text-[#2B2B2B]">
                                {money(p.price)}
                              </div>
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#6B6B6B]">
                                <Plus className="w-3 h-3" />
                                Agregar
                              </span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {/* Added Items List (Clean, Mobile-First: ONLY Product, Qty, Price, Line Total + collapsed "Más opciones") */}
              {note.items.length === 0 ? (
                <div className="border border-dashed border-[#DDDDDD] rounded-xl py-7 px-4 text-center bg-[#F3F3F3]/40">
                  <p className="text-xs font-semibold text-[#2B2B2B]">
                    Sin productos todavía
                  </p>
                  <p className="text-[11px] text-[#6B6B6B] mt-1">
                    Busca arriba para agregar en un toque o presiona «Manual».
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {note.items.map((item) => {
                    const computed = computeItemTotals(item);
                    const isExpanded = Boolean(expandedItemIds[item.id]);
                    const isHighlighted = highlightedItemId === item.id;
                    const linkedProduct = item.productId ? productById.get(item.productId) : undefined;
                    const stockLimit = linkedProduct ? Math.max(0, Number(linkedProduct.stock) || 0) : null;
                    const stockExceeded = stockLimit !== null && item.quantity > stockLimit;
                    const hasExtraOptions = computed.discountAmount > 0;
                    const hasNameError = Boolean(unnamedItemIds[item.id]);
                    const showInlineNameInput =
                      !item.productId || hasNameError || !item.description.trim();

                    return (
                      <div
                        key={item.id}
                        data-testid={`note-item-${item.id}`}
                        className={`rounded-xl border p-3.5 transition-colors ${
                          hasNameError
                            ? 'bg-red-50/30 border-red-400'
                            : isHighlighted
                              ? 'bg-[#F3F3F3] border-[#2B2B2B]'
                              : 'bg-white border-[#DDDDDD]'
                        }`}
                      >
                        {/* Top row: Product name + line total + delete */}
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="min-w-0 flex-1">
                            {showInlineNameInput ? (
                              <div>
                                <input
                                  ref={(el) => {
                                    itemNameInputRefs.current[item.id] = el;
                                  }}
                                  type="text"
                                  aria-label="Nombre del producto"
                                  aria-invalid={hasNameError}
                                  value={item.description}
                                  onChange={(e) =>
                                    handleUpdateItem(item.id, { description: e.target.value })
                                  }
                                  placeholder="Nombre del producto o servicio…"
                                  className={`w-full h-9 px-2.5 text-sm font-semibold rounded-lg text-[#2B2B2B] placeholder:text-[#6B6B6B]/70 focus:bg-white focus:outline-none ${
                                    hasNameError
                                      ? 'bg-red-50/60 border border-red-500 ring-1 ring-red-500/30 focus:border-red-600'
                                      : 'bg-[#F3F3F3] border border-[#DDDDDD] focus:border-[#2B2B2B]'
                                  }`}
                                />
                                {hasNameError && (
                                  <p
                                    role="alert"
                                    className="text-[11px] font-semibold text-red-600 mt-1"
                                  >
                                    Falta el nombre del producto
                                  </p>
                                )}
                              </div>
                            ) : (
                              <p className="text-sm font-semibold text-[#2B2B2B] leading-snug break-words">
                                {item.description}
                              </p>
                            )}

                            {stockExceeded && (
                              <p className="inline-flex items-center gap-1 mt-1 text-[11px] font-semibold text-[#6B6B6B]">
                                <AlertTriangle className="w-3 h-3 text-[#2B2B2B] shrink-0" />
                                <span>Supera el stock disponible ({stockLimit})</span>
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-mono tabular-nums text-sm font-bold text-[#2B2B2B] whitespace-nowrap">
                              S/ {formatAmount(computed.lineTotal)}
                            </span>
                            <button
                              type="button"
                              aria-label="Quitar producto"
                              onClick={() => handleRemoveItem(item.id)}
                              className="w-8 h-8 flex items-center justify-center rounded-lg text-[#6B6B6B] hover:text-[#2B2B2B] hover:bg-[#F3F3F3] transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Essential Controls Row: Quantity + Unit Price + "Más opciones" toggle */}
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            {/* Quantity Stepper */}
                            <div className="inline-flex items-center h-10 bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg overflow-hidden">
                              <button
                                type="button"
                                aria-label="Disminuir cantidad"
                                onClick={() =>
                                  handleUpdateItem(item.id, {
                                    quantity: Math.max(1, item.quantity - 1),
                                  })
                                }
                                className="w-9 h-full flex items-center justify-center text-[#2B2B2B] hover:bg-[#E5E5E5] transition-colors"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <SmartNumberInput
                                value={item.quantity}
                                min={1}
                                max={9999}
                                integer
                                ariaLabel="Cantidad"
                                onValueChange={(next) =>
                                  handleUpdateItem(item.id, { quantity: next })
                                }
                                className="w-11 h-full text-center text-sm font-mono font-bold text-[#2B2B2B] bg-white border-x border-[#DDDDDD] focus:outline-none"
                              />
                              <button
                                type="button"
                                aria-label="Aumentar cantidad"
                                onClick={() =>
                                  handleUpdateItem(item.id, { quantity: item.quantity + 1 })
                                }
                                className="w-9 h-full flex items-center justify-center text-[#2B2B2B] hover:bg-[#E5E5E5] transition-colors"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {/* Unit Price */}
                            <div className="inline-flex items-center h-10 bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg px-2.5 focus-within:bg-white focus-within:border-[#2B2B2B]">
                              <span className="text-xs font-mono font-semibold text-[#6B6B6B] mr-1">
                                S/
                              </span>
                              <SmartNumberInput
                                value={item.unitPrice}
                                min={0}
                                max={999999}
                                ariaLabel="Precio unitario"
                                onValueChange={(next) =>
                                  handleUpdateItem(item.id, { unitPrice: next })
                                }
                                className="w-20 text-right text-sm font-mono font-bold text-[#2B2B2B] bg-transparent focus:outline-none"
                              />
                            </div>
                          </div>

                          {/* Item "Más opciones" Toggle (closed by default) */}
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            data-testid={`item-more-toggle-${item.id}`}
                            onClick={() =>
                              setExpandedItemIds((prev) => ({
                                ...prev,
                                [item.id]: !prev[item.id],
                              }))
                            }
                            className={`inline-flex items-center gap-1.5 h-9 px-2.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                              isExpanded
                                ? 'bg-[#2B2B2B] text-white border-[#2B2B2B]'
                                : 'bg-white text-[#6B6B6B] border-[#DDDDDD] hover:border-[#2B2B2B] hover:text-[#2B2B2B]'
                            }`}
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            <span>{isExpanded ? 'Ocultar' : 'Más opciones'}</span>
                            {hasExtraOptions && !isExpanded && (
                              <span className="font-mono text-[10px] text-[#2B2B2B]">
                                (-{formatAmount(computed.discountAmount)})
                              </span>
                            )}
                          </button>
                        </div>

                        {/* Collapsible Item Advanced Fields (Discount, SKU, Unit, Model, Brand, Full Description) */}
                        {isExpanded && (
                          <div className="mt-3 pt-3 border-t border-[#DDDDDD] grid grid-cols-2 sm:grid-cols-12 gap-2.5">
                            {/* Discount */}
                            <div className="col-span-2 sm:col-span-5">
                              <label className="block text-[11px] font-semibold text-[#6B6B6B] mb-1">
                                Descuento
                              </label>
                              <div className="flex items-center gap-1.5">
                                <div className="inline-flex h-10 bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg p-0.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateItem(item.id, { discountMode: 'amount' })
                                    }
                                    className={`px-2 text-xs font-mono font-bold rounded-md ${
                                      item.discountMode === 'amount'
                                        ? 'bg-[#2B2B2B] text-white'
                                        : 'text-[#6B6B6B]'
                                    }`}
                                  >
                                    S/
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateItem(item.id, { discountMode: 'percent' })
                                    }
                                    className={`px-2 text-xs font-mono font-bold rounded-md ${
                                      item.discountMode === 'percent'
                                        ? 'bg-[#2B2B2B] text-white'
                                        : 'text-[#6B6B6B]'
                                    }`}
                                  >
                                    %
                                  </button>
                                </div>
                                <SmartNumberInput
                                  value={item.discountValue}
                                  min={0}
                                  max={item.discountMode === 'percent' ? 100 : computed.gross}
                                  ariaLabel="Valor de descuento"
                                  onValueChange={(next) =>
                                    handleUpdateItem(item.id, { discountValue: next })
                                  }
                                  className="w-full h-10 px-2.5 text-right text-sm font-mono font-semibold bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                                />
                              </div>
                            </div>

                            {/* SKU */}
                            <div className="col-span-1 sm:col-span-4">
                              <label className="block text-[11px] font-semibold text-[#6B6B6B] mb-1">
                                Código / SKU
                              </label>
                              <input
                                type="text"
                                value={item.sku}
                                onChange={(e) =>
                                  handleUpdateItem(item.id, { sku: e.target.value.toUpperCase() })
                                }
                                placeholder="Opcional"
                                className="w-full h-10 px-2.5 text-xs font-mono bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                              />
                            </div>

                            {/* Unit */}
                            <div className="col-span-1 sm:col-span-3">
                              <label className="block text-[11px] font-semibold text-[#6B6B6B] mb-1">
                                Unidad
                              </label>
                              <select
                                value={item.unit}
                                onChange={(e) =>
                                  handleUpdateItem(item.id, { unit: e.target.value })
                                }
                                className="w-full h-10 px-2 text-xs font-semibold bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                              >
                                {DEFAULT_UNITS.map((u) => (
                                  <option key={u} value={u}>
                                    {u}
                                  </option>
                                ))}
                              </select>
                            </div>

                            {/* Model */}
                            <div className="col-span-1 sm:col-span-6">
                              <label className="block text-[11px] font-semibold text-[#6B6B6B] mb-1">
                                Modelo
                              </label>
                              <input
                                type="text"
                                value={item.model}
                                onChange={(e) =>
                                  handleUpdateItem(item.id, { model: e.target.value })
                                }
                                placeholder="Opcional"
                                className="w-full h-10 px-2.5 text-xs bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                              />
                            </div>

                            {/* Brand */}
                            <div className="col-span-1 sm:col-span-6">
                              <label className="block text-[11px] font-semibold text-[#6B6B6B] mb-1">
                                Marca
                              </label>
                              <input
                                type="text"
                                value={item.brand}
                                onChange={(e) =>
                                  handleUpdateItem(item.id, { brand: e.target.value })
                                }
                                placeholder="Opcional"
                                className="w-full h-10 px-2.5 text-xs bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                              />
                            </div>

                            {/* Full Description */}
                            <div className="col-span-2 sm:col-span-12">
                              <label className="block text-[11px] font-semibold text-[#6B6B6B] mb-1">
                                Descripción en la nota
                              </label>
                              <input
                                type="text"
                                value={item.description}
                                onChange={(e) =>
                                  handleUpdateItem(item.id, { description: e.target.value })
                                }
                                className="w-full h-10 px-2.5 text-xs bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                              />
                            </div>

                            {item.catalogPrice > 0 && item.unitPrice !== item.catalogPrice && (
                              <div className="col-span-2 sm:col-span-12 flex items-center justify-between pt-1">
                                <span className="text-[11px] text-[#6B6B6B] font-mono">
                                  Precio catálogo: S/ {formatAmount(item.catalogPrice)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateItem(item.id, { unitPrice: item.catalogPrice })
                                  }
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2B2B2B] underline"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Restaurar precio</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Compact Subtotal Strip */}
                  <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#F3F3F3] border border-[#DDDDDD] rounded-xl text-xs">
                    <span className="text-[#6B6B6B]">
                      {totals.totalDiscount > 0 ? (
                        <>
                          Descuento aplicado:{' '}
                          <strong className="font-mono text-[#2B2B2B]">
                            -S/ {formatAmount(totals.totalDiscount)}
                          </strong>
                        </>
                      ) : (
                        <>
                          {totals.totalUnits} {totals.totalUnits === 1 ? 'unidad' : 'unidades'}
                        </>
                      )}
                    </span>
                    <span className="font-mono tabular-nums text-sm font-bold text-[#2B2B2B]">
                      Total: S/ {formatAmount(totals.grandTotal)}
                    </span>
                  </div>
                </div>
              )}
            </section>

            {/* 2. CLIENTE */}
            <section
              aria-label="2. Cliente"
              className="bg-white border border-[#DDDDDD] rounded-xl p-4 sm:p-5 space-y-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-md bg-[#2B2B2B] text-white text-xs font-mono font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <h2 className="text-sm font-bold text-[#2B2B2B]">Cliente</h2>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setNote((prev) => ({
                      ...prev,
                      client: { ...prev.client, name: 'CLIENTES VARIOS' },
                    }))
                  }
                  className="text-xs font-semibold text-[#6B6B6B] hover:text-[#2B2B2B] underline"
                >
                  Clientes Varios
                </button>
              </div>

              {/* Essential Visible Field: Client Name with recent suggestions */}
              <div ref={clientContainerRef} className="relative">
                <label
                  htmlFor="sales-note-client-name"
                  className="block text-xs font-semibold text-[#6B6B6B] mb-1.5"
                >
                  Nombre del cliente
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
                    setClientDropdownOpen(true);
                  }}
                  placeholder="Nombre o razón social (opcional)"
                  className="w-full h-11 px-3.5 text-sm bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] placeholder:text-[#6B6B6B]/70 focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                />

                {clientDropdownOpen && clientSuggestions.length > 0 && (
                  <div
                    role="listbox"
                    aria-label="Clientes frecuentes"
                    className="absolute z-20 mt-1 w-full bg-white border border-[#DDDDDD] rounded-xl shadow-[0_10px_24px_rgba(43,43,43,0.12)] max-h-56 overflow-y-auto divide-y divide-[#F3F3F3]"
                  >
                    <div className="px-3 py-1.5 bg-[#F3F3F3] text-[10px] font-bold uppercase tracking-wider text-[#6B6B6B] flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Clientes recientes</span>
                    </div>
                    {clientSuggestions.map((s) => (
                      <button
                        key={s.name}
                        type="button"
                        onClick={() => handleApplyClientSuggestion(s)}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-[#F3F3F3] transition-colors flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#2B2B2B] truncate">{s.name}</p>
                          {(s.docNumber || s.phone) && (
                            <p className="text-[11px] font-mono text-[#6B6B6B] truncate">
                              {[s.docNumber, s.phone].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 text-[10px] font-mono text-[#6B6B6B] bg-[#F3F3F3] border border-[#DDDDDD] px-1.5 py-0.5 rounded">
                          {s.notesCount} {s.notesCount === 1 ? 'nota' : 'notas'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Collapsible "Más opciones" for Client & Document details (collapsed by default) */}
              <div className="pt-1">
                <button
                  type="button"
                  aria-expanded={clientMoreOpen}
                  data-testid="client-more-options-toggle"
                  onClick={() => setClientMoreOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B6B6B] hover:text-[#2B2B2B] transition-colors"
                >
                  {clientMoreOpen ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                  <span>
                    {clientMoreOpen
                      ? 'Ocultar opciones de cliente y documento'
                      : 'Más opciones (DNI/RUC, teléfono, dirección, fechas, serie, vendedor)'}
                  </span>
                  {!clientMoreOpen && extraClientFilledCount > 0 && (
                    <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-[#F3F3F3] text-[#2B2B2B] border border-[#DDDDDD] rounded">
                      {extraClientFilledCount}
                    </span>
                  )}
                </button>

                {clientMoreOpen && (
                  <div
                    data-testid="client-more-options-panel"
                    className="mt-3 pt-3 border-t border-[#DDDDDD] space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="sales-note-client-doc"
                          className="block text-[11px] font-semibold text-[#6B6B6B] mb-1"
                        >
                          DNI / RUC
                        </label>
                        <div className="flex gap-1.5">
                          <select
                            aria-label="Tipo de documento"
                            value={note.client.docLabel}
                            onChange={(e) =>
                              setNote((prev) => ({
                                ...prev,
                                client: { ...prev.client, docLabel: e.target.value },
                              }))
                            }
                            className="w-24 h-10 px-2 text-xs font-semibold bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                          >
                            <option value="DNI / RUC">DNI/RUC</option>
                            <option value="DNI">DNI</option>
                            <option value="RUC">RUC</option>
                            <option value="CE">CE</option>
                          </select>
                          <input
                            id="sales-note-client-doc"
                            type="text"
                            inputMode="numeric"
                            value={note.client.docNumber}
                            onChange={(e) =>
                              setNote((prev) => ({
                                ...prev,
                                client: { ...prev.client, docNumber: e.target.value },
                              }))
                            }
                            placeholder="Número"
                            className="flex-1 min-w-0 h-10 px-3 text-sm font-mono bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="sales-note-client-phone"
                          className="block text-[11px] font-semibold text-[#6B6B6B] mb-1"
                        >
                          Teléfono / WhatsApp
                        </label>
                        <input
                          id="sales-note-client-phone"
                          type="tel"
                          inputMode="tel"
                          value={note.client.phone}
                          onChange={(e) =>
                            setNote((prev) => ({
                              ...prev,
                              client: { ...prev.client, phone: e.target.value },
                            }))
                          }
                          placeholder="Ej. 999 888 777"
                          className="w-full h-10 px-3 text-sm font-mono bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          htmlFor="sales-note-client-address"
                          className="block text-[11px] font-semibold text-[#6B6B6B] mb-1"
                        >
                          Dirección
                        </label>
                        <input
                          id="sales-note-client-address"
                          type="text"
                          value={note.client.address}
                          onChange={(e) =>
                            setNote((prev) => ({
                              ...prev,
                              client: { ...prev.client, address: e.target.value },
                            }))
                          }
                          placeholder="Dirección de entrega o fiscal (opcional)"
                          className="w-full h-10 px-3 text-sm bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                        />
                      </div>
                    </div>

                    {/* Document Metadata: Series, Correlative, Dates, Seller */}
                    <div className="pt-2.5 border-t border-[#F3F3F3] grid grid-cols-2 sm:grid-cols-12 gap-2.5">
                      <div className="col-span-1 sm:col-span-3">
                        <label
                          htmlFor="sales-note-series"
                          className="block text-[11px] font-semibold text-[#6B6B6B] mb-1"
                        >
                          Serie
                        </label>
                        <input
                          id="sales-note-series"
                          type="text"
                          maxLength={8}
                          value={note.series}
                          onChange={(e) =>
                            setNote((prev) => ({
                              ...prev,
                              series: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                            }))
                          }
                          className="w-full h-10 px-2.5 text-sm font-mono font-bold uppercase bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                        />
                      </div>

                      <div className="col-span-1 sm:col-span-3">
                        <label
                          htmlFor="sales-note-correlative"
                          className="block text-[11px] font-semibold text-[#6B6B6B] mb-1"
                        >
                          Correlativo
                        </label>
                        <SmartNumberInput
                          id="sales-note-correlative"
                          value={note.correlative}
                          min={1}
                          max={99_999_999}
                          integer
                          ariaLabel="Número correlativo"
                          onValueChange={(next) =>
                            setNote((prev) => ({ ...prev, correlative: next }))
                          }
                          className="w-full h-10 px-2.5 text-sm font-mono font-bold bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                        />
                      </div>

                      <div className="col-span-2 sm:col-span-6">
                        <label
                          htmlFor="sales-note-seller"
                          className="block text-[11px] font-semibold text-[#6B6B6B] mb-1"
                        >
                          Vendedor
                        </label>
                        <input
                          id="sales-note-seller"
                          type="text"
                          value={note.seller}
                          onChange={(e) =>
                            setNote((prev) => ({ ...prev, seller: e.target.value }))
                          }
                          placeholder="Nombre del vendedor"
                          className="w-full h-10 px-3 text-sm bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                        />
                      </div>

                      <div className="col-span-1 sm:col-span-6">
                        <label
                          htmlFor="sales-note-issue-date"
                          className="block text-[11px] font-semibold text-[#6B6B6B] mb-1"
                        >
                          Fecha de emisión
                        </label>
                        <input
                          id="sales-note-issue-date"
                          type="text"
                          value={note.issueDateTime}
                          onChange={(e) =>
                            setNote((prev) => ({ ...prev, issueDateTime: e.target.value }))
                          }
                          className="w-full h-10 px-3 text-xs font-mono bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                        />
                      </div>

                      <div className="col-span-1 sm:col-span-6">
                        <label
                          htmlFor="sales-note-due-date"
                          className="block text-[11px] font-semibold text-[#6B6B6B] mb-1"
                        >
                          Fecha de vencimiento
                        </label>
                        <input
                          id="sales-note-due-date"
                          type="date"
                          value={note.dueDate}
                          onChange={(e) =>
                            setNote((prev) => ({ ...prev, dueDate: e.target.value }))
                          }
                          className="w-full h-10 px-3 text-xs font-mono bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* 3. PAGO */}
            <section
              aria-label="3. Pago"
              className="bg-white border border-[#DDDDDD] rounded-xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-md bg-[#2B2B2B] text-white text-xs font-mono font-bold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <h2 className="text-sm font-bold text-[#2B2B2B]">Pago</h2>
                </div>

                {/* Auto-calculated Status Indicator (read-only) */}
                <div
                  data-testid="auto-status-indicator"
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider rounded border ${
                    isAnnulled
                      ? 'bg-[#F3F3F3] text-[#6B6B6B] border-[#DDDDDD] line-through'
                      : 'bg-[#F3F3F3] text-[#2B2B2B] border-[#9E9E9E]'
                  }`}
                >
                  <span>Estado: {statusDisplayLabel}</span>
                </div>
              </div>

              {/* Essential Visible Field: Payment Method 1-tap grid */}
              <div>
                <p className="text-xs font-semibold text-[#6B6B6B] mb-2">Método de pago</p>
                <div className="grid grid-cols-3 gap-2">
                  {PAYMENT_METHODS.map((method) => {
                    const active = activePaymentMethod === method;
                    return (
                      <button
                        key={method}
                        type="button"
                        onClick={() => handleQuickSelectPaymentMethod(method)}
                        className={`h-11 px-2 text-xs font-semibold rounded-lg border transition-colors ${
                          active
                            ? 'bg-[#2B2B2B] text-white border-[#2B2B2B]'
                            : 'bg-white text-[#2B2B2B] border-[#DDDDDD] hover:border-[#2B2B2B]'
                        }`}
                      >
                        {method}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Fast Payment Received Mode (Pagado completo vs Monto distinto / Pendiente) */}
              {!isSplitPayment && (
                <div className="space-y-2.5 pt-1">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleSetFullPaid}
                      className={`h-10 px-3 text-xs font-semibold rounded-lg border transition-colors ${
                        isSingleAutoPaid
                          ? 'bg-[#F3F3F3] text-[#2B2B2B] border-[#2B2B2B]'
                          : 'bg-white text-[#6B6B6B] border-[#DDDDDD] hover:border-[#2B2B2B]'
                      }`}
                    >
                      Pagado completo
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (isSingleAutoPaid) {
                          handleSetCustomPaidAmount(0);
                        }
                      }}
                      className={`h-10 px-3 text-xs font-semibold rounded-lg border transition-colors ${
                        !isSingleAutoPaid
                          ? 'bg-[#F3F3F3] text-[#2B2B2B] border-[#2B2B2B]'
                          : 'bg-white text-[#6B6B6B] border-[#DDDDDD] hover:border-[#2B2B2B]'
                      }`}
                    >
                      Parcial o pendiente
                    </button>
                  </div>

                  {!isSingleAutoPaid && (
                    <div className="p-3 rounded-xl bg-[#F3F3F3] border border-[#DDDDDD] flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex-1 min-w-[150px]">
                        <label
                          htmlFor="sales-note-paid-amount"
                          className="block text-[11px] font-semibold text-[#6B6B6B] mb-1"
                        >
                          Monto recibido (S/)
                        </label>
                        <SmartNumberInput
                          id="sales-note-paid-amount"
                          value={effectivePayments[0]?.amount ?? 0}
                          min={0}
                          max={9999999}
                          ariaLabel="Monto recibido"
                          onValueChange={(next) => handleSetCustomPaidAmount(next)}
                          className="w-full h-10 px-3 text-sm font-mono font-bold bg-white border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:outline-none focus:border-[#2B2B2B]"
                        />
                      </div>

                      <div className="flex items-center gap-1.5 self-end">
                        <button
                          type="button"
                          onClick={() => handleSetCustomPaidAmount(0)}
                          className="h-10 px-3 text-xs font-semibold text-[#2B2B2B] bg-white border border-[#DDDDDD] hover:border-[#2B2B2B] rounded-lg whitespace-nowrap"
                        >
                          S/ 0 (Pendiente)
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Live Payment Reconciliation Strip (only when partial/pending/change/split) */}
              {(!isSingleAutoPaid || isSplitPayment) && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#F3F3F3] border border-[#DDDDDD] rounded-xl text-xs">
                  <span className="text-[#6B6B6B]">
                    Recibido:{' '}
                    <strong className="font-mono text-[#2B2B2B]">
                      S/ {formatAmount(totals.totalPaid)}
                    </strong>
                  </span>
                  {reconciliation.state === 'due' ? (
                    <span className="font-mono font-bold text-[#2B2B2B]">
                      Saldo pendiente: S/ {formatAmount(reconciliation.balanceDue)}
                    </span>
                  ) : reconciliation.state === 'change' ? (
                    <span className="font-mono font-bold text-[#2B2B2B]">
                      Vuelto: S/ {formatAmount(reconciliation.changeAmount)}
                    </span>
                  ) : (
                    <span className="font-semibold text-[#2B2B2B]">Cubierto completo</span>
                  )}
                </div>
              )}

              {/* Collapsible "Más opciones" for Payment (IGV, Split Payment, Condition, Notes, Annul) */}
              <div className="pt-1">
                <button
                  type="button"
                  aria-expanded={paymentMoreOpen}
                  data-testid="payment-more-options-toggle"
                  onClick={() => setPaymentMoreOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B6B6B] hover:text-[#2B2B2B] transition-colors"
                >
                  {paymentMoreOpen ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                  <span>
                    {paymentMoreOpen
                      ? 'Ocultar opciones de pago'
                      : 'Más opciones (dividir pago, IGV, condición, observaciones, anular)'}
                  </span>
                  {!paymentMoreOpen && extraPaymentFilledCount > 0 && (
                    <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-[#F3F3F3] text-[#2B2B2B] border border-[#DDDDDD] rounded">
                      {extraPaymentFilledCount}
                    </span>
                  )}
                </button>

                {paymentMoreOpen && (
                  <div
                    data-testid="payment-more-options-panel"
                    className="mt-3 pt-3 border-t border-[#DDDDDD] space-y-4"
                  >
                    {/* Condición de pago */}
                    <div>
                      <p className="text-[11px] font-semibold text-[#6B6B6B] mb-1.5">
                        Condición de pago
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        {PAYMENT_CONDITIONS.map((cond: PaymentCondition) => {
                          const active = note.paymentCondition === cond;
                          return (
                            <button
                              key={cond}
                              type="button"
                              onClick={() =>
                                setNote((prev) => ({ ...prev, paymentCondition: cond }))
                              }
                              className={`h-9 text-xs font-semibold rounded-lg border transition-colors ${
                                active
                                  ? 'bg-[#2B2B2B] text-white border-[#2B2B2B]'
                                  : 'bg-white text-[#6B6B6B] border-[#DDDDDD] hover:border-[#2B2B2B]'
                              }`}
                            >
                              {cond}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Dividir pago y referencias */}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] font-semibold text-[#6B6B6B]">
                          Pagos y referencias
                        </p>
                        <div className="flex items-center gap-2">
                          {reconciliation.state === 'due' && (
                            <button
                              type="button"
                              onClick={handleSyncPaymentToTotal}
                              className="text-[11px] font-semibold text-[#2B2B2B] underline"
                            >
                              Completar saldo
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={handleAddPaymentLine}
                            className="inline-flex items-center gap-1 h-8 px-2.5 text-[11px] font-semibold text-[#2B2B2B] bg-[#F3F3F3] border border-[#DDDDDD] hover:border-[#2B2B2B] rounded-lg"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Dividir pago</span>
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {effectivePayments.map((payment) => (
                          <div
                            key={payment.id}
                            className="grid grid-cols-12 gap-2 items-center bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg p-2"
                          >
                            <select
                              aria-label="Método de pago de la línea"
                              value={payment.method}
                              onChange={(e) =>
                                handleUpdatePayment(payment.id, {
                                  method: e.target.value as PaymentMethod,
                                })
                              }
                              className="col-span-5 sm:col-span-4 h-9 px-2 text-xs font-semibold bg-white border border-[#DDDDDD] rounded-md text-[#2B2B2B]"
                            >
                              {PAYMENT_METHODS.map((m) => (
                                <option key={m} value={m}>
                                  {m}
                                </option>
                              ))}
                            </select>

                            <SmartNumberInput
                              value={payment.amount}
                              min={0}
                              max={9999999}
                              ariaLabel="Monto de esta línea de pago"
                              onValueChange={(next) =>
                                handleUpdatePayment(payment.id, { amount: next })
                              }
                              className="col-span-5 sm:col-span-3 h-9 px-2 text-right text-xs font-mono font-bold bg-white border border-[#DDDDDD] rounded-md text-[#2B2B2B]"
                            />

                            <input
                              type="text"
                              value={payment.reference || ''}
                              onChange={(e) =>
                                handleUpdatePayment(payment.id, { reference: e.target.value })
                              }
                              placeholder="N° operación"
                              aria-label="Referencia u operación"
                              className="col-span-10 sm:col-span-4 h-9 px-2 text-xs bg-white border border-[#DDDDDD] rounded-md text-[#2B2B2B]"
                            />

                            {effectivePayments.length > 1 ? (
                              <button
                                type="button"
                                aria-label="Eliminar línea de pago"
                                onClick={() => handleRemovePaymentLine(payment.id)}
                                className="col-span-2 sm:col-span-1 h-9 flex items-center justify-center text-[#6B6B6B] hover:text-[#2B2B2B]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <div className="hidden sm:block sm:col-span-1" />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* IGV 18% Toggle */}
                    <div className="flex items-center justify-between gap-3 px-3 py-2.5 bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg">
                      <div>
                        <p className="text-xs font-semibold text-[#2B2B2B]">
                          Mostrar desglose de IGV (18%)
                        </p>
                        {igvPreview ? (
                          <p className="text-[11px] font-mono text-[#6B6B6B] mt-0.5">
                            Op. Gravada: S/ {formatAmount(igvPreview.taxableBase)} · IGV: S/{' '}
                            {formatAmount(igvPreview.igvAmount)}
                          </p>
                        ) : (
                          <p className="text-[11px] text-[#6B6B6B]">
                            Incluye Op. Gravada e IGV en el resumen del PDF
                          </p>
                        )}
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          checked={Boolean(note.showIgvBreakdown)}
                          onChange={(e) =>
                            setNote((prev) => ({
                              ...prev,
                              showIgvBreakdown: e.target.checked,
                            }))
                          }
                          className="sr-only peer"
                        />
                        <div className="w-10 h-6 bg-[#DDDDDD] peer-checked:bg-[#2B2B2B] rounded-full transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-4" />
                      </label>
                    </div>

                    {/* Observaciones */}
                    <div>
                      <label
                        htmlFor="sales-note-observations"
                        className="block text-[11px] font-semibold text-[#6B6B6B] mb-1"
                      >
                        Observaciones
                      </label>
                      <textarea
                        id="sales-note-observations"
                        rows={2}
                        value={note.notes}
                        onChange={(e) =>
                          setNote((prev) => ({ ...prev, notes: e.target.value }))
                        }
                        placeholder="Notas de entrega, horario, comentarios (opcional)…"
                        className="w-full px-3 py-2 text-sm bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] placeholder:text-[#6B6B6B]/70 focus:bg-white focus:outline-none focus:border-[#2B2B2B] resize-y"
                      />
                    </div>

                    {/* Separate "Anular nota" Action */}
                    <div className="pt-3 border-t border-[#DDDDDD] flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#2B2B2B]">
                          {isAnnulled ? 'Esta nota está marcada como ANULADA' : 'Anular nota de venta'}
                        </p>
                        <p className="text-[11px] text-[#6B6B6B]">
                          {isAnnulled
                            ? 'Puedes reactivarla y volverá al estado calculado según lo pagado.'
                            : 'Acción aparte para anular el comprobante sin borrarlo del historial.'}
                        </p>
                      </div>

                      {isAnnulled ? (
                        <button
                          type="button"
                          data-testid="reactivate-note-btn"
                          onClick={() => handleToggleAnnul(false)}
                          className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-[#2B2B2B] bg-white border border-[#2B2B2B] hover:bg-[#F3F3F3] rounded-lg transition-colors whitespace-nowrap"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Quitar anulación</span>
                        </button>
                      ) : confirmingAnnul ? (
                        <div className="inline-flex items-center gap-1.5 bg-[#F3F3F3] border border-[#2B2B2B] rounded-lg px-2.5 py-1.5">
                          <span className="text-xs font-semibold text-[#2B2B2B]">¿Anular?</span>
                          <button
                            type="button"
                            data-testid="confirm-annul-btn"
                            onClick={() => handleToggleAnnul(true)}
                            className="h-7 px-2.5 text-[11px] font-semibold text-white bg-[#2B2B2B] hover:bg-[#404040] rounded-md"
                          >
                            Sí, anular
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmingAnnul(false)}
                            className="h-7 px-2 text-[11px] font-semibold text-[#6B6B6B] bg-white border border-[#DDDDDD] rounded-md"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          data-testid="annul-note-btn"
                          onClick={() => setConfirmingAnnul(true)}
                          className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-[#6B6B6B] bg-white border border-[#DDDDDD] hover:border-[#2B2B2B] hover:text-[#2B2B2B] rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>Anular nota</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN: Live Scaled A4 Preview */}
          <div
            className={`xl:col-span-6 xl:sticky xl:top-20 ${
              mobileView === 'editor' ? 'hidden xl:block' : 'block'
            }`}
          >
            <div className="no-print flex items-center justify-between mb-2.5 px-1">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6B6B6B]">
                  Vista previa A4
                </span>
                <span className="text-[11px] text-[#DDDDDD]">·</span>
                <span className="text-[11px] font-mono font-bold text-[#2B2B2B]">
                  {docNumber}
                </span>
              </div>
              <span className="text-[11px] text-[#6B6B6B]">Idéntica al PDF</span>
            </div>

            <div className="bg-[#EBEBEB] border border-[#DDDDDD] rounded-xl p-3 sm:p-4 print:bg-white print:border-0 print:p-0">
              <ScaledA4Preview note={note} />
            </div>
          </div>
        </div>
      )}

      {/* Fixed Bottom Action Bar (Editor Only): Total + Descargar PDF */}
      {activeSubTab === 'editor' && (
        <div
          data-testid="sales-note-bottom-bar"
          className="no-print fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur border-t border-[#DDDDDD] shadow-[0_-4px_16px_rgba(43,43,43,0.06)]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div translate="no" className="notranslate min-w-0">
              <p className="text-[11px] font-semibold text-[#6B6B6B] leading-none">
                <span key={`bar-units-${totals.totalUnits}`}>
                  {`Total · ${totals.totalUnits} ${totals.totalUnits === 1 ? 'ud.' : 'uds.'} · `}
                </span>
                <span key={`bar-status-${statusDisplayLabel}`} className="font-bold text-[#2B2B2B]">
                  {statusDisplayLabel}
                </span>
              </p>
              <p
                key={`bar-total-${totals.grandTotal}`}
                data-testid="bottom-bar-total"
                className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#2B2B2B] leading-tight mt-0.5 truncate"
              >
                {`S/ ${formatAmount(totals.grandTotal)}`}
              </p>
            </div>

            <button
              type="button"
              data-testid="bottom-bar-download-pdf"
              onClick={() => void handleDownloadPdf()}
              disabled={exportingPdf || note.items.length === 0}
              className="inline-flex items-center justify-center gap-2 h-11 px-5 sm:px-6 text-sm font-semibold text-white bg-[#2B2B2B] hover:bg-[#404040] disabled:opacity-45 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>{exportingPdf ? 'Generando PDF…' : 'Descargar PDF'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
