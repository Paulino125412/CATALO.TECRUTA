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
  Building2,
  ChevronDown,
  ChevronUp,
  Check,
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
  type PdfScopeMode,
  type ImageCardFormat,
  type PdfStylePresetId,
  type ResolvedPdfStyleId,
  PDF_STYLE_PRESETS,
  PDF_STYLE_PRESET_ORDER,
  detectPdfStylePreset,
  getPdfStylePresetPatch,
  defaultPdfDesign,
  defaultClosingSteps,
  cardsFor,
  sections,
  formatCatalogPrice,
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
import { VisibleDataControls } from './VisibleDataControls';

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
  onOpenCompanySettings: () => void;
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
  onOpenCompanySettings,
  onOpenCatalog,
}: Props) {
  const [workMode, setWorkMode] = useState<WorkFormatMode>('pdf');
  const [pdfTab, setPdfTab] = useState<PdfConfigTab>('pages_data');
  const [previewTab, setPreviewTab] = useState<PreviewTab>('cover');
  const [previewPageIndex, setPreviewPageIndex] = useState(0);

  // Collapsible advanced sections (closed by default)
  const [showAdvancedPdf, setShowAdvancedPdf] = useState(false);
  const [showAdvancedPng, setShowAdvancedPng] = useState(false);
  const [advancedEditedAfterPreset, setAdvancedEditedAfterPreset] = useState(false);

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

  const detectedStylePreset = useMemo(() => detectPdfStylePreset(cfg), [cfg]);
  const activeStyle: ResolvedPdfStyleId = advancedEditedAfterPreset
    ? 'custom'
    : detectedStylePreset;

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

  const scopedSkusCount = useMemo(
    () => filteredCards.reduce((sum, card) => sum + card.variants.length, 0),
    [filteredCards]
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

  function handleSelectStylePreset(presetId: PdfStylePresetId) {
    setAdvancedEditedAfterPreset(false);
    setPreviewPageIndex(0);
    onUpdatePdfDesign(getPdfStylePresetPatch(presetId));
  }

  function handleAdvancedUpdate(partial: Partial<PdfDesignSettings>) {
    setAdvancedEditedAfterPreset(true);
    onUpdatePdfDesign(partial);
  }

  function switchWorkMode(mode: WorkFormatMode) {
    setWorkMode(mode);
    if (mode === 'image') {
      setPreviewTab('image');
    } else if (previewTab === 'image') {
      setPreviewTab(
        pdfTab === 'cover' ? 'cover' : pdfTab === 'closing_whatsapp' ? 'closing' : 'products'
      );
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
      handleAdvancedUpdate({ coverProductIds: current.filter((id) => id !== productId) });
    } else {
      const next = [...current, productId].slice(-4);
      handleAdvancedUpdate({ coverProductIds: next });
    }
  }

  function updateClosingStep(
    index: number,
    partial: { num?: string; title?: string; desc?: string }
  ) {
    const nextSteps = cfg.closingSteps.map((st, idx) =>
      idx === index ? { ...st, ...partial } : st
    );
    handleAdvancedUpdate({ closingSteps: nextSteps });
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

  const renderPalettePicker = (compact = false) => (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-slate-900 inline-flex items-center gap-1.5">
          <Palette className="w-3.5 h-3.5 text-slate-500" />
          <span>Paleta de color</span>
        </span>
        <span className="text-[11px] text-slate-500 truncate max-w-[180px]">{pal.name}</span>
      </div>
      <div className={`grid ${compact ? 'grid-cols-3' : 'grid-cols-3 sm:grid-cols-6'} gap-2`}>
        {themeOrder.map((themeKey) => {
          const pItem = PDF_PALETTES[themeKey];
          const active = cfg.theme === themeKey;
          return (
            <button
              key={themeKey}
              type="button"
              onClick={() => handleAdvancedUpdate({ theme: themeKey })}
              title={pItem.name}
              aria-label={`Color: ${pItem.name}`}
              className={`p-2 rounded-xl border flex flex-col items-center gap-1 text-[10px] font-semibold transition-all ${
                active
                  ? 'border-[#0752CE] bg-blue-50/75 text-[#0752CE] ring-1 ring-[#0752CE]/20'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              <span
                className="w-5 h-5 rounded-full border border-black/15 shrink-0"
                style={{ backgroundColor: pItem.coverPrimary }}
              />
              <span className="truncate w-full text-center">
                {pItem.name.split(' ')[0]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* ==================== BARRA SUPERIOR: FORMATO (PDF / PNG) Y RESUMEN ==================== */}
      <section
        aria-label="Formato de exportación"
        className="bg-white border border-slate-200/85 rounded-2xl p-2.5 sm:px-5 sm:py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
      >
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          <div
            role="tablist"
            aria-label="Formato de exportación"
            className="grid grid-cols-2 w-full sm:w-auto sm:inline-flex p-1 bg-slate-100/90 rounded-xl gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={workMode === 'pdf'}
              onClick={() => switchWorkMode('pdf')}
              className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                workMode === 'pdf'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen
                className={`w-3.5 h-3.5 shrink-0 ${
                  workMode === 'pdf' ? 'text-[#0752CE]' : 'text-slate-400'
                }`}
              />
              <span>Catálogo PDF</span>
              <span
                className={`font-mono tabular-nums text-[11px] font-semibold ${
                  workMode === 'pdf' ? 'text-[#0752CE]' : 'text-slate-400'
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
              className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                workMode === 'image'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ImageIcon
                className={`w-3.5 h-3.5 shrink-0 ${
                  workMode === 'image' ? 'text-emerald-600' : 'text-slate-400'
                }`}
              />
              <span className="sm:hidden">PNG (1–4)</span>
              <span className="hidden sm:inline">Imagen PNG (1–4)</span>
              <span
                className={`font-mono tabular-nums text-[11px] font-semibold ${
                  workMode === 'image' ? 'text-emerald-600' : 'text-slate-400'
                }`}
              >
                {activeImageCards.length}/4
              </span>
            </button>
          </div>

          <div className="hidden sm:block text-xs text-slate-500 min-w-0 pl-0.5">
            <span className="font-semibold text-slate-900 truncate block leading-snug">
              {workMode === 'pdf'
                ? `${effectiveCopy.line1} ${effectiveCopy.line2}`
                : activeImageCards.length === 1
                ? activeImageCards[0]?.title || 'Ficha HD'
                : `${activeImageCards.length} productos en cuadrícula`}
            </span>
            <span className="text-[11px] text-slate-500 font-mono tabular-nums">
              {workMode === 'pdf'
                ? `${filteredCards.length} fichas · ${scopedSkusCount} SKUs en stock · ${totalProductPages} págs.`
                : isMultiProductImage
                ? 'Descripción compacta automática'
                : 'Descripción 100% completa'}
            </span>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2 shrink-0 text-[11px] font-semibold">
          {workMode === 'pdf' ? (
            <span
              data-testid="pdf-active-style-pill"
              className={`px-2.5 py-1 rounded-lg border ${
                activeStyle === 'custom'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              Estilo:{' '}
              {activeStyle === 'custom' ? 'Personalizado' : PDF_STYLE_PRESETS[activeStyle].label}
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-lg border bg-emerald-50/70 text-emerald-800 border-emerald-200">
              {activeImageCards.length === 1 ? 'Ficha completa' : 'Cuadrícula PNG'}
            </span>
          )}
        </div>
      </section>

      {/* ==================== ÁREA PRINCIPAL: CONTROLES SIMPLIFICADOS | VISTA PREVIA ==================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* COLUMNA IZQUIERDA */}
        <div className="lg:col-span-5 space-y-3">
          {/* ==================== MODO CATÁLOGO PDF ==================== */}
          {workMode === 'pdf' && (
            <>
              {/* 1) QUÉ INCLUIR */}
              <section
                aria-label="Qué incluir en el PDF"
                className="bg-white border border-slate-200/85 rounded-2xl p-3.5 sm:p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-blue-50 text-[#0752CE] font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <span className="text-[13px] font-semibold text-slate-900">
                      Qué incluir
                    </span>
                  </div>
                  {cfg.scopeMode !== 'all' ? (
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0752CE] cursor-pointer">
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
                  ) : (
                    <span className="text-[11px] font-mono tabular-nums text-slate-500">
                      {filteredCards.length} fichas
                    </span>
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
                        className={`p-2 rounded-xl border text-left transition-all ${
                          active
                            ? 'bg-blue-50/85 text-[#0752CE] border-[#0752CE]/50 ring-1 ring-[#0752CE]/15'
                            : 'bg-white text-slate-700 border-slate-200/90 hover:border-slate-300 hover:bg-slate-50/70'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-semibold">
                          <Icon
                            className={`w-3.5 h-3.5 shrink-0 ${
                              active ? 'text-[#0752CE]' : 'text-slate-400'
                            }`}
                          />
                          <span className="truncate">{m.label}</span>
                        </div>
                        <div
                          className={`text-[10px] mt-0.5 font-mono tabular-nums ${
                            active ? 'text-[#0752CE]/80 font-medium' : 'text-slate-500'
                          }`}
                        >
                          {m.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {cfg.scopeMode === 'brand' && (
                  <div className="pt-2.5 border-t border-slate-100 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-slate-600">
                        Clic para elegir marca (+ para sumar varias):
                      </span>
                      <span className="font-semibold text-[#0752CE]">{effectiveCopy.line2}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                      {availableBrands.map((b) => {
                        const selected = cfg.includedBrands.some(
                          (item) => norm(item) === norm(b.brand)
                        );
                        return (
                          <div
                            key={b.brand}
                            className={`inline-flex items-center rounded-lg border text-xs overflow-hidden transition-colors ${
                              selected
                                ? 'bg-blue-50 text-[#0752CE] border-[#0752CE]/45 font-semibold'
                                : 'bg-white text-slate-700 border-slate-200/90 hover:bg-slate-50'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => selectSingleBrandScope(b.brand)}
                              className="px-2.5 py-1 text-left"
                            >
                              <span>{b.brand}</span>
                              <span
                                className={`ml-1 text-[10px] font-mono tabular-nums ${
                                  selected ? 'text-[#0752CE]/75' : 'text-slate-400'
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
                                  ? 'border-[#0752CE]/25 hover:bg-blue-100/80 text-[#0752CE]'
                                  : 'border-slate-200 hover:bg-slate-100 text-slate-500'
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
                  <div className="pt-2.5 border-t border-slate-100 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-slate-600">
                        Clic para elegir categoría (+ para sumar varias):
                      </span>
                      <span className="font-semibold text-[#0752CE]">{effectiveCopy.line2}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {sections.map(([secId, secTitle]) => {
                        const count = allCards.filter((c) => c.section === secId).length;
                        if (count === 0) return null;
                        const selected = cfg.includedSections.includes(secId);
                        return (
                          <div
                            key={secId}
                            className={`inline-flex items-center rounded-lg border text-xs overflow-hidden transition-colors ${
                              selected
                                ? 'bg-blue-50 text-[#0752CE] border-[#0752CE]/45 font-semibold'
                                : 'bg-white text-slate-700 border-slate-200/90 hover:bg-slate-50'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => selectSingleSectionScope(secId)}
                              className="px-2.5 py-1 text-left"
                            >
                              <span>{secTitle}</span>
                              <span
                                className={`ml-1 text-[10px] font-mono tabular-nums ${
                                  selected ? 'text-[#0752CE]/75' : 'text-slate-400'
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
                                  ? 'border-[#0752CE]/25 hover:bg-blue-100/80 text-[#0752CE]'
                                  : 'border-slate-200 hover:bg-slate-100 text-slate-500'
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
                                  {p0.brand} · {formatCatalogPrice(p0.price, cfg)}
                                </div>
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>

              {/* 2) ESTILO (TARJETAS DE UN TOQUE + PERSONALIZADO) */}
              <section
                aria-label="Estilo del catálogo"
                className="bg-white border border-slate-200/85 rounded-2xl p-3.5 sm:p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-blue-50 text-[#0752CE] font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <span className="text-[13px] font-semibold text-slate-900">Estilo</span>
                  </div>
                  {activeStyle === 'custom' ? (
                    <span
                      data-testid="pdf-style-custom-badge"
                      className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold"
                    >
                      Personalizado
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {cardsPerPage} {cardsPerPage === 1 ? 'ficha' : 'fichas'}/hoja
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {PDF_STYLE_PRESET_ORDER.map((presetId) => {
                    const preset = PDF_STYLE_PRESETS[presetId];
                    const active = activeStyle === presetId;
                    const cols = presetId === 'presentation' ? 1 : 2;
                    const rows = presetId === 'compact' ? 2 : 1;
                    return (
                      <button
                        key={presetId}
                        type="button"
                        aria-pressed={active}
                        data-testid={`pdf-style-card-${presetId}`}
                        onClick={() => handleSelectStylePreset(presetId)}
                        className={`p-2.5 rounded-xl border text-left transition-all flex flex-col justify-between gap-1.5 ${
                          active
                            ? 'bg-blue-50/85 text-[#0752CE] border-[#0752CE]/55 ring-1 ring-[#0752CE]/20'
                            : 'bg-white text-slate-800 border-slate-200/90 hover:border-slate-300 hover:bg-slate-50/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <div
                            className={`w-7 h-5 rounded-[3px] border p-0.5 grid gap-0.5 ${
                              active
                                ? 'border-[#0752CE]/35 bg-white'
                                : 'border-slate-200 bg-slate-50'
                            }`}
                            style={{
                              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                              gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
                            }}
                            aria-hidden="true"
                          >
                            {Array.from({ length: cols * rows }).map((_, idx) => (
                              <span
                                key={idx}
                                className={`rounded-[1px] ${
                                  active ? 'bg-[#0752CE]' : 'bg-slate-300'
                                }`}
                              />
                            ))}
                          </div>
                          {active && <Check className="w-3.5 h-3.5 text-[#0752CE] shrink-0" />}
                        </div>
                        <div>
                          <div className="text-xs font-semibold leading-tight">{preset.label}</div>
                          <div
                            className={`text-[10px] mt-0.5 leading-tight ${
                              active ? 'text-[#0752CE]/80 font-medium' : 'text-slate-500'
                            }`}
                          >
                            {preset.summary}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 3) DESCARGAR PDF DIRECTO */}
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={onDownloadPdf}
                  disabled={downloading || filteredCards.length === 0}
                  data-testid="pdf-primary-download-btn"
                  className="w-full inline-flex items-center justify-center gap-2 h-11 px-4 text-sm font-semibold text-white bg-[#0752CE] hover:bg-[#0645B0] disabled:opacity-50 rounded-xl shadow-xs transition-colors"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>
                    {downloading
                      ? progress || 'Generando PDF…'
                      : `Descargar PDF (${filteredCards.length})`}
                  </span>
                </button>
                <p className="text-[11px] text-center text-slate-500 font-mono tabular-nums">
                  {filteredCards.length} {filteredCards.length === 1 ? 'ficha' : 'fichas'} ·{' '}
                  {totalProductPages} {totalProductPages === 1 ? 'pág. de productos' : 'págs. de productos'}
                </p>
              </div>

              {/* 4) OPCIONES AVANZADAS (CERRADO POR DEFECTO) */}
              <div className="bg-white border border-slate-200/85 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
                <button
                  type="button"
                  aria-expanded={showAdvancedPdf}
                  data-testid="pdf-advanced-toggle"
                  onClick={() => setShowAdvancedPdf((v) => !v)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <SlidersHorizontal className="w-4 h-4 text-slate-500 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 flex items-center gap-2">
                        <span>Opciones avanzadas</span>
                        {activeStyle === 'custom' && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                            Personalizado
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        Paleta, portada, cierre y QR, textos y demás ajustes
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 shrink-0">
                    <span>{showAdvancedPdf ? 'Ocultar' : 'Abrir'}</span>
                    {showAdvancedPdf ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </span>
                </button>

                {showAdvancedPdf && (
                  <div className="border-t border-slate-200/80">
                    <div className="p-3.5 bg-slate-50/75 border-b border-slate-200/80 space-y-2.5">
                      <div className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-200/90 rounded-xl focus-within:border-[#0752CE] focus-within:ring-2 focus-within:ring-[#0752CE]/15 transition-shadow">
                        <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <input
                          type="text"
                          value={configSearch}
                          onChange={(e) => setConfigSearch(e.target.value)}
                          placeholder="Buscar opción (precio, stock, QR, portada, filas…)"
                          aria-label="Buscar opción del PDF"
                          className="w-full text-xs bg-transparent text-slate-800 placeholder:text-slate-400 focus:outline-none"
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
                        <div className="grid grid-cols-3 p-1 bg-slate-200/65 rounded-xl gap-1">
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
                                className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 py-1.5 px-1.5 sm:px-2 rounded-lg text-[11px] sm:text-xs font-semibold transition-all whitespace-nowrap ${
                                  active
                                    ? 'bg-white text-slate-950 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                <Icon
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    active ? 'text-[#0752CE]' : 'text-slate-400'
                                  }`}
                                />
                                <span className="sm:hidden">{tab.shortLabel}</span>
                                <span className="hidden sm:inline">{tab.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="p-4 sm:p-5 divide-y divide-slate-100 space-y-4">
                      {/* -------------------- TAB 1: DISEÑO Y DATOS -------------------- */}
                      {(pdfTab === 'pages_data' || isSearchingConfig) && (
                        <div className="space-y-5">
                          {/* Paleta de color */}
                          {matchesConfigSearch('paleta color tema azul negro verde rojo') &&
                            renderPalettePicker(false)}

                          {/* Distribución */}
                          {matchesConfigSearch(
                            'distribucion por pagina hojas columnas filas fichas layout 1 2 3 4 6'
                          ) && (
                            <div className="space-y-2.5 pt-4 border-t border-slate-100">
                              <div className="flex items-center justify-between">
                                <span className="text-[13px] font-semibold text-slate-900">
                                  Fichas por página
                                </span>
                                <span className="text-[11px] font-mono tabular-nums font-semibold text-[#0752CE]">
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
                                        handleAdvancedUpdate({
                                          layoutMode: m.id as PdfLayoutMode,
                                        });
                                        setPreviewPageIndex(0);
                                        setPreviewTab('products');
                                      }}
                                      className={`p-2.5 rounded-xl border text-left transition-all ${
                                        active
                                          ? 'border-[#0752CE]/50 bg-blue-50/85 text-[#0752CE] ring-1 ring-[#0752CE]/15'
                                          : 'border-slate-200/90 hover:border-slate-300 hover:bg-slate-50/70 bg-white text-slate-800'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-1.5 mb-1">
                                        <span className="text-[10px] font-mono tabular-nums font-semibold opacity-75">
                                          {m.badge}
                                        </span>
                                        <div
                                          className={`w-7 h-5 rounded-[3px] border p-0.5 grid gap-0.5 ${
                                            active
                                              ? 'border-[#0752CE]/35 bg-white'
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
                                      <span className="text-xs font-semibold block leading-tight">
                                        {m.title}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Visibilidad y sub-opciones compartidas entre PDF e Imagen PNG */}
                          {matchesConfigSearch(
                            'precios moneda soles dolares tipo de cambio descuento oferta antes tachado stock agotados disponible sku marca especificaciones descripcion variantes boton tienda'
                          ) && (
                            <div className="pt-4 border-t border-slate-100">
                              <VisibleDataControls
                                cfg={cfg}
                                onUpdatePdfDesign={handleAdvancedUpdate}
                                mode="pdf"
                                heading="Datos visibles en cada ficha"
                              />
                            </div>
                          )}

                          {/* Tipografía y Estructura de páginas */}
                          {matchesConfigSearch(
                            'letra fuente tamano indice separadores pie de pagina numeracion'
                          ) && (
                            <div className="space-y-3 pt-4 border-t border-slate-100 text-xs">
                              <span className="text-[13px] font-semibold text-slate-900 block">
                                Tipografía y estructura
                              </span>
                              <div className="grid grid-cols-3 p-1 bg-slate-100/90 rounded-xl gap-1">
                                {[
                                  { id: 'normal', label: 'Normal' },
                                  { id: 'large', label: 'Grande' },
                                  { id: 'extra_large', label: 'Extra Grande' },
                                ].map((f) => (
                                  <button
                                    key={f.id}
                                    type="button"
                                    onClick={() =>
                                      handleAdvancedUpdate({ fontScale: f.id as PdfFontScale })
                                    }
                                    className={`py-1.5 px-2 font-semibold rounded-lg text-center transition-all ${
                                      cfg.fontScale === f.id
                                        ? 'bg-white text-[#0752CE] shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                  >
                                    {f.label}
                                  </button>
                                ))}
                              </div>

                              <div className="space-y-2 pt-0.5">
                                <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={cfg.showIndexPage}
                                    onChange={(e) =>
                                      handleAdvancedUpdate({ showIndexPage: e.target.checked })
                                    }
                                  />
                                  <span>Página de índice por categorías</span>
                                </label>
                                <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={cfg.showCategoryDividers}
                                    onChange={(e) =>
                                      handleAdvancedUpdate({
                                        showCategoryDividers: e.target.checked,
                                      })
                                    }
                                  />
                                  <span>Portadas separadoras entre categorías</span>
                                </label>
                                <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={cfg.showPageFooter}
                                    onChange={(e) =>
                                      handleAdvancedUpdate({ showPageFooter: e.target.checked })
                                    }
                                  />
                                  <span>Pie de página (WhatsApp, web y número de página)</span>
                                </label>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* -------------------- TAB 2: PORTADA -------------------- */}
                      {(pdfTab === 'cover' || isSearchingConfig) &&
                        matchesConfigSearch(
                          'portada primera pagina titulo subtitulo vitrina 4 fotos envios marca destacados'
                        ) && (
                          <div className="space-y-4 pt-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[13px] font-semibold text-slate-900">
                                Diseño y textos de portada
                              </span>
                              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0752CE] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={cfg.showCoverPage}
                                  onChange={(e) =>
                                    handleAdvancedUpdate({ showCoverPage: e.target.checked })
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
                                          handleAdvancedUpdate({
                                            coverStyle: st.id as PdfCoverStyle,
                                          });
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
                                                <span
                                                  className={`rounded-[1px] ${
                                                    active ? 'bg-[#0752CE]/40' : 'bg-slate-300'
                                                  }`}
                                                />
                                                <span
                                                  className={`rounded-[1px] ${
                                                    active ? 'bg-[#0752CE]/40' : 'bg-slate-300'
                                                  }`}
                                                />
                                                <span
                                                  className={`rounded-[1px] ${
                                                    active ? 'bg-[#0752CE]/40' : 'bg-slate-300'
                                                  }`}
                                                />
                                                <span
                                                  className={`rounded-[1px] ${
                                                    active ? 'bg-[#0752CE]/40' : 'bg-slate-300'
                                                  }`}
                                                />
                                              </>
                                            ) : st.id === 'hero_single' ? (
                                              <span
                                                className={`col-span-2 rounded-[1px] ${
                                                  active ? 'bg-[#0752CE]/45' : 'bg-slate-300'
                                                }`}
                                              />
                                            ) : (
                                              <div className="col-span-2 flex flex-col justify-center gap-0.5">
                                                <span
                                                  className={`h-1 rounded-[1px] ${
                                                    active ? 'bg-[#0752CE]/45' : 'bg-slate-300'
                                                  }`}
                                                />
                                                <span
                                                  className={`h-1 rounded-[1px] ${
                                                    active ? 'bg-[#0752CE]/45' : 'bg-slate-300'
                                                  }`}
                                                />
                                                <span
                                                  className={`h-1 rounded-[1px] ${
                                                    active ? 'bg-[#0752CE]/45' : 'bg-slate-300'
                                                  }`}
                                                />
                                              </div>
                                            )}
                                          </div>
                                        </div>
                                        <span className="leading-tight text-center">
                                          {st.title}
                                        </span>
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
                                        handleAdvancedUpdate({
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
                                        handleAdvancedUpdate({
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
                                        handleAdvancedUpdate({
                                          showCoverShippingCard: e.target.checked,
                                        })
                                      }
                                    />
                                    <span>Tarjeta envíos</span>
                                  </label>
                                </div>

                                {cfg.coverStyle !== 'minimal_corporate' && (
                                  <div className="p-3 rounded-lg border border-slate-200 space-y-2 text-xs">
                                    <div className="flex items-center justify-between">
                                      <span className="font-bold text-slate-900 flex items-center gap-1.5">
                                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
                                        <span>
                                          Fotos destacadas en portada (
                                          {(cfg.coverProductIds || []).length}/4)
                                        </span>
                                      </span>
                                      {(cfg.coverProductIds || []).length > 0 && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleAdvancedUpdate({ coverProductIds: [] })
                                          }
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
                                        const isPinned = (cfg.coverProductIds || []).includes(
                                          p0.id
                                        );
                                        return (
                                          <button
                                            key={card.id}
                                            type="button"
                                            onClick={() => toggleCoverProduct(p0.id)}
                                            className={`w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-left ${
                                              isPinned
                                                ? 'bg-amber-50 font-bold'
                                                : 'hover:bg-slate-50'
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
                                          handleAdvancedUpdate({
                                            coverBrandPrefix: e.target.value,
                                          })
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
                                          handleAdvancedUpdate({
                                            coverBrandAccent: e.target.value,
                                          })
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
                                          handleAdvancedUpdate({ coverTitleLine1: e.target.value })
                                        }
                                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-bold"
                                      />
                                    </div>
                                    <div>
                                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                        Subtítulo / Línea 2
                                      </label>
                                      <input
                                        type="text"
                                        value={
                                          cfg.coverTitleLine2?.trim().toUpperCase() === 'DISPONIBLES'
                                            ? 'Productos disponibles'
                                            : cfg.coverTitleLine2
                                        }
                                        onChange={(e) =>
                                          handleAdvancedUpdate({ coverTitleLine2: e.target.value })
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
                                        handleAdvancedUpdate({ coverBadge: e.target.value })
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
                                          handleAdvancedUpdate({
                                            coverSubtitleLine1: e.target.value,
                                          })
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
                                          handleAdvancedUpdate({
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
                                        handleAdvancedUpdate({ coverDescription: e.target.value })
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
                                          handleAdvancedUpdate({ coverWebsite: e.target.value })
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
                                          handleAdvancedUpdate({ coverStockNote: e.target.value })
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
                                            handleAdvancedUpdate({
                                              coverShippingTitle: e.target.value,
                                            })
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
                                            handleAdvancedUpdate({
                                              coverShippingText: e.target.value,
                                            })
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

                      {/* -------------------- TAB 3: PÁGINA FINAL Y QR -------------------- */}
                      {(pdfTab === 'closing_whatsapp' || isSearchingConfig) &&
                        matchesConfigSearch(
                          'cierre pagina final whatsapp pasos qr entregas lima peru pagos garantia yape plin'
                        ) && (
                          <div className="space-y-4 pt-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[13px] font-semibold text-slate-900">
                                Página final y código QR
                              </span>
                              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0752CE] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={cfg.showClosingPage}
                                  onChange={(e) =>
                                    handleAdvancedUpdate({ showClosingPage: e.target.checked })
                                  }
                                />
                                <span>Incluir pág. final</span>
                              </label>
                            </div>

                            <div className="p-3.5 bg-slate-50/75 border border-slate-200/80 rounded-xl space-y-2 text-xs">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 space-y-0.5">
                                  <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                                    <Building2 className="w-3.5 h-3.5 text-[#0752CE]" />
                                    <span>
                                      {s.salesNoteProfile?.companyName || 'TECRUTA'} ·{' '}
                                      {cfg.coverWebsite || 'tecruta.com'}
                                    </span>
                                  </div>
                                  <div className="text-[11px] font-mono tabular-nums text-slate-600 flex items-center gap-1.5 truncate">
                                    <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                                    <span className="truncate">
                                      {activePhones.length > 0
                                        ? activePhones.map((p) => formatPhoneDisplay(p)).join(' · ')
                                        : 'Sin números activos'}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-slate-500">
                                    Compartido con Nota de Venta, portada, pie y código QR.
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={onOpenCompanySettings}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#0752CE] bg-white border border-slate-200/90 hover:border-[#0752CE]/50 hover:bg-blue-50/50 rounded-lg transition-colors shrink-0"
                                >
                                  <span>Editar Empresa y WhatsApp</span>
                                </button>
                              </div>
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
                                      handleAdvancedUpdate({ closingMainTitle: e.target.value })
                                    }
                                    className="w-full px-3 py-1.5 font-bold border border-slate-300 rounded-lg"
                                  />
                                </div>

                                <div className="p-3 border border-slate-200 rounded-lg space-y-2">
                                  <label className="flex items-center justify-between cursor-pointer">
                                    <span className="font-bold text-slate-900">
                                      Pasos de pedido (01–04)
                                    </span>
                                    <input
                                      type="checkbox"
                                      checked={cfg.showClosingSteps}
                                      onChange={(e) =>
                                        handleAdvancedUpdate({
                                          showClosingSteps: e.target.checked,
                                        })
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

                                <div className="p-3 border border-slate-200 rounded-lg space-y-2.5">
                                  <label className="flex items-center justify-between cursor-pointer">
                                    <span className="font-bold text-slate-900">
                                      Banner de entregas y código QR
                                    </span>
                                    <input
                                      type="checkbox"
                                      checked={cfg.showClosingContactBanner}
                                      onChange={(e) =>
                                        handleAdvancedUpdate({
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
                                            handleAdvancedUpdate({
                                              closingShippingLabel1: e.target.value,
                                            })
                                          }
                                          className="px-2 py-1 text-xs font-bold border border-slate-300 rounded"
                                        />
                                        <input
                                          type="text"
                                          value={cfg.closingShippingText1}
                                          onChange={(e) =>
                                            handleAdvancedUpdate({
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
                                            handleAdvancedUpdate({
                                              closingShippingLabel2: e.target.value,
                                            })
                                          }
                                          className="px-2 py-1 text-xs font-bold border border-slate-300 rounded"
                                        />
                                        <input
                                          type="text"
                                          value={cfg.closingShippingText2}
                                          onChange={(e) =>
                                            handleAdvancedUpdate({
                                              closingShippingText2: e.target.value,
                                            })
                                          }
                                          className="col-span-2 px-2 py-1 text-xs border border-slate-300 rounded"
                                        />
                                      </div>

                                      <div className="pt-2 border-t border-slate-100 space-y-1.5">
                                        <label className="flex items-center justify-between cursor-pointer">
                                          <span className="font-bold text-slate-800">
                                            Garantía y Pagos
                                          </span>
                                          <input
                                            type="checkbox"
                                            checked={cfg.showClosingPaymentLine}
                                            onChange={(e) =>
                                              handleAdvancedUpdate({
                                                showClosingPaymentLine: e.target.checked,
                                              })
                                            }
                                          />
                                        </label>
                                        {cfg.showClosingPaymentLine && (
                                          <div className="grid grid-cols-3 gap-1.5">
                                            <input
                                              type="text"
                                              value={cfg.closingPaymentLabel}
                                              onChange={(e) =>
                                                handleAdvancedUpdate({
                                                  closingPaymentLabel: e.target.value,
                                                })
                                              }
                                              aria-label="Etiqueta de Garantía y Pagos"
                                              placeholder="Garantía y Pagos:"
                                              className="px-2 py-1 text-xs font-bold border border-slate-300 rounded"
                                            />
                                            <input
                                              type="text"
                                              value={cfg.closingPaymentText}
                                              onChange={(e) =>
                                                handleAdvancedUpdate({
                                                  closingPaymentText: e.target.value,
                                                })
                                              }
                                              aria-label="Texto de Garantía y Pagos"
                                              placeholder="Yape, Plin, transferencia bancaria y garantía directa…"
                                              className="col-span-2 px-2 py-1 text-xs border border-slate-300 rounded"
                                            />
                                          </div>
                                        )}
                                      </div>

                                      <div className="pt-2 border-t border-slate-100 space-y-2">
                                        <div className="flex items-center justify-between gap-2">
                                          <label className="flex items-center gap-1.5 font-bold text-slate-800 cursor-pointer">
                                            <input
                                              type="checkbox"
                                              checked={cfg.showQrCodes}
                                              onChange={(e) =>
                                                handleAdvancedUpdate({
                                                  showQrCodes: e.target.checked,
                                                })
                                              }
                                            />
                                            <QrCode className="w-3.5 h-3.5 text-[#0752CE]" />
                                            <span>Código QR</span>
                                          </label>
                                          {cfg.showQrCodes && (
                                            <select
                                              value={cfg.qrTargetType}
                                              onChange={(e) =>
                                                handleAdvancedUpdate({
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
                                              handleAdvancedUpdate({ qrCustomUrl: e.target.value })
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
                          onClick={() => {
                            setAdvancedEditedAfterPreset(false);
                            onUpdatePdfDesign(defaultPdfDesign);
                          }}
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
                          <span>Ver en Inventario</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* ==================== MODO IMAGEN PNG (1 A 4 PRODUCTOS): PRODUCTOS -> DESCARGAR -> AVANZADO ==================== */}
          {workMode === 'image' && (
            <>
              {/* 1) QUÉ PRODUCTOS INCLUIR */}
              <section
                aria-label="Productos para imagen PNG"
                className="bg-white border border-slate-200/85 rounded-2xl p-3.5 sm:p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-emerald-50 text-emerald-700 font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <span className="text-[13px] font-semibold text-slate-900">
                      Productos en tu imagen ({activeImageCards.length}/4)
                    </span>
                  </div>
                  {activeImageCards.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => setImageProductCountPreset(1)}
                      className="text-[11px] font-semibold text-emerald-700 hover:underline"
                    >
                      Dejar solo 1
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-500">1–4 fichas</span>
                  )}
                </div>

                {/* Presets rápidos de cantidad */}
                <div className="grid grid-cols-4 gap-1.5">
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
                        className={`p-2 rounded-xl border text-center transition-all ${
                          active
                            ? 'bg-emerald-50/90 text-emerald-900 border-emerald-500/50 ring-1 ring-emerald-500/15'
                            : 'bg-white text-slate-700 border-slate-200/90 hover:border-slate-300 hover:bg-slate-50/70'
                        }`}
                      >
                        <div className="text-xs font-semibold leading-tight">{btn.title}</div>
                        <div
                          className={`text-[10px] mt-0.5 leading-tight ${
                            active ? 'text-emerald-700 font-medium' : 'text-slate-500'
                          }`}
                        >
                          {btn.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Lista compacta de seleccionados */}
                <div className="space-y-1.5">
                  {activeImageCards.map((ic, idx) => {
                    const p0 = ic.variants[0];
                    return (
                      <div
                        key={ic.id}
                        className="p-2 rounded-xl bg-emerald-50/55 border border-emerald-200/80 flex items-center justify-between gap-2 text-xs"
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
                              {p0.brand} · {formatCatalogPrice(p0.price, cfg)}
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
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5">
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

                <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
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
                              {p0.brand} · {formatCatalogPrice(p0.price, cfg)}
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
              </section>

              {/* 2) DESCARGAR PNG DIRECTO */}
              <button
                type="button"
                onClick={() => onDownloadImage(activeImageCards)}
                disabled={downloadingImage || activeImageCards.length === 0}
                data-testid="png-primary-download-btn"
                className="w-full inline-flex items-center justify-center gap-2 h-11 px-4 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl shadow-xs transition-colors"
              >
                <ImageIcon className="w-4 h-4 shrink-0" />
                <span>
                  {downloadingImage
                    ? 'Generando PNG…'
                    : `Descargar PNG (${activeImageCards.length})`}
                </span>
              </button>

              {/* 3) OPCIONES AVANZADAS PNG (CERRADO POR DEFECTO) */}
              <div className="bg-white border border-slate-200/85 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
                <button
                  type="button"
                  aria-expanded={showAdvancedPng}
                  data-testid="png-advanced-toggle"
                  onClick={() => setShowAdvancedPng((v) => !v)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <SlidersHorizontal className="w-4 h-4 text-slate-500 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900">
                        Opciones avanzadas
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        Tamaño de imagen, paleta y datos visibles
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 shrink-0">
                    <span>{showAdvancedPng ? 'Ocultar' : 'Abrir'}</span>
                    {showAdvancedPng ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </span>
                </button>

                {showAdvancedPng && (
                  <div className="p-4 sm:p-5 border-t border-slate-200/80 space-y-5">
                    <div className="space-y-2">
                      <span className="text-[13px] font-semibold text-slate-900 block">
                        Tamaño de imagen
                      </span>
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
                              className={`p-2 rounded-xl border text-center transition-all ${
                                active
                                  ? 'bg-blue-50/85 text-[#0752CE] border-[#0752CE]/45 ring-1 ring-[#0752CE]/15'
                                  : 'bg-white text-slate-700 border-slate-200/90 hover:bg-slate-50/70'
                              }`}
                            >
                              <div className="text-[11px] font-semibold">{fmt.label}</div>
                              <div
                                className={`text-[10px] font-mono tabular-nums ${
                                  active ? 'text-[#0752CE]/80' : 'text-slate-400'
                                }`}
                              >
                                {fmt.sub}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-100">{renderPalettePicker(true)}</div>

                    <div className="pt-4 border-t border-slate-100">
                      <VisibleDataControls
                        cfg={cfg}
                        onUpdatePdfDesign={handleAdvancedUpdate}
                        mode="image"
                        heading="Datos visibles en cada ficha"
                      />
                    </div>
                  </div>
                )}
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
