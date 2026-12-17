import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { FilePlus2, Eye, Pencil, Save, Archive } from 'lucide-react';
import {
  type Catalog,
  type Product,
  type SalesNoteProfile,
} from '../lib/catalog';
import {
  type SaleNoteDocumentData,
  type SaleNoteItem,
  type SaleNotePayment,
  type SavedSaleNote,
  type SaleNoteStatus,
  type PaymentMethod,
  type RecentClientSuggestion,
  clampItemDiscount,
  computeAutoSaleNoteStatus,
  computeIgvBreakdown,
  computeNoteTotals,
  computePaymentReconciliation,
  createBlankManualItem,
  createDefaultClient,
  createDeliveryItem,
  createSaleNoteItemFromProduct,
  deleteSavedNoteFromList,
  extractRecentClientsFromSavedNotes,
  findFirstUnnamedItem,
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
import { SavedSalesNotesPanel } from './SavedSalesNotesPanel';
import { ScaledA4Preview } from './salesNote/ScaledA4Preview';
import { SalesNoteProductsSection } from './salesNote/SalesNoteProductsSection';
import { SalesNoteClientSection } from './salesNote/SalesNoteClientSection';
import { SalesNotePaymentSection } from './salesNote/SalesNotePaymentSection';
import { SalesNoteBottomBar } from './salesNote/SalesNoteBottomBar';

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
            <SalesNoteProductsSection
              items={note.items}
              totals={totals}
              query={query}
              dropdownOpen={dropdownOpen}
              highlightedIndex={highlightedIndex}
              searchResults={searchResults}
              addedQtyByProductId={addedQtyByProductId}
              productById={productById}
              expandedItemIds={expandedItemIds}
              highlightedItemId={highlightedItemId}
              unnamedItemIds={unnamedItemIds}
              searchContainerRef={searchContainerRef}
              searchInputRef={searchInputRef}
              itemNameInputRefs={itemNameInputRefs}
              onQueryChange={setQuery}
              onDropdownOpenChange={setDropdownOpen}
              onHighlightedIndexChange={setHighlightedIndex}
              onSearchKeyDown={handleSearchKeyDown}
              onAddCatalogProduct={handleAddCatalogProduct}
              onAddDeliveryItem={handleAddDeliveryItem}
              onAddManualItem={handleAddManualItem}
              onUpdateItem={handleUpdateItem}
              onRemoveItem={handleRemoveItem}
              onToggleItemExpanded={(id) =>
                setExpandedItemIds((prev) => ({
                  ...prev,
                  [id]: !prev[id],
                }))
              }
            />

            <SalesNoteClientSection
              series={note.series}
              correlative={note.correlative}
              client={note.client}
              seller={note.seller}
              issueDateTime={note.issueDateTime}
              dueDate={note.dueDate}
              clientSuggestions={clientSuggestions}
              clientDropdownOpen={clientDropdownOpen}
              clientMoreOpen={clientMoreOpen}
              extraClientFilledCount={extraClientFilledCount}
              clientContainerRef={clientContainerRef}
              onClientDropdownOpenChange={setClientDropdownOpen}
              onToggleClientMore={() => setClientMoreOpen((v) => !v)}
              onApplyClientSuggestion={handleApplyClientSuggestion}
              onUpdateClient={(patch) =>
                setNote((prev) => ({
                  ...prev,
                  client: { ...prev.client, ...patch },
                }))
              }
              onUpdateNoteMeta={(patch) =>
                setNote((prev) => ({
                  ...prev,
                  ...patch,
                }))
              }
            />

            <SalesNotePaymentSection
              paymentCondition={note.paymentCondition}
              showIgvBreakdown={Boolean(note.showIgvBreakdown)}
              notes={note.notes}
              totals={totals}
              reconciliation={reconciliation}
              effectivePayments={effectivePayments}
              activePaymentMethod={activePaymentMethod}
              isSingleAutoPaid={isSingleAutoPaid}
              isSplitPayment={isSplitPayment}
              isAnnulled={isAnnulled}
              statusDisplayLabel={statusDisplayLabel}
              paymentMoreOpen={paymentMoreOpen}
              extraPaymentFilledCount={extraPaymentFilledCount}
              confirmingAnnul={confirmingAnnul}
              igvPreview={igvPreview}
              onTogglePaymentMore={() => setPaymentMoreOpen((v) => !v)}
              onSelectPaymentMethod={handleQuickSelectPaymentMethod}
              onSetFullPaid={handleSetFullPaid}
              onSetCustomPaidAmount={handleSetCustomPaidAmount}
              onSetPaymentCondition={(cond) =>
                setNote((prev) => ({ ...prev, paymentCondition: cond }))
              }
              onSyncPaymentToTotal={handleSyncPaymentToTotal}
              onAddPaymentLine={handleAddPaymentLine}
              onUpdatePayment={handleUpdatePayment}
              onRemovePaymentLine={handleRemovePaymentLine}
              onToggleIgv={(checked) =>
                setNote((prev) => ({
                  ...prev,
                  showIgvBreakdown: checked,
                }))
              }
              onNotesChange={(nextNotes) =>
                setNote((prev) => ({ ...prev, notes: nextNotes }))
              }
              onSetConfirmingAnnul={setConfirmingAnnul}
              onToggleAnnul={handleToggleAnnul}
            />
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
        <SalesNoteBottomBar
          totalUnits={totals.totalUnits}
          grandTotal={totals.grandTotal}
          statusDisplayLabel={statusDisplayLabel}
          exportingPdf={exportingPdf}
          disabled={exportingPdf || note.items.length === 0}
          onDownloadPdf={() => void handleDownloadPdf()}
        />
      )}
    </div>
  );
}
