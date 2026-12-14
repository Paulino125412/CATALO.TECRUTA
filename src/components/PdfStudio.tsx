import React, { useState, useMemo, useEffect } from 'react';
import {
  Download,
  Image as ImageIcon,
  LayoutGrid,
  Palette,
  BookOpen,
  ListChecks,
  Search,
  Edit3,
  RotateCcw,
  Star,
  QrCode,
  Tag,
  Layers,
  CheckSquare,
  Sparkles,
  Phone,
  X,
  ArrowRight,
  SlidersHorizontal,
} from 'lucide-react';
import {
  type Catalog,
  type Card,
  type Product,
  type PdfDesignSettings,
  type PdfThemeId,
  type PdfLayoutMode,
  type PdfFontScale,
  type PdfCoverStyle,
  type PdfStockDisplayMode,
  type PdfScopeMode,
  type ImageCardFormat,
  defaultPdfDesign,
  defaultClosingSteps,
  cardsFor,
  sections,
  money,
  norm,
  imageSource,
  validWhatsapps,
  formatPhoneDisplay,
  pickCoverShowcaseProducts,
  availableBrandsFor,
  filterCardsByScope,
  filterCardsForPicker,
  resolveEffectiveCoverCopy,
  resolveImageExportCards,
} from '../lib/catalog';
import { PDF_PALETTES } from '../lib/pdf';
import { PdfPreview, type WorkFormatMode, type PreviewTab } from './PdfPreview';

type PdfConfigTab = 'pages_data' | 'cover' | 'closing_whatsapp';

type Props = {
  data: Catalog;
  downloading: boolean;
  downloadingImage: boolean;
  progress: string;
  onDownloadPdf: () => void;
  onDownloadImage: (cardsOverride?: Card | Card[]) => void;
  onUpdatePdfDesign: (partial: Partial<PdfDesignSettings>) => void;
  onEditProduct: (p: Product) => void;
  onUpdateWhatsapps: (whatsapps: string[]) => void;
  onOpenCatalog: () => void;
};

export function PdfStudio({
  data,
  downloading,
  downloadingImage,
  progress,
  onDownloadPdf,
  onDownloadImage,
  onUpdatePdfDesign,
  onEditProduct,
  onUpdateWhatsapps,
  onOpenCatalog,
}: Props) {
  const [workMode, setWorkMode] = useState<WorkFormatMode>('pdf');
  const [pdfTab, setPdfTab] = useState<PdfConfigTab>('pages_data');
  const [previewTab, setPreviewTab] = useState<PreviewTab>('cover');
  const [previewPageIndex, setPreviewPageIndex] = useState(0);
  const [editingWhatsapps, setEditingWhatsapps] = useState(false);
  const [whatsappDraft, setWhatsappDraft] = useState('');

  // Scoped search filters
  const [configSearch, setConfigSearch] = useState('');
  const [scopeProductSearch, setScopeProductSearch] = useState('');
  const [coverProductSearch, setCoverProductSearch] = useState('');

  // Image mode filters
  const [imageSearch, setImageSearch] = useState('');
  const [imageBrandFilter, setImageBrandFilter] = useState<string>('all');
  const [selectedImageCardId, setSelectedImageCardId] = useState<string>('');

  const [qrPreviewUrl, setQrPreviewUrl] = useState<string>('');

  const s = data.settings;
  const cfg: PdfDesignSettings = useMemo(
    () => ({
      ...defaultPdfDesign,
      ...(s.pdfDesign || {}),
      closingSteps:
        Array.isArray(s.pdfDesign?.closingSteps) && s.pdfDesign.closingSteps.length > 0
          ? s.pdfDesign.closingSteps
          : defaultClosingSteps,
    }),
    [s.pdfDesign]
  );

  const pal = PDF_PALETTES[cfg.theme] || PDF_PALETTES.tecruta_signature;
  const cur = cfg.currencySymbol || 'S/';
  const activePhones = useMemo(() => validWhatsapps(s.whatsapps), [s.whatsapps]);

  const allCards = useMemo(
    () => cardsFor(data.products, s, cfg.includeOutOfStock),
    [data.products, s, cfg.includeOutOfStock]
  );

  const availableBrands = useMemo(() => availableBrandsFor(allCards), [allCards]);

  const filteredCards = useMemo(
    () => filterCardsByScope(allCards, cfg),
    [allCards, cfg]
  );

  const effectiveCopy = useMemo(
    () => resolveEffectiveCoverCopy(cfg, filteredCards),
    [cfg, filteredCards]
  );

  const activeImageCards = useMemo(() => {
    const resolved = resolveImageExportCards(allCards, filteredCards, cfg.imageProductIds || []);
    if (
      resolved.length > 0 &&
      (!cfg.imageProductIds || cfg.imageProductIds.length === 0) &&
      selectedImageCardId
    ) {
      const single =
        filteredCards.find((c) => c.id === selectedImageCardId) ||
        allCards.find((c) => c.id === selectedImageCardId);
      if (single) return [single];
    }
    return resolved;
  }, [allCards, filteredCards, cfg.imageProductIds, selectedImageCardId]);

  const isMultiProductImage = activeImageCards.length >= 2;

  const coverShowcaseProducts = useMemo(
    () => pickCoverShowcaseProducts(filteredCards, data.products, cfg.coverProductIds || []),
    [filteredCards, data.products, cfg.coverProductIds]
  );

  const cardsPerPage = useMemo(() => {
    if (cfg.layoutMode === 'one_detailed') return 1;
    if (cfg.layoutMode === 'three_columns') return 3;
    if (cfg.layoutMode === 'compact_grid_4' || cfg.layoutMode === 'compact_list') return 4;
    if (cfg.layoutMode === 'six_compact') return 6;
    return 2;
  }, [cfg.layoutMode]);

  const totalProductPages = Math.max(1, Math.ceil(filteredCards.length / cardsPerPage));
  const safePageIndex = Math.min(previewPageIndex, totalProductPages - 1);
  const currentPageCards = useMemo(
    () =>
      filteredCards.slice(
        safePageIndex * cardsPerPage,
        safePageIndex * cardsPerPage + cardsPerPage
      ),
    [filteredCards, safePageIndex, cardsPerPage]
  );

  useEffect(() => {
    let active = true;
    const target =
      cfg.qrTargetType === 'whatsapp'
        ? `https://wa.me/51${activePhones[0] || '970855278'}`
        : cfg.qrTargetType === 'custom' && cfg.qrCustomUrl
        ? cfg.qrCustomUrl
        : 'https://www.tecruta.com';

    import('qrcode')
      .then((QRCode) => QRCode.toDataURL(target, { width: 220, margin: 1 }))
      .then((url) => {
        if (active) setQrPreviewUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [cfg.qrTargetType, cfg.qrCustomUrl, activePhones]);

  function switchWorkMode(mode: WorkFormatMode) {
    setWorkMode(mode);
    if (mode === 'image') {
      setPreviewTab('image');
    } else if (previewTab === 'image') {
      setPreviewTab(pdfTab === 'cover' ? 'cover' : pdfTab === 'closing_whatsapp' ? 'closing' : 'products');
    }
  }

  function handlePdfConfigTabChange(nextTab: PdfConfigTab) {
    setPdfTab(nextTab);
    setPreviewTab(
      nextTab === 'cover' ? 'cover' : nextTab === 'closing_whatsapp' ? 'closing' : 'products'
    );
  }

  function handlePreviewPdfTabSelect(tab: 'cover' | 'products' | 'closing') {
    setPreviewTab(tab);
    setPdfTab(tab === 'cover' ? 'cover' : tab === 'closing' ? 'closing_whatsapp' : 'pages_data');
  }

  function handleScopeModeChange(nextMode: PdfScopeMode) {
    setPreviewPageIndex(0);
    if (nextMode === 'all') {
      onUpdatePdfDesign({
        scopeMode: 'all',
        includedBrands: [],
        includedSections: [],
        includedProductIds: [],
      });
      return;
    }
    if (nextMode === 'brand') {
      const nextBrands =
        cfg.includedBrands.length > 0
          ? cfg.includedBrands
          : availableBrands[0]
          ? [availableBrands[0].brand]
          : [];
      onUpdatePdfDesign({
        scopeMode: 'brand',
        includedBrands: nextBrands,
        includedSections: [],
        includedProductIds: [],
      });
      return;
    }
    if (nextMode === 'category') {
      const nextSecs =
        cfg.includedSections.length > 0 ? cfg.includedSections : [sections[0][0]];
      onUpdatePdfDesign({
        scopeMode: 'category',
        includedSections: nextSecs,
        includedBrands: [],
        includedProductIds: [],
      });
      return;
    }
    if (nextMode === 'products') {
      const defaultProdIds =
        cfg.includedProductIds.length > 0
          ? cfg.includedProductIds
          : allCards[0]
          ? [allCards[0].variants[0].id]
          : [];
      onUpdatePdfDesign({
        scopeMode: 'products',
        includedProductIds: defaultProdIds,
        includedBrands: [],
        includedSections: [],
      });
      if (allCards[0]) setSelectedImageCardId(allCards[0].id);
      return;
    }
    onUpdatePdfDesign({
      scopeMode: 'all',
      includedBrands: [],
      includedSections: [],
      includedProductIds: [],
    });
  }

  function toggleBrandScope(brandName: string) {
    const exists = cfg.includedBrands.some((b) => norm(b) === norm(brandName));
    const next = exists
      ? cfg.includedBrands.filter((b) => norm(b) !== norm(brandName))
      : [...cfg.includedBrands, brandName];
    setPreviewPageIndex(0);
    onUpdatePdfDesign({
      scopeMode: 'brand',
      includedBrands: next,
      includedSections: [],
    });
  }

  function selectSingleBrandScope(brandName: string) {
    setPreviewPageIndex(0);
    onUpdatePdfDesign({
      scopeMode: 'brand',
      includedBrands: [brandName],
      includedSections: [],
    });
  }

  function toggleIncludedSection(secId: string) {
    const current = cfg.includedSections;
    const next = current.includes(secId)
      ? current.filter((x) => x !== secId)
      : [...current, secId];
    setPreviewPageIndex(0);
    onUpdatePdfDesign({
      scopeMode: 'category',
      includedSections: next,
      includedBrands: [],
    });
  }

  function selectSingleSectionScope(secId: string) {
    setPreviewPageIndex(0);
    onUpdatePdfDesign({
      scopeMode: 'category',
      includedSections: [secId],
      includedBrands: [],
    });
  }

  function toggleIncludedProductCard(card: Card) {
    const varIds = card.variants.map((v) => v.id);
    const isSelected =
      cfg.includedProductIds.includes(card.id) ||
      varIds.some((id) => cfg.includedProductIds.includes(id));

    let next: string[];
    if (isSelected) {
      next = cfg.includedProductIds.filter((id) => id !== card.id && !varIds.includes(id));
    } else {
      next = [...cfg.includedProductIds, card.variants[0].id];
      setSelectedImageCardId(card.id);
    }
    setPreviewPageIndex(0);
    onUpdatePdfDesign({ scopeMode: 'products', includedProductIds: next });
  }

  function toggleImageProductCard(card: Card) {
    const currentIds =
      cfg.imageProductIds && cfg.imageProductIds.length > 0
        ? cfg.imageProductIds
        : activeImageCards.map((c) => c.id);
    const varIds = card.variants.map((v) => v.id);
    const isSelected =
      currentIds.includes(card.id) || varIds.some((id) => currentIds.includes(id));

    let next: string[];
    if (isSelected) {
      next = currentIds.filter((id) => id !== card.id && !varIds.includes(id));
      if (next.length === 0) {
        next = [card.id];
      }
    } else {
      next = [...currentIds, card.id].slice(-4);
    }
    setSelectedImageCardId(card.id);
    setPreviewTab('image');
    onUpdatePdfDesign({ imageProductIds: next });
  }

  function selectOnlyOneImageCard(card: Card) {
    setSelectedImageCardId(card.id);
    setPreviewTab('image');
    onUpdatePdfDesign({ imageProductIds: [card.id] });
  }

  function setImageProductCountPreset(count: 1 | 2 | 3 | 4) {
    const pool = filteredCards.length > 0 ? filteredCards : allCards;
    const picked = pool.slice(0, count).map((c) => c.id);
    if (picked[0]) setSelectedImageCardId(picked[0]);
    setPreviewTab('image');
    onUpdatePdfDesign({ imageProductIds: picked });
  }

  function toggleCoverProduct(productId: string) {
    const current = cfg.coverProductIds || [];
    if (current.includes(productId)) {
      onUpdatePdfDesign({ coverProductIds: current.filter((id) => id !== productId) });
    } else {
      const next = [...current, productId].slice(-4);
      onUpdatePdfDesign({ coverProductIds: next });
    }
  }

  function updateClosingStep(
    index: number,
    partial: { num?: string; title?: string; desc?: string }
  ) {
    const nextSteps = cfg.closingSteps.map((st, idx) =>
      idx === index ? { ...st, ...partial } : st
    );
    onUpdatePdfDesign({ closingSteps: nextSteps });
  }

  const scopeProductCandidates = useMemo(
    () => filterCardsForPicker(allCards, scopeProductSearch),
    [allCards, scopeProductSearch]
  );

  const imageCandidateCards = useMemo(
    () => filterCardsForPicker(allCards, imageSearch, imageBrandFilter),
    [allCards, imageSearch, imageBrandFilter]
  );

  const coverCandidateProducts = useMemo(() => {
    const pool = filteredCards.length > 0 ? filteredCards : allCards;
    return filterCardsForPicker(pool, coverProductSearch);
  }, [filteredCards, allCards, coverProductSearch]);

  const themeOrder: PdfThemeId[] = [
    'tecruta_signature',
    'editorial_light',
    'executive_dark',
    'cyber_night',
    'emerald_pro',
    'crimson_energy',
  ];

  const qConfig = norm(configSearch.trim());
  const isSearchingConfig = qConfig.length > 0;
  function matchesConfigSearch(keywords: string): boolean {
    if (!isSearchingConfig) return true;
    return norm(keywords).includes(qConfig);
  }

  return (
    <div className="space-y-5">
      {/* ==================== BARRA ÚNICA DE MODO, PALETA Y EXPORTACIÓN ==================== */}
      <section
        aria-label="Modo de exportación, paleta y descarga"
        className="bg-white border border-slate-200 rounded-xl p-3.5 sm:px-5 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
      >
        {/* 1. Selector de Formato Único (solo botones semánticos) */}
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          <div
            role="tablist"
            aria-label="Formato de exportación"
            className="grid grid-cols-2 w-full sm:w-auto sm:inline-flex p-1 bg-slate-100 rounded-lg gap-1 sm:gap-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={workMode === 'pdf'}
              onClick={() => switchWorkMode('pdf')}
              className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 text-xs font-extrabold rounded-md transition-colors whitespace-nowrap ${
                workMode === 'pdf'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Catálogo PDF</span>
              <span
                className={`font-mono tabular-nums text-[11px] ${
                  workMode === 'pdf' ? 'text-[#FFD02C]' : 'text-slate-400'
                }`}
              >
                {filteredCards.length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={workMode === 'image'}
              onClick={() => switchWorkMode('image')}
              className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 text-xs font-extrabold rounded-md transition-colors whitespace-nowrap ${
                workMode === 'image'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">PNG (1–4)</span>
              <span className="hidden sm:inline">Imagen PNG (1–4)</span>
              <span
                className={`font-mono tabular-nums text-[11px] ${
                  workMode === 'image' ? 'text-emerald-200' : 'text-slate-400'
                }`}
              >
                {activeImageCards.length}/4
              </span>
            </button>
          </div>

          <div className="hidden sm:block text-xs text-slate-600 min-w-0">
            <span className="font-bold text-slate-900 truncate block">
              {workMode === 'pdf'
                ? `${effectiveCopy.line1} ${effectiveCopy.line2}`
                : activeImageCards.length === 1
                ? activeImageCards[0]?.title || 'Ficha HD'
                : `${activeImageCards.length} productos en cuadrícula`}
            </span>
            <span className="text-[11px] text-slate-500 font-mono tabular-nums">
              {workMode === 'pdf'
                ? `${filteredCards.length} fichas · ${totalProductPages} págs. de productos`
                : isMultiProductImage
                ? 'Descripción compacta automática'
                : 'Descripción 100% completa'}
            </span>
          </div>
        </div>

        {/* 2. Paleta de Colores (Único lugar) + Botón Único de Descarga */}
        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
          <div
            className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-lg"
            title="Paleta de color para PDF e Imagen PNG"
          >
            <Palette className="w-3.5 h-3.5 text-slate-500 mr-0.5 shrink-0" />
            {themeOrder.map((themeKey) => {
              const pItem = PDF_PALETTES[themeKey];
              const active = cfg.theme === themeKey;
              return (
                <button
                  key={themeKey}
                  type="button"
                  onClick={() => onUpdatePdfDesign({ theme: themeKey })}
                  title={pItem.name}
                  aria-label={`Color: ${pItem.name}`}
                  className={`w-5 h-5 rounded-full border transition-transform ${
                    active
                      ? 'scale-110 ring-2 ring-[#0752CE] border-white'
                      : 'border-black/15 opacity-75 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: pItem.coverPrimary }}
                />
              );
            })}
          </div>

          {workMode === 'pdf' ? (
            <button
              type="button"
              onClick={onDownloadPdf}
              disabled={downloading || filteredCards.length === 0}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-extrabold text-slate-950 bg-[#FFD02C] hover:bg-[#FACC15] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>
                {downloading
                  ? progress || 'Generando PDF…'
                  : `Descargar PDF (${filteredCards.length})`}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onDownloadImage(activeImageCards)}
              disabled={downloadingImage || activeImageCards.length === 0}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <ImageIcon className="w-4 h-4" />
              <span>
                {downloadingImage
                  ? 'Generando PNG…'
                  : `Descargar PNG (${activeImageCards.length})`}
              </span>
            </button>
          )}
        </div>
      </section>

      {/* ==================== ÁREA PRINCIPAL: CONFIGURACIÓN (IZQUIERDA) | VISTA PREVIA (DERECHA) ==================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* COLUMNA IZQUIERDA */}
        <div className="lg:col-span-5 space-y-4">
          {/* ==================== MODO IMAGEN PNG (1 A 4 PRODUCTOS) ==================== */}
          {workMode === 'image' && (
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
              {/* Paso 1: Cantidad y Tamaño */}
              <div className="p-4 sm:p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                    1. Cantidad y Tamaño de Imagen
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    {isMultiProductImage ? 'Desc. compacta' : 'Desc. 100% completa'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { count: 1 as const, title: '1 Prod.', sub: 'Completa' },
                    { count: 2 as const, title: '2 Prods.', sub: 'Compacta' },
                    { count: 3 as const, title: '3 Prods.', sub: 'Compacta' },
                    { count: 4 as const, title: '4 Prods.', sub: '2×2' },
                  ].map((btn) => {
                    const active = activeImageCards.length === btn.count;
                    return (
                      <button
                        key={btn.count}
                        type="button"
                        onClick={() => setImageProductCountPreset(btn.count)}
                        className={`p-2 rounded-lg border text-left transition-colors ${
                          active
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-300'
                        }`}
                      >
                        <div className="text-xs font-extrabold">{btn.title}</div>
                        <div
                          className={`text-[10px] ${
                            active ? 'text-emerald-100' : 'text-slate-500'
                          }`}
                        >
                          {btn.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'landscape_hd', label: 'Horizontal', sub: '1600×1000' },
                    { id: 'square_post', label: 'Cuadrado', sub: '1200×1200' },
                    { id: 'story_vertical', label: 'Vertical', sub: '1080×1600' },
                  ].map((fmt) => {
                    const active = (cfg.imageFormat || 'landscape_hd') === fmt.id;
                    return (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() =>
                          onUpdatePdfDesign({ imageFormat: fmt.id as ImageCardFormat })
                        }
                        className={`p-2 rounded-lg border text-center transition-colors ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-[11px] font-extrabold">{fmt.label}</div>
                        <div
                          className={`text-[10px] font-mono ${
                            active ? 'text-slate-300' : 'text-slate-400'
                          }`}
                        >
                          {fmt.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Paso 2: Datos visibles en la imagen (misma configuración global, accesible directo aquí) */}
              <div className="p-4 sm:p-5 space-y-2.5">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 block">
                  2. Datos visibles en la imagen
                </span>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {[
                    { key: 'showPrices' as const, label: 'Precio' },
                    { key: 'showStockCount' as const, label: 'Stock' },
                    { key: 'showSku' as const, label: 'SKU' },
                    { key: 'showDescription' as const, label: 'Descripción' },
                    { key: 'showSpecs' as const, label: 'Especificaciones' },
                    { key: 'showBrandBadge' as const, label: 'Marca' },
                  ].map((item) => {
                    const active = cfg[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => onUpdatePdfDesign({ [item.key]: !active })}
                        className={`px-2.5 py-1.5 rounded-lg border font-bold transition-colors ${
                          active
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : 'bg-white text-slate-500 border-slate-200 hover:text-slate-800'
                        }`}
                      >
                        {active ? '✓ ' : ''}
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Paso 3: Productos elegidos + Buscador para sumar/reemplazar */}
              <div className="p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                    3. Productos en tu imagen ({activeImageCards.length}/4)
                  </span>
                  {activeImageCards.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setImageProductCountPreset(1)}
                      className="text-[11px] font-bold text-emerald-700 hover:underline"
                    >
                      Dejar solo 1
                    </button>
                  )}
                </div>

                {/* Lista compacta de seleccionados */}
                <div className="space-y-1.5">
                  {activeImageCards.map((ic, idx) => {
                    const p0 = ic.variants[0];
                    return (
                      <div
                        key={ic.id}
                        className="p-2 rounded-lg bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span className="w-5 h-5 rounded-full bg-emerald-700 text-white font-mono text-[10px] font-extrabold flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <img
                            src={imageSource(p0)}
                            alt={ic.title}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 object-contain rounded bg-white border border-slate-200 p-0.5 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-slate-900 truncate">{ic.title}</div>
                            <div className="text-[10px] text-slate-500 font-mono">
                              {p0.brand} · {money(p0.price, cur)}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEditProduct(p0)}
                            title="Editar producto completo"
                            aria-label={`Editar ${ic.title}`}
                            className="p-1.5 rounded bg-white border border-slate-200 text-[#0752CE] hover:bg-blue-50"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {activeImageCards.length > 1 && (
                            <button
                              type="button"
                              onClick={() => toggleImageProductCard(ic)}
                              title="Quitar de la imagen"
                              aria-label={`Quitar ${ic.title}`}
                              className="p-1.5 rounded bg-white border border-slate-200 text-rose-600 hover:bg-rose-50"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Buscador para elegir o sumar hasta 4 */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  <div className="sm:col-span-2 flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg">
                    <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      value={imageSearch}
                      onChange={(e) => setImageSearch(e.target.value)}
                      placeholder="Buscar producto o SKU…"
                      aria-label="Buscar producto para imagen PNG"
                      className="w-full text-xs bg-transparent focus:outline-none"
                    />
                  </div>
                  <select
                    aria-label="Filtrar por marca para imagen"
                    value={imageBrandFilter}
                    onChange={(e) => setImageBrandFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-700"
                  >
                    <option value="all">Todas ({allCards.length})</option>
                    {availableBrands.map((b) => (
                      <option key={b.brand} value={b.brand}>
                        {b.brand} ({b.cardCount})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {imageCandidateCards.slice(0, 50).map((card) => {
                    const p0 = card.variants[0];
                    const inPngIndex = activeImageCards.findIndex((ic) => ic.id === card.id);
                    const isSelected = inPngIndex !== -1;

                    return (
                      <div
                        key={card.id}
                        className={`p-2 flex items-center justify-between gap-2 text-xs ${
                          isSelected ? 'bg-emerald-50/70' : 'bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <img
                            src={imageSource(p0)}
                            alt={card.title}
                            referrerPolicy="no-referrer"
                            className="w-7 h-7 object-contain rounded bg-white border border-slate-200 p-0.5 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-slate-900 truncate">{card.title}</div>
                            <div className="text-[10px] text-slate-500 font-mono">
                              {p0.brand} · {money(p0.price, cur)}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => selectOnlyOneImageCard(card)}
                            className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[10px] font-bold text-slate-700"
                          >
                            Solo este
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleImageProductCard(card)}
                            className={`px-2 py-1 rounded text-[10px] font-extrabold ${
                              isSelected
                                ? 'bg-emerald-700 text-white'
                                : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                            }`}
                          >
                            {isSelected ? `✓ #${inPngIndex + 1}` : '+ Sumar'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ==================== MODO CATÁLOGO PDF ==================== */}
          {workMode === 'pdf' && (
            <>
              {/* BLOQUE 1: QUÉ PRODUCTOS EXPORTAR */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#0752CE]">
                    1. Qué incluir en el PDF
                  </span>
                  {cfg.scopeMode !== 'all' && (
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0752CE] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cfg.autoAdaptTitleByScope}
                        onChange={(e) =>
                          onUpdatePdfDesign({ autoAdaptTitleByScope: e.target.checked })
                        }
                        className="rounded text-[#0752CE]"
                      />
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Auto-título</span>
                    </label>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    {
                      id: 'all' as PdfScopeMode,
                      label: 'Todo',
                      sub: `${allCards.length} fichas`,
                      icon: BookOpen,
                    },
                    {
                      id: 'brand' as PdfScopeMode,
                      label: 'Por Marca',
                      sub: 'Ej. Anker',
                      icon: Tag,
                    },
                    {
                      id: 'category' as PdfScopeMode,
                      label: 'Categoría',
                      sub: 'Ej. Baterías',
                      icon: Layers,
                    },
                    {
                      id: 'products' as PdfScopeMode,
                      label: 'Productos',
                      sub: 'Manual',
                      icon: CheckSquare,
                    },
                  ].map((m) => {
                    const Icon = m.icon;
                    const active = cfg.scopeMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleScopeModeChange(m.id)}
                        className={`p-2 rounded-lg border text-left transition-colors ${
                          active
                            ? 'bg-[#0752CE] text-white border-[#0752CE]'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-extrabold">
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{m.label}</span>
                        </div>
                        <div
                          className={`text-[10px] mt-0.5 font-mono ${
                            active ? 'text-blue-100' : 'text-slate-500'
                          }`}
                        >
                          {m.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {cfg.scopeMode === 'brand' && (
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-600">
                        Clic para elegir marca (+ para sumar varias):
                      </span>
                      <span className="font-bold text-[#0752CE]">{effectiveCopy.line2}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                      {availableBrands.map((b) => {
                        const selected = cfg.includedBrands.some(
                          (item) => norm(item) === norm(b.brand)
                        );
                        return (
                          <div
                            key={b.brand}
                            className={`inline-flex items-center rounded-md border text-xs overflow-hidden ${
                              selected
                                ? 'bg-[#0752CE] text-white border-[#0752CE] font-bold'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => selectSingleBrandScope(b.brand)}
                              className="px-2.5 py-1 text-left"
                            >
                              <span>{b.brand}</span>
                              <span
                                className={`ml-1 text-[10px] font-mono ${
                                  selected ? 'text-blue-100' : 'text-slate-400'
                                }`}
                              >
                                ({b.cardCount})
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleBrandScope(b.brand)}
                              title="Sumar o quitar otra marca"
                              className={`px-1.5 py-1 border-l text-[10px] font-mono ${
                                selected
                                  ? 'border-blue-400/50 hover:bg-blue-800 text-white'
                                  : 'border-slate-200 hover:bg-slate-200 text-slate-500'
                              }`}
                            >
                              {selected ? '✓' : '+'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {cfg.scopeMode === 'category' && (
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-600">
                        Clic para elegir categoría (+ para sumar varias):
                      </span>
                      <span className="font-bold text-[#0752CE]">{effectiveCopy.line2}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {sections.map(([secId, secTitle]) => {
                        const count = allCards.filter((c) => c.section === secId).length;
                        if (count === 0) return null;
                        const selected = cfg.includedSections.includes(secId);
                        return (
                          <div
                            key={secId}
                            className={`inline-flex items-center rounded-md border text-xs overflow-hidden ${
                              selected
                                ? 'bg-[#0752CE] text-white border-[#0752CE] font-bold'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => selectSingleSectionScope(secId)}
                              className="px-2.5 py-1 text-left"
                            >
                              <span>{secTitle}</span>
                              <span
                                className={`ml-1 text-[10px] font-mono ${
                                  selected ? 'text-blue-100' : 'text-slate-400'
                                }`}
                              >
                                ({count})
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleIncludedSection(secId)}
                              title="Sumar o quitar otra categoría"
                              className={`px-1.5 py-1 border-l text-[10px] font-mono ${
                                selected
                                  ? 'border-blue-400/50 hover:bg-blue-800 text-white'
                                  : 'border-slate-200 hover:bg-slate-200 text-slate-500'
                              }`}
                            >
                              {selected ? '✓' : '+'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {cfg.scopeMode === 'products' && (
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800">
                        Elegidos: {filteredCards.length}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdatePdfDesign({
                              scopeMode: 'products',
                              includedProductIds: allCards.slice(0, 6).map((c) => c.variants[0].id),
                            })
                          }
                          className="text-[11px] font-bold text-[#0752CE] hover:underline"
                        >
                          Top 6
                        </button>
                        <span className="text-slate-300">|</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdatePdfDesign({ scopeMode: 'products', includedProductIds: [] })
                          }
                          className="text-[11px] font-bold text-slate-500 hover:text-slate-800"
                        >
                          Limpiar
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg">
                      <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input
                        type="text"
                        value={scopeProductSearch}
                        onChange={(e) => setScopeProductSearch(e.target.value)}
                        placeholder="Buscar cualquier producto o SKU…"
                        className="w-full text-xs bg-transparent focus:outline-none"
                      />
                    </div>

                    <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
                      {scopeProductCandidates.slice(0, 60).map((card) => {
                        const p0 = card.variants[0];
                        const selected =
                          cfg.includedProductIds.includes(card.id) ||
                          card.variants.some((v) => cfg.includedProductIds.includes(v.id));
                        return (
                          <label
                            key={card.id}
                            className={`p-2 flex items-center justify-between gap-2 text-xs cursor-pointer ${
                              selected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <input
                                type="checkbox"
                                checked={selected}
                                onChange={() => toggleIncludedProductCard(card)}
                                className="rounded text-[#0752CE]"
                              />
                              <img
                                src={imageSource(p0)}
                                alt={card.title}
                                referrerPolicy="no-referrer"
                                className="w-7 h-7 object-contain rounded bg-white border border-slate-200 p-0.5 shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="font-bold text-slate-900 truncate">{card.title}</div>
                                <div className="text-[10px] text-slate-500 font-mono">
                                  {p0.brand} · {money(p0.price, cur)}
                                </div>
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* BLOQUE 2: PERSONALIZACIÓN (3 PESTAÑAS ÚNICAS, SIN DUPLICADOS) */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-3 bg-slate-50 border-b border-slate-200 space-y-2.5">
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-300 rounded-lg">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#0752CE] shrink-0" />
                    <input
                      type="text"
                      value={configSearch}
                      onChange={(e) => setConfigSearch(e.target.value)}
                      placeholder="Buscar opción (precio, stock, QR, portada, filas…)"
                      aria-label="Buscar opción del PDF"
                      className="w-full text-xs bg-transparent focus:outline-none"
                    />
                    {configSearch && (
                      <button
                        type="button"
                        onClick={() => setConfigSearch('')}
                        className="text-slate-400 hover:text-slate-700"
                        aria-label="Limpiar búsqueda de opciones"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {!isSearchingConfig && (
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        {
                          id: 'pages_data' as PdfConfigTab,
                          shortLabel: '1. Diseño',
                          label: '1. Diseño y Datos',
                          icon: LayoutGrid,
                        },
                        {
                          id: 'cover' as PdfConfigTab,
                          shortLabel: '2. Portada',
                          label: '2. Portada',
                          icon: BookOpen,
                        },
                        {
                          id: 'closing_whatsapp' as PdfConfigTab,
                          shortLabel: '3. Cierre/QR',
                          label: '3. Cierre y QR',
                          icon: ListChecks,
                        },
                      ].map((tab) => {
                        const Icon = tab.icon;
                        const active = pdfTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => handlePdfConfigTabChange(tab.id)}
                            className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 py-2 px-1.5 sm:px-2 rounded-lg text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap ${
                              active
                                ? 'bg-[#0752CE] text-white'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-white'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span className="sm:hidden">{tab.shortLabel}</span>
                            <span className="hidden sm:inline">{tab.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="p-4 sm:p-5 divide-y divide-slate-200 space-y-4">
                  {/* -------------------- TAB 1: DISEÑO Y DATOS (ÚNICO LUGAR DE INTERRUPTORES) -------------------- */}
                  {(pdfTab === 'pages_data' || isSearchingConfig) && (
                    <div className="space-y-5">
                      {/* Distribución */}
                      {matchesConfigSearch(
                        'distribucion por pagina hojas columnas filas fichas layout 1 2 3 4 6'
                      ) && (
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                              Fichas por página
                            </span>
                            <span className="text-[11px] font-mono font-bold text-[#0752CE]">
                              {cardsPerPage} por hoja
                            </span>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {[
                              { id: 'one_detailed', badge: '1/pág', title: '1 Gigante', cols: 1, rows: 1 },
                              { id: 'two_per_page', badge: '2/pág', title: '2 Lado a lado', cols: 2, rows: 1 },
                              { id: 'two_stacked', badge: '2/pág', title: '2 Horizontales', cols: 1, rows: 2 },
                              { id: 'three_columns', badge: '3/pág', title: '3 Columnas', cols: 3, rows: 1 },
                              { id: 'compact_grid_4', badge: '4/pág', title: '4 Cuadrícula', cols: 2, rows: 2 },
                              { id: 'six_compact', badge: '6/pág', title: '6 Compactas', cols: 3, rows: 2 },
                            ].map((m) => {
                              const active =
                                cfg.layoutMode === m.id ||
                                (cfg.layoutMode === 'compact_list' && m.id === 'compact_grid_4');
                              return (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => {
                                    onUpdatePdfDesign({ layoutMode: m.id as PdfLayoutMode });
                                    setPreviewPageIndex(0);
                                    setPreviewTab('products');
                                  }}
                                  className={`p-2 rounded-lg border text-left transition-all ${
                                    active
                                      ? 'border-[#0752CE] bg-blue-50/90 text-[#0752CE] shadow-xs'
                                      : 'border-slate-200 hover:border-slate-300 bg-white text-slate-800'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1.5 mb-1">
                                    <span className="text-[10px] font-mono font-bold opacity-80">
                                      {m.badge}
                                    </span>
                                    <div
                                      className={`w-7 h-5 rounded-[3px] border p-0.5 grid gap-0.5 ${
                                        active
                                          ? 'border-[#0752CE]/40 bg-white'
                                          : 'border-slate-200 bg-slate-50'
                                      }`}
                                      style={{
                                        gridTemplateColumns: `repeat(${m.cols}, minmax(0, 1fr))`,
                                        gridTemplateRows: `repeat(${m.rows}, minmax(0, 1fr))`,
                                      }}
                                      aria-hidden="true"
                                    >
                                      {Array.from({ length: m.cols * m.rows }).map((_, idx) => (
                                        <span
                                          key={idx}
                                          className={`rounded-[1px] ${
                                            active ? 'bg-[#0752CE]' : 'bg-slate-300'
                                          }`}
                                        />
                                      ))}
                                    </div>
                                  </div>
                                  <span className="text-xs font-extrabold block leading-tight">
                                    {m.title}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Visibilidad y sub-opciones (unificadas una sola vez) */}
                      {matchesConfigSearch(
                        'precios moneda soles dolares descuento oferta antes tachado stock agotados disponible sku marca especificaciones descripcion variantes boton tienda'
                      ) && (
                        <div className="space-y-3 pt-4 border-t border-slate-200 text-xs">
                          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 block">
                            Datos visibles en cada ficha
                          </span>

                          {/* Precios */}
                          <div className="p-3 rounded-lg border border-slate-200 space-y-2.5">
                            <label className="flex items-center justify-between cursor-pointer">
                              <span className="font-bold text-slate-900">Mostrar precios</span>
                              <input
                                type="checkbox"
                                checked={cfg.showPrices}
                                onChange={(e) =>
                                  onUpdatePdfDesign({ showPrices: e.target.checked })
                                }
                                className="w-4 h-4 rounded text-[#0752CE]"
                              />
                            </label>
                            {cfg.showPrices && (
                              <div className="pt-2 border-t border-slate-100 space-y-2">
                                <div className="flex flex-wrap gap-3 text-slate-700">
                                  <label className="flex items-center gap-1.5 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={cfg.showComparePrice}
                                      onChange={(e) =>
                                        onUpdatePdfDesign({ showComparePrice: e.target.checked })
                                      }
                                    />
                                    <span>Precio anterior</span>
                                  </label>
                                  <label className="flex items-center gap-1.5 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={cfg.showDiscountBadge}
                                      onChange={(e) =>
                                        onUpdatePdfDesign({ showDiscountBadge: e.target.checked })
                                      }
                                    />
                                    <span>Insignia -% OFF</span>
                                  </label>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[11px] font-semibold text-slate-500">
                                    Moneda:
                                  </span>
                                  {['S/', 'US$', 'S/ (Inc. IGV)'].map((sym) => (
                                    <button
                                      key={sym}
                                      type="button"
                                      onClick={() => onUpdatePdfDesign({ currencySymbol: sym })}
                                      className={`px-2 py-1 rounded text-[11px] font-bold border ${
                                        cfg.currencySymbol === sym
                                          ? 'bg-[#0752CE] text-white border-[#0752CE]'
                                          : 'bg-white text-slate-700 border-slate-200'
                                      }`}
                                    >
                                      {sym}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Stock */}
                          <div className="p-3 rounded-lg border border-slate-200 space-y-2.5">
                            <label className="flex items-center justify-between cursor-pointer">
                              <span className="font-bold text-slate-900">Mostrar stock</span>
                              <input
                                type="checkbox"
                                checked={cfg.showStockCount}
                                onChange={(e) =>
                                  onUpdatePdfDesign({ showStockCount: e.target.checked })
                                }
                                className="w-4 h-4 rounded text-[#0752CE]"
                              />
                            </label>
                            {cfg.showStockCount && (
                              <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-100">
                                {[
                                  { id: 'exact_count', label: 'Exacto (6 u.)' },
                                  { id: 'available_only', label: '"Disponible"' },
                                  { id: 'low_stock_alert', label: 'Alerta bajas' },
                                ].map((stMode) => (
                                  <button
                                    key={stMode.id}
                                    type="button"
                                    onClick={() =>
                                      onUpdatePdfDesign({
                                        stockDisplayMode: stMode.id as PdfStockDisplayMode,
                                      })
                                    }
                                    className={`py-1.5 px-2 rounded border text-[11px] font-bold text-center ${
                                      cfg.stockDisplayMode === stMode.id
                                        ? 'bg-[#0752CE] text-white border-[#0752CE]'
                                        : 'bg-slate-50 text-slate-700 border-slate-200'
                                    }`}
                                  >
                                    {stMode.label}
                                  </button>
                                ))}
                              </div>
                            )}
                            <div className="flex flex-wrap gap-3 pt-1 text-slate-700">
                              <label className="flex items-center gap-1.5 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={cfg.showVariantStock}
                                  onChange={(e) =>
                                    onUpdatePdfDesign({ showVariantStock: e.target.checked })
                                  }
                                />
                                <span>Stock en variantes</span>
                              </label>
                              <label className="flex items-center gap-1.5 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={cfg.includeOutOfStock}
                                  onChange={(e) =>
                                    onUpdatePdfDesign({ includeOutOfStock: e.target.checked })
                                  }
                                />
                                <span>Incluir agotados (Stock 0)</span>
                              </label>
                            </div>
                          </div>

                          {/* Toggles directos: Marca, SKU, Descripción, Variantes */}
                          <div className="grid grid-cols-2 gap-2">
                            <label className="flex items-center justify-between p-2.5 border border-slate-200 rounded-lg cursor-pointer">
                              <span className="font-semibold">Marca</span>
                              <input
                                type="checkbox"
                                checked={cfg.showBrandBadge}
                                onChange={(e) =>
                                  onUpdatePdfDesign({ showBrandBadge: e.target.checked })
                                }
                              />
                            </label>
                            <label className="flex items-center justify-between p-2.5 border border-slate-200 rounded-lg cursor-pointer">
                              <span className="font-semibold">Código SKU</span>
                              <input
                                type="checkbox"
                                checked={cfg.showSku}
                                onChange={(e) => onUpdatePdfDesign({ showSku: e.target.checked })}
                              />
                            </label>
                            <label className="flex items-center justify-between p-2.5 border border-slate-200 rounded-lg cursor-pointer">
                              <span className="font-semibold">Descripción</span>
                              <input
                                type="checkbox"
                                checked={cfg.showDescription}
                                onChange={(e) =>
                                  onUpdatePdfDesign({ showDescription: e.target.checked })
                                }
                              />
                            </label>
                            <label className="flex items-center justify-between p-2.5 border border-slate-200 rounded-lg cursor-pointer">
                              <span className="font-semibold">Variantes / Colores</span>
                              <input
                                type="checkbox"
                                checked={cfg.showVariantsList}
                                onChange={(e) =>
                                  onUpdatePdfDesign({ showVariantsList: e.target.checked })
                                }
                              />
                            </label>
                          </div>

                          {/* Especificaciones */}
                          <div className="p-3 rounded-lg border border-slate-200 space-y-2">
                            <label className="flex items-center justify-between cursor-pointer">
                              <span className="font-bold text-slate-900">
                                Especificaciones técnicas
                              </span>
                              <input
                                type="checkbox"
                                checked={cfg.showSpecs}
                                onChange={(e) => onUpdatePdfDesign({ showSpecs: e.target.checked })}
                                className="w-4 h-4 rounded text-[#0752CE]"
                              />
                            </label>
                            {cfg.showSpecs && (
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                                <div className="flex items-center gap-1">
                                  <span className="text-[11px] text-slate-500 mr-1">Máx:</span>
                                  {([2, 3, 4, 5] as const).map((n) => (
                                    <button
                                      key={n}
                                      type="button"
                                      onClick={() => onUpdatePdfDesign({ specsMaxCount: n })}
                                      className={`w-6 h-6 rounded border text-[11px] font-bold ${
                                        cfg.specsMaxCount === n
                                          ? 'bg-[#0752CE] text-white border-[#0752CE]'
                                          : 'bg-slate-50 text-slate-700 border-slate-200'
                                      }`}
                                    >
                                      {n}
                                    </button>
                                  ))}
                                </div>
                                <div className="flex items-center gap-1">
                                  {[
                                    { id: 'boxed_rows', label: 'Cajas' },
                                    { id: 'clean_inline', label: 'Viñetas' },
                                  ].map((sp) => (
                                    <button
                                      key={sp.id}
                                      type="button"
                                      onClick={() =>
                                        onUpdatePdfDesign({
                                          specsStyle: sp.id as 'boxed_rows' | 'clean_inline',
                                        })
                                      }
                                      className={`px-2 py-1 rounded border text-[11px] font-bold ${
                                        cfg.specsStyle === sp.id
                                          ? 'bg-slate-900 text-white border-slate-900'
                                          : 'bg-white text-slate-600 border-slate-200'
                                      }`}
                                    >
                                      {sp.label}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Botón interactivo */}
                          <div className="p-3 rounded-lg border border-slate-200 space-y-2">
                            <label className="flex items-center justify-between cursor-pointer">
                              <span className="font-bold text-slate-900">
                                Botón de acción en ficha
                              </span>
                              <input
                                type="checkbox"
                                checked={cfg.showCardActionButton}
                                onChange={(e) =>
                                  onUpdatePdfDesign({ showCardActionButton: e.target.checked })
                                }
                              />
                            </label>
                            {cfg.showCardActionButton && (
                              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                                <input
                                  type="text"
                                  value={cfg.cardActionText}
                                  onChange={(e) =>
                                    onUpdatePdfDesign({ cardActionText: e.target.value })
                                  }
                                  placeholder="Texto del botón"
                                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded font-bold"
                                />
                                <select
                                  value={cfg.cardActionTarget}
                                  onChange={(e) =>
                                    onUpdatePdfDesign({
                                      cardActionTarget: e.target.value as 'store' | 'whatsapp',
                                    })
                                  }
                                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded font-medium bg-white"
                                >
                                  <option value="store">Abrir tecruta.com</option>
                                  <option value="whatsapp">Abrir WhatsApp</option>
                                </select>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Tipografía y Estructura de páginas */}
                      {matchesConfigSearch(
                        'letra fuente tamano indice separadores pie de pagina numeracion'
                      ) && (
                        <div className="space-y-3 pt-4 border-t border-slate-200 text-xs">
                          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 block">
                            Tipografía y estructura
                          </span>
                          <div className="grid grid-cols-3 gap-1.5">
                            {[
                              { id: 'normal', label: 'Normal' },
                              { id: 'large', label: 'Grande' },
                              { id: 'extra_large', label: 'Extra Grande' },
                            ].map((f) => (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() =>
                                  onUpdatePdfDesign({ fontScale: f.id as PdfFontScale })
                                }
                                className={`py-1.5 px-2 font-bold rounded-lg border text-center ${
                                  cfg.fontScale === f.id
                                    ? 'bg-[#0752CE] text-white border-[#0752CE]'
                                    : 'bg-white text-slate-700 border-slate-200'
                                }`}
                              >
                                {f.label}
                              </button>
                            ))}
                          </div>

                          <div className="space-y-1.5">
                            <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={cfg.showIndexPage}
                                onChange={(e) =>
                                  onUpdatePdfDesign({ showIndexPage: e.target.checked })
                                }
                              />
                              <span>Página de índice por categorías</span>
                            </label>
                            <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={cfg.showCategoryDividers}
                                onChange={(e) =>
                                  onUpdatePdfDesign({ showCategoryDividers: e.target.checked })
                                }
                              />
                              <span>Portadas separadoras entre categorías</span>
                            </label>
                            <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={cfg.showPageFooter}
                                onChange={(e) =>
                                  onUpdatePdfDesign({ showPageFooter: e.target.checked })
                                }
                              />
                              <span>Pie de página (WhatsApp, web y número de página)</span>
                            </label>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* -------------------- TAB 2: PORTADA (+ SELECTOR DE 4 FOTOS EN PORTADA) -------------------- */}
                  {(pdfTab === 'cover' || isSearchingConfig) &&
                    matchesConfigSearch(
                      'portada primera pagina titulo subtitulo vitrina 4 fotos envios marca destacados'
                    ) && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                            Diseño y textos de portada
                          </span>
                          <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0752CE] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={cfg.showCoverPage}
                              onChange={(e) =>
                                onUpdatePdfDesign({ showCoverPage: e.target.checked })
                              }
                            />
                            <span>Incluir portada</span>
                          </label>
                        </div>

                        {cfg.showCoverPage && (
                          <div className="space-y-4">
                            <div className="grid grid-cols-3 gap-2">
                              {[
                                { id: 'showcase_2x2', title: 'Vitrina 2×2' },
                                { id: 'hero_single', title: '1 Foto Gigante' },
                                { id: 'minimal_corporate', title: 'Resumen Cat.' },
                              ].map((st) => {
                                const active = cfg.coverStyle === st.id;
                                return (
                                  <button
                                    key={st.id}
                                    type="button"
                                    onClick={() => {
                                      onUpdatePdfDesign({ coverStyle: st.id as PdfCoverStyle });
                                      setPreviewTab('cover');
                                    }}
                                    className={`p-2 rounded-lg border text-xs font-bold flex flex-col items-center gap-1.5 transition-all ${
                                      active
                                        ? 'border-[#0752CE] bg-blue-50 text-[#0752CE] shadow-xs'
                                        : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                                    }`}
                                  >
                                    <div
                                      className={`w-10 h-6 rounded-[3px] border flex p-0.5 gap-0.5 ${
                                        active
                                          ? 'border-[#0752CE]/40 bg-white'
                                          : 'border-slate-200 bg-slate-50'
                                      }`}
                                      aria-hidden="true"
                                    >
                                      <span
                                        className={`w-1/2 rounded-[1px] ${
                                          active ? 'bg-[#0752CE]/80' : 'bg-slate-400'
                                        }`}
                                      />
                                      <div className="w-1/2 grid gap-0.5 grid-cols-2">
                                        {st.id === 'showcase_2x2' ? (
                                          <>
                                            <span className={`rounded-[1px] ${active ? 'bg-[#0752CE]/40' : 'bg-slate-300'}`} />
                                            <span className={`rounded-[1px] ${active ? 'bg-[#0752CE]/40' : 'bg-slate-300'}`} />
                                            <span className={`rounded-[1px] ${active ? 'bg-[#0752CE]/40' : 'bg-slate-300'}`} />
                                            <span className={`rounded-[1px] ${active ? 'bg-[#0752CE]/40' : 'bg-slate-300'}`} />
                                          </>
                                        ) : st.id === 'hero_single' ? (
                                          <span className={`col-span-2 rounded-[1px] ${active ? 'bg-[#0752CE]/45' : 'bg-slate-300'}`} />
                                        ) : (
                                          <div className="col-span-2 flex flex-col justify-center gap-0.5">
                                            <span className={`h-1 rounded-[1px] ${active ? 'bg-[#0752CE]/45' : 'bg-slate-300'}`} />
                                            <span className={`h-1 rounded-[1px] ${active ? 'bg-[#0752CE]/45' : 'bg-slate-300'}`} />
                                            <span className={`h-1 rounded-[1px] ${active ? 'bg-[#0752CE]/45' : 'bg-slate-300'}`} />
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                    <span className="leading-tight text-center">{st.title}</span>
                                  </button>
                                );
                              })}
                            </div>

                            <div className="flex flex-wrap gap-2 text-xs">
                              <label className="flex items-center gap-1.5 px-2.5 py-1.5 border border-slate-200 rounded-lg cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={cfg.showCoverProductLabels}
                                  onChange={(e) =>
                                    onUpdatePdfDesign({
                                      showCoverProductLabels: e.target.checked,
                                    })
                                  }
                                />
                                <span>Precio en fotos</span>
                              </label>
                              <label className="flex items-center gap-1.5 px-2.5 py-1.5 border border-slate-200 rounded-lg cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={cfg.showCoverWhatsappPills}
                                  onChange={(e) =>
                                    onUpdatePdfDesign({
                                      showCoverWhatsappPills: e.target.checked,
                                    })
                                  }
                                />
                                <span>WhatsApp en portada</span>
                              </label>
                              <label className="flex items-center gap-1.5 px-2.5 py-1.5 border border-slate-200 rounded-lg cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={cfg.showCoverShippingCard}
                                  onChange={(e) =>
                                    onUpdatePdfDesign({
                                      showCoverShippingCard: e.target.checked,
                                    })
                                  }
                                />
                                <span>Tarjeta envíos</span>
                              </label>
                            </div>

                            {/* Productos destacados en portada (directo aquí en Portada, sin Tab 4 duplicada) */}
                            {cfg.coverStyle !== 'minimal_corporate' && (
                              <div className="p-3 rounded-lg border border-slate-200 space-y-2 text-xs">
                                <div className="flex items-center justify-between">
                                  <span className="font-bold text-slate-900 flex items-center gap-1.5">
                                    <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                                    <span>
                                      Fotos destacadas en portada ({(cfg.coverProductIds || []).length}/4)
                                    </span>
                                  </span>
                                  {(cfg.coverProductIds || []).length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => onUpdatePdfDesign({ coverProductIds: [] })}
                                      className="text-[11px] font-bold text-slate-500 hover:text-slate-900"
                                    >
                                      Auto
                                    </button>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-md">
                                  <Search className="w-3 h-3 text-slate-400 shrink-0" />
                                  <input
                                    type="text"
                                    value={coverProductSearch}
                                    onChange={(e) => setCoverProductSearch(e.target.value)}
                                    placeholder="Buscar producto para fijar en portada…"
                                    className="w-full text-[11px] bg-transparent focus:outline-none"
                                  />
                                </div>
                                <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-md">
                                  {coverCandidateProducts.slice(0, 30).map((card) => {
                                    const p0 = card.variants[0];
                                    const isPinned = (cfg.coverProductIds || []).includes(p0.id);
                                    return (
                                      <button
                                        key={card.id}
                                        type="button"
                                        onClick={() => toggleCoverProduct(p0.id)}
                                        className={`w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-left ${
                                          isPinned ? 'bg-amber-50 font-bold' : 'hover:bg-slate-50'
                                        }`}
                                      >
                                        <span className="truncate text-[11px] text-slate-800">
                                          {card.title}
                                        </span>
                                        <Star
                                          className={`w-3.5 h-3.5 shrink-0 ${
                                            isPinned
                                              ? 'text-amber-500 fill-amber-400'
                                              : 'text-slate-300'
                                          }`}
                                        />
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {/* Textos de portada */}
                            <div className="space-y-2.5 text-xs">
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                    Marca (Blanco)
                                  </label>
                                  <input
                                    type="text"
                                    value={cfg.coverBrandPrefix}
                                    onChange={(e) =>
                                      onUpdatePdfDesign({ coverBrandPrefix: e.target.value })
                                    }
                                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-bold"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                    Marca (Acento)
                                  </label>
                                  <input
                                    type="text"
                                    value={cfg.coverBrandAccent}
                                    onChange={(e) =>
                                      onUpdatePdfDesign({ coverBrandAccent: e.target.value })
                                    }
                                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-bold text-[#0752CE]"
                                  />
                                </div>
                              </div>

                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                    Título Línea 1
                                  </label>
                                  <input
                                    type="text"
                                    value={cfg.coverTitleLine1}
                                    onChange={(e) =>
                                      onUpdatePdfDesign({ coverTitleLine1: e.target.value })
                                    }
                                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-bold"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                    Título Línea 2
                                  </label>
                                  <input
                                    type="text"
                                    value={cfg.coverTitleLine2}
                                    onChange={(e) =>
                                      onUpdatePdfDesign({ coverTitleLine2: e.target.value })
                                    }
                                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-bold text-[#0752CE]"
                                  />
                                </div>
                              </div>

                              <div>
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                  Etiqueta superior
                                </label>
                                <input
                                  type="text"
                                  value={cfg.coverBadge}
                                  onChange={(e) =>
                                    onUpdatePdfDesign({ coverBadge: e.target.value })
                                  }
                                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                                />
                              </div>

                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                    Subtítulo 1
                                  </label>
                                  <input
                                    type="text"
                                    value={cfg.coverSubtitleLine1}
                                    onChange={(e) =>
                                      onUpdatePdfDesign({ coverSubtitleLine1: e.target.value })
                                    }
                                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                    Subtítulo destacado
                                  </label>
                                  <input
                                    type="text"
                                    value={cfg.coverSubtitleHighlight}
                                    onChange={(e) =>
                                      onUpdatePdfDesign({
                                        coverSubtitleHighlight: e.target.value,
                                      })
                                    }
                                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-bold"
                                  />
                                </div>
                              </div>

                              <div>
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                  Descripción de portada
                                </label>
                                <textarea
                                  rows={2}
                                  value={cfg.coverDescription}
                                  onChange={(e) =>
                                    onUpdatePdfDesign({ coverDescription: e.target.value })
                                  }
                                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                                />
                              </div>

                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                    Sitio web
                                  </label>
                                  <input
                                    type="text"
                                    value={cfg.coverWebsite}
                                    onChange={(e) =>
                                      onUpdatePdfDesign({ coverWebsite: e.target.value })
                                    }
                                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                    Nota de stock
                                  </label>
                                  <input
                                    type="text"
                                    value={cfg.coverStockNote}
                                    onChange={(e) =>
                                      onUpdatePdfDesign({ coverStockNote: e.target.value })
                                    }
                                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                                  />
                                </div>
                              </div>

                              {cfg.showCoverShippingCard && (
                                <div className="grid grid-cols-2 gap-2">
                                  <div>
                                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                      Título envíos portada
                                    </label>
                                    <input
                                      type="text"
                                      value={cfg.coverShippingTitle}
                                      onChange={(e) =>
                                        onUpdatePdfDesign({ coverShippingTitle: e.target.value })
                                      }
                                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                      Texto envíos portada
                                    </label>
                                    <input
                                      type="text"
                                      value={cfg.coverShippingText}
                                      onChange={(e) =>
                                        onUpdatePdfDesign({ coverShippingText: e.target.value })
                                      }
                                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                                    />
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                  {/* -------------------- TAB 3: PÁGINA FINAL Y QR (WHATSAPP EN TIENDA ÚNICA) -------------------- */}
                  {(pdfTab === 'closing_whatsapp' || isSearchingConfig) &&
                    matchesConfigSearch(
                      'cierre pagina final whatsapp pasos qr entregas lima peru pagos'
                    ) && (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                            Página final y código QR
                          </span>
                          <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0752CE] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={cfg.showClosingPage}
                              onChange={(e) =>
                                onUpdatePdfDesign({ showClosingPage: e.target.checked })
                              }
                            />
                            <span>Incluir pág. final</span>
                          </label>
                        </div>

                        {/* Edición directa de números de WhatsApp para portada, pie y QR */}
                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                <Phone className="w-3.5 h-3.5 text-[#0752CE]" />
                                <span>WhatsApp activos ({activePhones.length})</span>
                              </div>
                              <div className="text-[11px] font-mono text-slate-600 truncate mt-0.5">
                                {activePhones.length > 0
                                  ? activePhones.map((p) => formatPhoneDisplay(p)).join(' · ')
                                  : 'Sin números activos'}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (!editingWhatsapps) {
                                  setWhatsappDraft(activePhones.join(', '));
                                }
                                setEditingWhatsapps((prev) => !prev);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-[#0752CE] bg-white border border-slate-200 hover:border-[#0752CE] rounded-md shrink-0"
                            >
                              <span>{editingWhatsapps ? 'Cerrar' : 'Editar WhatsApp'}</span>
                            </button>
                          </div>

                          {editingWhatsapps && (
                            <div className="pt-2 border-t border-slate-200 space-y-2">
                              <label className="block text-[11px] font-semibold text-slate-600">
                                Números separados por coma (ej. 970855278, 919147293)
                              </label>
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={whatsappDraft}
                                  onChange={(e) => setWhatsappDraft(e.target.value)}
                                  placeholder="970855278, 919147293"
                                  className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0752CE]"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = whatsappDraft
                                      .split(/[,;\n/]+/)
                                      .map((item) => item.trim())
                                      .filter(Boolean);
                                    onUpdateWhatsapps(next);
                                    setEditingWhatsapps(false);
                                  }}
                                  className="px-3 py-1.5 text-[11px] font-bold text-white bg-[#0752CE] hover:bg-[#063E9B] rounded-md shrink-0"
                                >
                                  Guardar
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        {cfg.showClosingPage && (
                          <div className="space-y-3 text-xs">
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Título de cierre
                              </label>
                              <input
                                type="text"
                                value={cfg.closingMainTitle}
                                onChange={(e) =>
                                  onUpdatePdfDesign({ closingMainTitle: e.target.value })
                                }
                                className="w-full px-3 py-1.5 font-bold border border-slate-300 rounded-lg"
                              />
                            </div>

                            {/* 4 Pasos */}
                            <div className="p-3 border border-slate-200 rounded-lg space-y-2">
                              <label className="flex items-center justify-between cursor-pointer">
                                <span className="font-bold text-slate-900">
                                  Pasos de pedido (01–04)
                                </span>
                                <input
                                  type="checkbox"
                                  checked={cfg.showClosingSteps}
                                  onChange={(e) =>
                                    onUpdatePdfDesign({ showClosingSteps: e.target.checked })
                                  }
                                />
                              </label>

                              {cfg.showClosingSteps && (
                                <div className="space-y-2 pt-1">
                                  {cfg.closingSteps.map((step, idx) => (
                                    <div
                                      key={idx}
                                      className="p-2 bg-slate-50 border border-slate-200 rounded-md space-y-1"
                                    >
                                      <div className="flex items-center gap-1.5">
                                        <input
                                          type="text"
                                          value={step.num}
                                          onChange={(e) =>
                                            updateClosingStep(idx, { num: e.target.value })
                                          }
                                          className="w-10 px-1.5 py-1 text-xs font-extrabold text-[#0752CE] bg-white border border-slate-300 rounded text-center"
                                        />
                                        <input
                                          type="text"
                                          value={step.title}
                                          onChange={(e) =>
                                            updateClosingStep(idx, { title: e.target.value })
                                          }
                                          className="flex-1 px-2 py-1 text-xs font-bold bg-white border border-slate-300 rounded"
                                        />
                                      </div>
                                      <input
                                        type="text"
                                        value={step.desc}
                                        onChange={(e) =>
                                          updateClosingStep(idx, { desc: e.target.value })
                                        }
                                        className="w-full px-2 py-1 text-[11px] text-slate-600 bg-white border border-slate-200 rounded"
                                      />
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Banner Contacto y QR */}
                            <div className="p-3 border border-slate-200 rounded-lg space-y-2.5">
                              <label className="flex items-center justify-between cursor-pointer">
                                <span className="font-bold text-slate-900">
                                  Banner de entregas y código QR
                                </span>
                                <input
                                  type="checkbox"
                                  checked={cfg.showClosingContactBanner}
                                  onChange={(e) =>
                                    onUpdatePdfDesign({
                                      showClosingContactBanner: e.target.checked,
                                    })
                                  }
                                />
                              </label>

                              {cfg.showClosingContactBanner && (
                                <div className="space-y-2 pt-1">
                                  <div className="grid grid-cols-3 gap-1.5">
                                    <input
                                      type="text"
                                      value={cfg.closingShippingLabel1}
                                      onChange={(e) =>
                                        onUpdatePdfDesign({
                                          closingShippingLabel1: e.target.value,
                                        })
                                      }
                                      className="px-2 py-1 text-xs font-bold border border-slate-300 rounded"
                                    />
                                    <input
                                      type="text"
                                      value={cfg.closingShippingText1}
                                      onChange={(e) =>
                                        onUpdatePdfDesign({
                                          closingShippingText1: e.target.value,
                                        })
                                      }
                                      className="col-span-2 px-2 py-1 text-xs border border-slate-300 rounded"
                                    />
                                  </div>
                                  <div className="grid grid-cols-3 gap-1.5">
                                    <input
                                      type="text"
                                      value={cfg.closingShippingLabel2}
                                      onChange={(e) =>
                                        onUpdatePdfDesign({
                                          closingShippingLabel2: e.target.value,
                                        })
                                      }
                                      className="px-2 py-1 text-xs font-bold border border-slate-300 rounded"
                                    />
                                    <input
                                      type="text"
                                      value={cfg.closingShippingText2}
                                      onChange={(e) =>
                                        onUpdatePdfDesign({
                                          closingShippingText2: e.target.value,
                                        })
                                      }
                                      className="col-span-2 px-2 py-1 text-xs border border-slate-300 rounded"
                                    />
                                  </div>

                                  <div className="pt-2 border-t border-slate-100 space-y-2">
                                    <div className="flex items-center justify-between gap-2">
                                      <label className="flex items-center gap-1.5 font-bold text-slate-800 cursor-pointer">
                                        <input
                                          type="checkbox"
                                          checked={cfg.showQrCodes}
                                          onChange={(e) =>
                                            onUpdatePdfDesign({ showQrCodes: e.target.checked })
                                          }
                                        />
                                        <QrCode className="w-3.5 h-3.5 text-[#0752CE]" />
                                        <span>Código QR</span>
                                      </label>
                                      {cfg.showQrCodes && (
                                        <select
                                          value={cfg.qrTargetType}
                                          onChange={(e) =>
                                            onUpdatePdfDesign({
                                              qrTargetType: e.target.value as
                                                | 'website'
                                                | 'whatsapp'
                                                | 'custom',
                                            })
                                          }
                                          className="px-2 py-1 text-xs bg-white border border-slate-300 rounded font-medium"
                                        >
                                          <option value="website">tecruta.com</option>
                                          <option value="whatsapp">WhatsApp</option>
                                          <option value="custom">URL personalizada</option>
                                        </select>
                                      )}
                                    </div>
                                    {cfg.showQrCodes && cfg.qrTargetType === 'custom' && (
                                      <input
                                        type="url"
                                        value={cfg.qrCustomUrl}
                                        onChange={(e) =>
                                          onUpdatePdfDesign({ qrCustomUrl: e.target.value })
                                        }
                                        placeholder="https://..."
                                        className="w-full px-2.5 py-1 text-xs border border-slate-300 rounded"
                                      />
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                  {/* Pie único de utilidades */}
                  <div className="pt-3 flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => onUpdatePdfDesign(defaultPdfDesign)}
                      className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-900 font-semibold"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Restaurar valores</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenCatalog}
                      className="inline-flex items-center gap-1 text-[#0752CE] hover:underline font-bold"
                    >
                      <span>Ver / editar en Catálogo</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* COLUMNA DERECHA: SIMULADOR EN VIVO */}
        <div className="lg:col-span-7">
          <PdfPreview
            workMode={workMode}
            previewTab={previewTab}
            onSelectPdfPreviewTab={handlePreviewPdfTabSelect}
            cfg={cfg}
            settings={s}
            pal={pal}
            cur={cur}
            activePhones={activePhones}
            filteredCards={filteredCards}
            currentPageCards={currentPageCards}
            totalProductPages={totalProductPages}
            safePageIndex={safePageIndex}
            cardsPerPage={cardsPerPage}
            onChangePageIndex={setPreviewPageIndex}
            effectiveCopy={effectiveCopy}
            coverShowcaseProducts={coverShowcaseProducts}
            activeImageCards={activeImageCards}
            qrPreviewUrl={qrPreviewUrl}
            onEditProduct={onEditProduct}
            onSendCardToPng={(c) => {
              selectOnlyOneImageCard(c);
              setWorkMode('image');
            }}
          />
        </div>
      </div>
    </div>
  );
}
