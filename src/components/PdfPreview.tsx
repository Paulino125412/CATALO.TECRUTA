import React from 'react';
import {
  Edit3,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  type Card,
  type Product,
  type Settings,
  type PdfDesignSettings,
  sections,
  formatCatalogPrice,
  syncFooterCurrencyText,
  label,
  imageSource,
  formatPhoneDisplay,
  formatStockBadgeText,
  computeAdaptiveSpecMetrics,
  resolveCardDescriptionAndSpecs,
  formatCoverCountBadge,
} from '../lib/catalog';
import { type PdfPalette } from '../lib/pdf';

export type WorkFormatMode = 'pdf' | 'image';
export type PreviewTab = 'cover' | 'products' | 'closing' | 'image';

type Props = {
  workMode: WorkFormatMode;
  previewTab: PreviewTab;
  onSelectPdfPreviewTab: (tab: 'cover' | 'products' | 'closing') => void;
  cfg: PdfDesignSettings;
  settings: Settings;
  pal: PdfPalette;
  cur: string;
  activePhones: string[];
  filteredCards: Card[];
  currentPageCards: Card[];
  totalProductPages: number;
  safePageIndex: number;
  cardsPerPage: number;
  onChangePageIndex: (next: number) => void;
  effectiveCopy: {
    line1: string;
    line2: string;
    badge: string;
    description: string;
    scopeSummary: string;
    fileSlug: string;
  };
  coverShowcaseProducts: Product[];
  activeImageCards: Card[];
  qrPreviewUrl: string;
  onEditProduct: (p: Product) => void;
  onSendCardToPng: (card: Card) => void;
};

export function PdfPreview({
  workMode,
  previewTab,
  onSelectPdfPreviewTab,
  cfg,
  settings,
  pal,
  cur,
  activePhones,
  filteredCards,
  currentPageCards,
  totalProductPages,
  safePageIndex,
  cardsPerPage,
  onChangePageIndex,
  effectiveCopy,
  coverShowcaseProducts,
  activeImageCards,
  qrPreviewUrl,
  onEditProduct,
  onSendCardToPng,
}: Props) {
  const isMultiProductImage = activeImageCards.length > 1;
  const activeImageCard = activeImageCards[0] || filteredCards[0];
  const fmtPrice = (amountPen: number) => formatCatalogPrice(amountPen, cfg);
  const footerCenterText = syncFooterCurrencyText(cfg.footerCenterText, cur);

  const imageDimensionLabel =
    cfg.imageFormat === 'story_vertical'
      ? '1080×1600 px'
      : cfg.imageFormat === 'square_post'
      ? '1200×1200 px'
      : '1600×1000 px';

  return (
    <div className="bg-white border border-slate-200/85 rounded-2xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(15,23,42,0.05)] space-y-4 lg:sticky lg:top-20">
      {/* Preview Header: synchronized strictly to the active WorkMode (no duplicate mode switches) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div>
          <span className="text-xs font-medium text-slate-500 block">
            {workMode === 'image'
              ? `Vista previa PNG · ${imageDimensionLabel}`
              : `Vista previa PDF · ${effectiveCopy.scopeSummary}`}
          </span>
          <h2 className="text-[15px] font-semibold tracking-tight text-slate-900 mt-0.5">
            {workMode === 'image'
              ? isMultiProductImage
                ? `${activeImageCards.length} productos · Descripción compacta`
                : '1 producto · Descripción completa'
              : 'Vista previa exacta de exportación'}
          </h2>
        </div>

        {workMode === 'pdf' ? (
          <div className="flex items-center gap-1 p-1 bg-slate-100/90 rounded-xl">
            {[
              { id: 'cover' as const, label: 'Portada' },
              { id: 'products' as const, label: `Productos (${totalProductPages}p)` },
              { id: 'closing' as const, label: 'Pág. Final' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectPdfPreviewTab(t.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap ${
                  previewTab === t.id
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        ) : (
          <span className="text-xs font-mono tabular-nums font-semibold text-emerald-700">
            {activeImageCards.length}/4 seleccionados
          </span>
        )}
      </div>

      {/* ==================== PREVIEW 1: PORTADA PRINCIPAL ==================== */}
      {workMode === 'pdf' && previewTab === 'cover' && (
        <div
          className="rounded-xl overflow-hidden border border-slate-300 grid grid-cols-1 md:grid-cols-12 min-h-[430px] relative shadow-sm"
          style={{ backgroundColor: pal.coverPrimary, color: '#FFFFFF' }}
        >
          <div
            className="absolute top-0 left-0 right-0 h-1.5 z-10"
            style={{ backgroundColor: pal.highlight }}
          />
          <div className="md:col-span-6 p-6 sm:p-7 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="text-3xl font-display font-extrabold tracking-tight">
                <span>{cfg.coverBrandPrefix || 'Tec'}</span>
                <span style={{ color: pal.brandAccent }}>
                  {cfg.coverBrandAccent || 'Ruta'}
                </span>
              </div>

              {effectiveCopy.badge && (
                <div
                  className="inline-block px-3.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider"
                  style={{ backgroundColor: pal.highlight, color: pal.highlightText }}
                >
                  {effectiveCopy.badge}
                </div>
              )}

              {(() => {
                const coverLine1 = effectiveCopy.line1 || 'CATÁLOGO';
                const coverLine2 = effectiveCopy.line2 || 'Productos disponibles';
                const isSubtitleLine2 = coverLine2 !== coverLine2.toUpperCase();
                return (
                  <div className="pt-1 leading-none space-y-1.5">
                    <div className="text-4xl sm:text-[42px] font-display font-extrabold tracking-tight text-white">
                      {coverLine1}
                    </div>
                    <div
                      className={`${
                        isSubtitleLine2
                          ? 'text-xl sm:text-2xl font-display font-bold tracking-tight'
                          : coverLine2.length > 18
                          ? 'text-2xl sm:text-3xl font-display font-extrabold tracking-tight'
                          : 'text-3xl sm:text-4xl font-display font-extrabold tracking-tight'
                      } break-words`}
                      style={{ color: pal.brandAccent }}
                    >
                      {coverLine2}
                    </div>
                  </div>
                );
              })()}

              <div className="w-16 h-1 rounded-full" style={{ backgroundColor: pal.highlight }} />

              <div className="pt-1 text-sm sm:text-base leading-snug text-slate-100">
                <div>{cfg.coverSubtitleLine1}</div>
                <div className="font-extrabold text-white">{cfg.coverSubtitleHighlight}</div>
              </div>

              {effectiveCopy.description && (
                <p className="text-xs text-slate-300 leading-relaxed max-w-md">
                  {effectiveCopy.description}
                </p>
              )}
            </div>

            <div className="space-y-3 pt-5">
              {cfg.showCoverWhatsappPills && activePhones.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {activePhones.map((phone, idx) => (
                    <span
                      key={`${phone}-${idx}`}
                      className="inline-flex items-center px-3.5 py-1.5 rounded-full text-[11px] font-extrabold"
                      style={{ backgroundColor: pal.highlight, color: pal.highlightText }}
                    >
                      WhatsApp {formatPhoneDisplay(phone)}
                    </span>
                  ))}
                </div>
              )}

              {cfg.coverWebsite && (
                <div className="text-lg font-display font-extrabold tracking-tight text-white">
                  {cfg.coverWebsite}
                </div>
              )}

              {cfg.coverStockNote && (
                <div className="text-[11px] text-slate-300">{cfg.coverStockNote}</div>
              )}
            </div>
          </div>

          <div
            className="md:col-span-6 p-5 sm:p-6 flex flex-col justify-between gap-3"
            style={{ backgroundColor: pal.coverSecondary }}
          >
            {cfg.coverStyle === 'showcase_2x2' ? (
              <div className="grid grid-cols-2 gap-3 flex-1">
                {coverShowcaseProducts.slice(0, 4).map((prod) => {
                  const pct =
                    cfg.showPrices &&
                    cfg.showDiscountBadge &&
                    prod.compareAtPrice &&
                    prod.compareAtPrice > prod.price
                      ? Math.round(((prod.compareAtPrice - prod.price) / prod.compareAtPrice) * 100)
                      : 0;
                  return (
                    <div
                      key={prod.id}
                      className="bg-white rounded-2xl p-2.5 flex flex-col justify-between text-slate-900 shadow-md relative"
                    >
                      {pct >= 5 && (
                        <span
                          className="absolute top-2 right-2 px-1.5 py-0.5 rounded text-[10px] font-extrabold z-10"
                          style={{ backgroundColor: pal.highlight, color: pal.highlightText }}
                        >
                          -{pct}%
                        </span>
                      )}
                      <div className="flex-1 flex items-center justify-center px-1 py-1 min-h-[86px]">
                        <img
                          src={imageSource(prod)}
                          alt={prod.name}
                          referrerPolicy="no-referrer"
                          className="h-20 sm:h-24 w-full object-contain"
                        />
                      </div>
                      {cfg.showCoverProductLabels && (
                        <div
                          className="w-full mt-1.5 px-2.5 py-2 rounded-xl flex flex-col gap-1"
                          style={{ backgroundColor: pal.rowAlt }}
                        >
                          <div className="text-xs sm:text-[13px] font-bold leading-snug text-slate-900 line-clamp-2 min-h-[32px]">
                            {prod.name}
                          </div>
                          {cfg.showPrices && (
                            <div
                              className="text-base sm:text-[17px] font-mono font-extrabold leading-tight tracking-tight"
                              style={{ color: pal.accent }}
                            >
                              {fmtPrice(prod.price)}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : cfg.coverStyle === 'hero_single' ? (
              coverShowcaseProducts[0] && (() => {
                const hero = coverShowcaseProducts[0];
                const pct =
                  cfg.showPrices &&
                  cfg.showDiscountBadge &&
                  hero.compareAtPrice &&
                  hero.compareAtPrice > hero.price
                    ? Math.round(((hero.compareAtPrice - hero.price) / hero.compareAtPrice) * 100)
                    : 0;
                return (
                  <div className="bg-white rounded-2xl p-5 flex-1 flex flex-col items-center justify-between text-slate-900 shadow-md relative">
                    {pct >= 5 && (
                      <span
                        className="absolute top-3 right-3 px-2 py-0.5 rounded text-[10px] font-extrabold"
                        style={{ backgroundColor: pal.highlight, color: pal.highlightText }}
                      >
                        -{pct}%
                      </span>
                    )}
                    <img
                      src={imageSource(hero)}
                      alt={hero.name}
                      referrerPolicy="no-referrer"
                      className="h-48 w-full object-contain my-auto"
                    />
                    <div
                      className="w-full p-3 rounded-xl flex items-center justify-between gap-2 border"
                      style={{ backgroundColor: pal.rowAlt, borderColor: pal.cardBorder }}
                    >
                      <div className="min-w-0">
                        <div
                          className="text-[10px] font-extrabold uppercase"
                          style={{ color: pal.accent }}
                        >
                          {hero.brand}
                        </div>
                        <div className="text-xs font-bold truncate font-display">
                          {hero.name}
                        </div>
                      </div>
                      {cfg.showPrices && (
                        <span
                          className="px-2.5 py-1 rounded-lg text-xs font-mono font-extrabold text-white shrink-0"
                          style={{ backgroundColor: pal.accent }}
                        >
                          {fmtPrice(hero.price)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })()
            ) : (
              <div
                className="rounded-2xl p-4 flex-1 space-y-2.5 border border-white/10"
                style={{ backgroundColor: pal.coverPrimary }}
              >
                <div
                  className="text-xs font-extrabold uppercase tracking-wider font-display"
                  style={{ color: pal.highlight }}
                >
                  Categorías Incluidas
                </div>
                <div className="space-y-1.5">
                  {sections.slice(0, 6).map(([secId, secTitle]) => {
                    const cnt = filteredCards.filter((c) => c.section === secId).length;
                    if (cnt === 0) return null;
                    return (
                      <div
                        key={secId}
                        className="bg-white text-slate-900 px-3 py-2 rounded-lg flex items-center justify-between text-xs font-bold shadow-xs"
                      >
                        <span className="truncate">{secTitle}</span>
                        <span
                          className="px-2 py-0.5 rounded text-[10px] font-extrabold shrink-0"
                          style={{ backgroundColor: pal.rowAlt, color: pal.accent }}
                        >
                          {cnt} fichas
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {cfg.showCoverShippingCard && (
              <div className="bg-white text-slate-900 rounded-xl p-3 flex items-center justify-between gap-3 shadow-md relative overflow-hidden">
                <div
                  className="absolute top-0 left-0 right-0 h-1"
                  style={{ backgroundColor: pal.highlight }}
                />
                <div className="min-w-0 pt-0.5">
                  <div className="text-xs font-extrabold text-slate-900">
                    {cfg.coverShippingTitle || 'Envíos a todo el Perú'}
                  </div>
                  <div className="text-[11px] text-slate-600 truncate">
                    {cfg.coverShippingText || settings.shipping}
                  </div>
                </div>
                {(() => {
                  const coverBadge = formatCoverCountBadge(
                    filteredCards.length,
                    filteredCards.reduce((a, b) => a + b.variants.length, 0)
                  );
                  return (
                    <div
                      data-testid="cover-count-badge"
                      className="px-2.5 py-1 rounded-lg shrink-0 font-mono tabular-nums text-white text-right leading-tight"
                      style={{ backgroundColor: pal.accent }}
                    >
                      <div className="text-[10px] font-extrabold">{coverBadge.primary}</div>
                      <div className="text-[9px] text-blue-100 font-semibold">
                        {coverBadge.secondary}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== PREVIEW 2: PÁGINAS DE PRODUCTOS ==================== */}
      {workMode === 'pdf' && previewTab === 'products' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between bg-slate-50/85 border border-slate-200/80 rounded-xl px-3.5 py-2 text-xs">
            <div className="font-medium text-slate-600">
              Hoja{' '}
              <strong className="font-mono tabular-nums text-[#0752CE]">
                {safePageIndex + 1}
              </strong>{' '}
              de <strong className="font-mono tabular-nums text-slate-900">{totalProductPages}</strong> ·{' '}
              <span className="font-semibold text-slate-800">
                {cardsPerPage} {cardsPerPage === 1 ? 'ficha' : 'fichas'} por página
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePageIndex <= 0}
                onClick={() => onChangePageIndex(Math.max(0, safePageIndex - 1))}
                className="w-7 h-7 inline-flex items-center justify-center rounded-lg border border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
                aria-label="Página anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={safePageIndex >= totalProductPages - 1}
                onClick={() =>
                  onChangePageIndex(Math.min(totalProductPages - 1, safePageIndex + 1))
                }
                className="w-7 h-7 inline-flex items-center justify-center rounded-lg border border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
                aria-label="Página siguiente"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            className="rounded-xl overflow-hidden border border-slate-300 flex flex-col min-h-[430px] justify-between"
            style={{ backgroundColor: pal.pageBg }}
          >
            <div
              className="px-5 py-2.5 flex items-center justify-between border-b-4"
              style={{ backgroundColor: pal.headerBg, borderColor: pal.highlight }}
            >
              <div>
                <div className="text-xs font-extrabold text-white uppercase tracking-wider">
                  {sections.find((x) => x[0] === currentPageCards[0]?.section)?.[1] ||
                    'CATÁLOGO DE PRODUCTOS'}
                </div>
                <div className="text-[10px] text-slate-300">
                  {sections.find((x) => x[0] === currentPageCards[0]?.section)?.[2] ||
                    'Selección disponible'}
                </div>
              </div>
              <div className="text-base font-extrabold text-white">
                {cfg.coverBrandPrefix || 'Tec'}
                <span style={{ color: pal.brandAccent }}>
                  {cfg.coverBrandAccent || 'Ruta'}
                </span>
              </div>
            </div>

            <div
              className={`grid flex-1 ${
                cfg.layoutMode === 'six_compact' ? 'p-3 gap-2.5' : 'p-4 gap-3.5'
              } ${
                cfg.layoutMode === 'one_detailed' || cfg.layoutMode === 'two_stacked'
                  ? 'grid-cols-1'
                  : cfg.layoutMode === 'three_columns' || cfg.layoutMode === 'six_compact'
                  ? 'grid-cols-1 md:grid-cols-3'
                  : 'grid-cols-1 md:grid-cols-2'
              }`}
            >
              {currentPageCards.map((c) => {
                const p = c.variants[0];
                const resolvedPdfCard = resolveCardDescriptionAndSpecs(c, {
                  isMultiProductImage: false,
                  specsMaxCount: cfg.specsMaxCount || 3,
                });
                const totalStock = c.variants.reduce((a, b) => a + b.stock, 0);
                const stockBadge = formatStockBadgeText(totalStock, cfg);
                const isSixCompact = cfg.layoutMode === 'six_compact';
                const isCompact =
                  cfg.layoutMode === 'compact_grid_4' ||
                  cfg.layoutMode === 'compact_list' ||
                  isSixCompact;
                const specMetrics = computeAdaptiveSpecMetrics(
                  resolvedPdfCard.specs,
                  isCompact ? Math.min(3, cfg.specsMaxCount || 2) : cfg.specsMaxCount || 3,
                  isCompact
                );
                const discountPct =
                  cfg.showPrices &&
                  cfg.showDiscountBadge &&
                  p.compareAtPrice &&
                  p.compareAtPrice > p.price
                    ? Math.round(((p.compareAtPrice - p.price) / p.compareAtPrice) * 100)
                    : 0;
                const showPhotoBrandPill =
                  cfg.showBrandBadge && cfg.brandBadgeStyle === 'pill_photo';
                const showPhotoDiscount = discountPct >= 5;

                return (
                  <div
                    key={c.id}
                    className={`rounded-xl flex flex-col justify-between border shadow-xs min-w-0 overflow-hidden ${
                      isSixCompact ? 'p-2.5' : 'p-3.5'
                    }`}
                    style={{
                      backgroundColor: pal.cardBg,
                      borderColor: pal.cardBorder,
                    }}
                  >
                    <div
                      className={`grid ${isSixCompact ? 'gap-2' : 'gap-3'} ${
                        cfg.layoutMode === 'three_columns' || isSixCompact
                          ? 'grid-cols-1'
                          : 'grid-cols-1 sm:grid-cols-[38%_1fr]'
                      }`}
                    >
                      <div
                        className={`rounded-lg flex flex-col items-center justify-between border relative ${
                          isSixCompact ? 'p-2' : 'p-2.5'
                        }`}
                        style={{ backgroundColor: pal.photoBg, borderColor: '#E2E8F0' }}
                      >
                        {(showPhotoBrandPill || showPhotoDiscount) && (
                          <div
                            className={`w-full flex gap-1 min-w-0 ${
                              showPhotoBrandPill &&
                              showPhotoDiscount &&
                              !isSixCompact &&
                              cfg.layoutMode !== 'one_detailed' &&
                              cfg.layoutMode !== 'two_stacked'
                                ? 'flex-col items-stretch'
                                : showPhotoBrandPill && showPhotoDiscount
                                ? 'items-center justify-between'
                                : showPhotoDiscount
                                ? 'items-center justify-end'
                                : 'items-center justify-center'
                            }`}
                          >
                            {showPhotoBrandPill && (
                              <span
                                className={`py-0.5 px-1.5 rounded bg-white text-[9px] font-extrabold uppercase border border-slate-200 whitespace-nowrap truncate min-w-0 text-center ${
                                  showPhotoDiscount &&
                                  (isSixCompact ||
                                    cfg.layoutMode === 'one_detailed' ||
                                    cfg.layoutMode === 'two_stacked')
                                    ? 'max-w-[65%]'
                                    : 'w-full'
                                }`}
                                style={{ color: pal.accent }}
                                title={p.brand}
                              >
                                {p.brand}
                              </span>
                            )}
                            {showPhotoDiscount && (
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold whitespace-nowrap shrink-0 text-center ${
                                  showPhotoBrandPill &&
                                  !isSixCompact &&
                                  cfg.layoutMode !== 'one_detailed' &&
                                  cfg.layoutMode !== 'two_stacked'
                                    ? 'self-end'
                                    : ''
                                }`}
                                style={{ backgroundColor: pal.highlight, color: pal.highlightText }}
                              >
                                -{discountPct}%{isSixCompact ? '' : ' OFF'}
                              </span>
                            )}
                          </div>
                        )}
                        <img
                          src={imageSource(p)}
                          alt={p.name}
                          referrerPolicy="no-referrer"
                          className={`${
                            isSixCompact ? 'h-16' : isCompact ? 'h-20' : 'h-28'
                          } w-full object-contain my-1.5 mix-blend-multiply`}
                        />
                        {stockBadge && (
                          <span
                            className="w-full text-center py-0.5 px-1.5 rounded text-[9px] font-extrabold whitespace-nowrap truncate"
                            style={{ backgroundColor: pal.badgeBg, color: pal.badgeText }}
                          >
                            {stockBadge}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1.5 min-w-0">
                        {cfg.showBrandBadge && cfg.brandBadgeStyle === 'text_header' && (
                          <div
                            className="text-[10px] font-extrabold uppercase whitespace-nowrap truncate"
                            style={{ color: pal.accent }}
                          >
                            {p.brand}
                          </div>
                        )}
                        <h4
                          className={`font-extrabold leading-snug break-words ${
                            isSixCompact
                              ? 'text-[10.5px]'
                              : cfg.fontScale === 'extra_large'
                              ? 'text-sm'
                              : cfg.fontScale === 'large'
                              ? 'text-xs'
                              : 'text-[11px]'
                          }`}
                          style={{ color: pal.ink }}
                        >
                          {c.title}
                        </h4>
                        {cfg.showDescription && resolvedPdfCard.description && (
                          <p
                            className={`leading-snug break-words whitespace-normal ${
                              isSixCompact ? 'line-clamp-2' : ''
                            }`}
                            style={{
                              color: pal.muted,
                              fontSize: specMetrics.visibleSpecs.length >= 4 ? '9.2px' : '10px',
                            }}
                          >
                            {resolvedPdfCard.description}
                          </p>
                        )}
                        {cfg.showSpecs && specMetrics.visibleSpecs.length > 0 && (
                          <div className="space-y-1 pt-0.5">
                            {specMetrics.visibleSpecs.map((f) => (
                              <div
                                key={f.label}
                                className={`rounded font-semibold whitespace-normal break-words ${
                                  cfg.specsStyle === 'boxed_rows' ? 'px-2 py-1' : 'px-0 py-0.5'
                                }`}
                                style={{
                                  backgroundColor:
                                    cfg.specsStyle === 'boxed_rows' ? pal.photoBg : 'transparent',
                                  color: pal.ink,
                                  fontSize: `${specMetrics.fontSizePx}px`,
                                  lineHeight: specMetrics.lineHeight,
                                }}
                              >
                                {cfg.specsStyle === 'clean_inline' ? '• ' : ''}
                                <span className="font-extrabold">{f.label}:</span> {f.value}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div
                      className={`${
                        isSixCompact ? 'mt-2 pt-2' : 'mt-2.5 pt-2.5'
                      } border-t border-slate-200 flex flex-col gap-1.5 min-w-0`}
                    >
                      <div className="flex items-center justify-between gap-1.5 min-w-0">
                        {cfg.showSku && cfg.skuPlacement !== 'variants_only' ? (
                          <span className="text-[9.5px] font-mono font-semibold text-slate-500 truncate min-w-0">
                            SKU: {p.sku}
                          </span>
                        ) : (
                          <span />
                        )}
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEditProduct(p)}
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0752CE] hover:underline"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onSendCardToPng(c)}
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 hover:underline"
                          >
                            <ImageIcon className="w-3 h-3" />
                            <span>A PNG</span>
                          </button>
                        </div>
                      </div>

                      <div
                        className={
                          isSixCompact
                            ? 'flex flex-col gap-1.5 min-w-0'
                            : 'flex flex-wrap items-center justify-between gap-2 min-w-0'
                        }
                      >
                        {cfg.showPrices && (
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span
                              className={`rounded-md font-mono tabular-nums font-extrabold whitespace-nowrap border ${
                                isSixCompact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
                              }`}
                              style={{
                                backgroundColor: pal.rowAlt,
                                color: pal.accent,
                                borderColor: pal.accent,
                              }}
                            >
                              {fmtPrice(p.price)}
                            </span>
                            {cfg.showComparePrice &&
                              p.compareAtPrice &&
                              p.compareAtPrice > p.price && (
                                <del className="text-[10px] text-slate-400 font-mono whitespace-nowrap">
                                  {fmtPrice(p.compareAtPrice)}
                                </del>
                              )}
                          </div>
                        )}
                        {cfg.showCardActionButton && (
                          <span
                            className={`rounded-md font-extrabold text-white whitespace-nowrap truncate ${
                              isSixCompact
                                ? 'w-full text-center px-2 py-1 text-[9px]'
                                : 'px-2.5 py-1 text-[9.5px] ml-auto'
                            }`}
                            style={{ backgroundColor: pal.accent }}
                            title={cfg.cardActionText || 'VER EN TIENDA >'}
                          >
                            {cfg.cardActionText || 'VER EN TIENDA >'}
                          </span>
                        )}
                      </div>

                      {cfg.showVariantsList && !isCompact && c.variants.length > 1 && (
                        <div className="space-y-1 pt-0.5">
                          {c.variants.slice(0, cfg.maxVariantsPerCard || 4).map((v, idx) => (
                            <div
                              key={v.id}
                              className="px-2 py-1 rounded border border-slate-200 flex items-center justify-between gap-2 text-[9.5px]"
                              style={{
                                backgroundColor: idx % 2 === 0 ? pal.rowAlt : '#FFFFFF',
                                color: pal.ink,
                              }}
                            >
                              <span className="font-bold whitespace-normal break-words leading-tight">
                                {label(v, c.labels)}
                              </span>
                              <span className="font-mono text-[8.5px] text-slate-500 shrink-0">
                                {cfg.showSku && cfg.skuPlacement !== 'card_only'
                                  ? `SKU: ${v.sku} · `
                                  : ''}
                                {cfg.showStockCount && cfg.showVariantStock
                                  ? `Stock: ${v.stock} · `
                                  : ''}
                                {cfg.showPrices ? fmtPrice(v.price) : ''}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {cfg.showPageFooter && (
              <div
                className="px-5 py-2 flex items-center justify-between gap-2 text-[10px] text-white"
                style={{ backgroundColor: pal.headerBg }}
              >
                <span className="shrink-0">
                  {cfg.showFooterWhatsapp && activePhones.length > 0
                    ? activePhones
                        .slice(0, 2)
                        .map((p) => `WhatsApp ${formatPhoneDisplay(p)}`)
                        .join(' · ')
                    : ''}
                </span>
                <span className="text-slate-300 truncate">{footerCenterText}</span>
                <span style={{ color: pal.highlight }} className="font-bold shrink-0">
                  {cfg.showFooterWeb ? cfg.coverWebsite : ''}{' '}
                  {cfg.showFooterPageNumbers
                    ? `· Pág. ${String(safePageIndex + 2).padStart(2, '0')}`
                    : ''}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== PREVIEW 3: PÁGINA FINAL (4 PASOS + CONTACTO + QR) ==================== */}
      {workMode === 'pdf' && previewTab === 'closing' && (
        <div
          className="rounded-xl overflow-hidden border border-slate-300 flex flex-col min-h-[430px] justify-between"
          style={{ backgroundColor: pal.pageBg }}
        >
          <div
            className="px-5 py-2.5 flex items-center justify-between border-b-4"
            style={{ backgroundColor: pal.headerBg, borderColor: pal.highlight }}
          >
            <div>
              <div className="text-xs font-extrabold text-white uppercase tracking-wider">
                {cfg.closingHeaderTitle}
              </div>
              <div className="text-[10px] text-slate-300">{cfg.closingHeaderSubtitle}</div>
            </div>
            <div className="text-base font-extrabold text-white">
              {cfg.coverBrandPrefix || 'Tec'}
              <span style={{ color: pal.brandAccent }}>
                {cfg.coverBrandAccent || 'Ruta'}
              </span>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-5 flex-1 flex flex-col justify-between">
            <div className="space-y-4">
              <h3
                className="text-xl sm:text-2xl font-black tracking-tight"
                style={{ color: pal.ink }}
              >
                {cfg.closingMainTitle}
              </h3>

              {cfg.showClosingSteps && (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  {cfg.closingSteps.slice(0, 4).map((st, idx) => (
                    <div
                      key={idx}
                      className="bg-white rounded-xl p-4 border border-slate-200 flex flex-col justify-between relative overflow-hidden"
                    >
                      {cfg.closingStepStyle === 'elevated_cards' && (
                        <div
                          className="absolute top-0 left-0 right-0 h-1"
                          style={{
                            backgroundColor: idx % 2 === 0 ? pal.accent : pal.highlight,
                          }}
                        />
                      )}
                      <div>
                        <div
                          className="text-2xl font-black font-mono mb-2"
                          style={{ color: pal.accent }}
                        >
                          {st.num}
                        </div>
                        <div className="text-xs font-extrabold mb-1.5" style={{ color: pal.ink }}>
                          {st.title}
                        </div>
                        <p className="text-[11px] leading-relaxed" style={{ color: pal.muted }}>
                          {st.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {cfg.showClosingContactBanner && (
              <div
                className="rounded-2xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-5 text-white"
                style={{ backgroundColor: pal.coverPrimary }}
              >
                <div className="space-y-3 flex-1">
                  <div
                    className="text-sm font-black uppercase tracking-wider"
                    style={{ color: pal.highlight }}
                  >
                    {cfg.closingBannerTitle}
                  </div>

                  {cfg.showClosingWhatsappPills && activePhones.length > 0 && (
                    <div className="flex flex-wrap gap-2.5">
                      {activePhones.map((phone, idx) => (
                        <span
                          key={`${phone}-${idx}`}
                          className="inline-flex items-center px-4 py-1.5 rounded-full text-xs font-extrabold"
                          style={{
                            backgroundColor: pal.highlight,
                            color: pal.highlightText,
                          }}
                        >
                          WhatsApp {formatPhoneDisplay(phone)}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="space-y-1 text-xs text-slate-200 pt-1">
                    <div>
                      <strong className="text-white">{cfg.closingShippingLabel1}</strong>{' '}
                      <span>{cfg.closingShippingText1}</span>
                    </div>
                    <div>
                      <strong className="text-white">{cfg.closingShippingLabel2}</strong>{' '}
                      <span>{cfg.closingShippingText2}</span>
                    </div>
                    {cfg.showClosingPaymentLine && (
                      <div>
                        <strong style={{ color: pal.highlight }}>
                          {cfg.closingPaymentLabel}
                        </strong>{' '}
                        <span>{cfg.closingPaymentText}</span>
                      </div>
                    )}
                  </div>
                </div>

                {cfg.showQrCodes && (
                  <div className="bg-white rounded-xl p-2.5 flex flex-col items-center justify-center shrink-0">
                    {qrPreviewUrl ? (
                      <img
                        src={qrPreviewUrl}
                        alt="Código QR del catálogo"
                        className="w-24 h-24 object-contain"
                      />
                    ) : (
                      <div className="w-24 h-24 bg-slate-100 rounded flex items-center justify-center text-[10px] text-slate-400">
                        QR
                      </div>
                    )}
                    {cfg.qrCaption && (
                      <span className="text-[10px] font-extrabold text-slate-900 mt-1">
                        {cfg.qrCaption}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {cfg.showPageFooter && (
            <div
              className="px-5 py-2 flex items-center justify-between text-[10px] text-white"
              style={{ backgroundColor: pal.headerBg }}
            >
              <span>
                {cfg.showFooterWhatsapp && activePhones.length > 0
                  ? activePhones
                      .slice(0, 2)
                      .map((p) => `WhatsApp ${formatPhoneDisplay(p)}`)
                      .join(' · ')
                  : ''}
              </span>
              <span style={{ color: pal.highlight }} className="font-bold">
                {cfg.coverWebsite} · Pág. Final
              </span>
            </div>
          )}
        </div>
      )}

      {/* ==================== PREVIEW 4: IMAGEN PNG (1 A 4 PRODUCTOS) ==================== */}
      {workMode === 'image' && activeImageCards.length > 0 && (
        <div
          className={`rounded-xl overflow-hidden border border-slate-300 flex flex-col justify-between mx-auto ${
            cfg.imageFormat === 'story_vertical'
              ? 'max-w-md'
              : cfg.imageFormat === 'square_post'
              ? 'max-w-xl'
              : 'w-full'
          }`}
          style={{ backgroundColor: pal.pageBg }}
        >
          <div
            className="px-5 py-3 flex items-center justify-between border-b-4"
            style={{ backgroundColor: pal.headerBg, borderColor: pal.highlight }}
          >
            <div className="text-lg font-extrabold text-white">
              {cfg.coverBrandPrefix || 'Tec'}
              <span style={{ color: pal.brandAccent }}>
                {cfg.coverBrandAccent || 'Ruta'}
              </span>
            </div>
            <span className="text-[11px] font-extrabold text-slate-200 uppercase tracking-wider">
              {isMultiProductImage
                ? `SELECCIÓN ESPECIAL · ${activeImageCards.length} PRODUCTOS`
                : sections.find((x) => x[0] === activeImageCards[0].section)?.[1] ||
                  'FICHA TÉCNICA OFICIAL'}
            </span>
          </div>

          {/* CASO A: 1 SOLO PRODUCTO -> DESCRIPCIÓN 100% COMPLETA */}
          {!isMultiProductImage &&
            activeImageCard &&
            (() => {
              const p = activeImageCard.variants[0];
              const resolvedContent = resolveCardDescriptionAndSpecs(activeImageCard, {
                isMultiProductImage: false,
                specsMaxCount: cfg.specsMaxCount || 4,
              });
              const specMetrics = computeAdaptiveSpecMetrics(
                resolvedContent.specs,
                cfg.specsMaxCount || 4,
                false
              );
              const totalStock = activeImageCard.variants.reduce((a, b) => a + b.stock, 0);
              const stockBadge = formatStockBadgeText(totalStock, cfg);
              const isVertical =
                cfg.imageFormat === 'story_vertical' || cfg.imageFormat === 'square_post';
              const discountPct =
                cfg.showPrices &&
                cfg.showDiscountBadge &&
                p.compareAtPrice &&
                p.compareAtPrice > p.price
                  ? Math.round(((p.compareAtPrice - p.price) / p.compareAtPrice) * 100)
                  : 0;

              return (
                <div className="p-4 sm:p-5">
                  <div
                    className={`rounded-2xl p-4 border grid gap-4 ${
                      isVertical ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-12'
                    }`}
                    style={{ backgroundColor: pal.cardBg, borderColor: pal.cardBorder }}
                  >
                    <div
                      className={`${
                        isVertical ? '' : 'md:col-span-5'
                      } rounded-xl p-3 flex flex-col items-center justify-between border relative`}
                      style={{ backgroundColor: pal.photoBg, borderColor: '#E2E8F0' }}
                    >
                      {(cfg.showBrandBadge || discountPct >= 5) && (
                        <div className="w-full flex items-center justify-between gap-1.5">
                          {cfg.showBrandBadge ? (
                            <span
                              className="px-2.5 py-0.5 rounded bg-white text-[10px] font-extrabold uppercase border border-slate-200 whitespace-nowrap truncate"
                              style={{ color: pal.accent }}
                            >
                              {p.brand}
                            </span>
                          ) : (
                            <span />
                          )}
                          {discountPct >= 5 && (
                            <span
                              className="px-2 py-0.5 rounded text-[10px] font-extrabold whitespace-nowrap shrink-0"
                              style={{ backgroundColor: pal.highlight, color: pal.highlightText }}
                            >
                              -{discountPct}% OFF
                            </span>
                          )}
                        </div>
                      )}
                      <img
                        src={imageSource(p)}
                        alt={activeImageCard.title}
                        referrerPolicy="no-referrer"
                        className="h-44 w-full object-contain my-2 mix-blend-multiply"
                      />
                      {stockBadge && (
                        <span
                          className="w-full text-center py-1 px-2 rounded text-[10px] font-extrabold"
                          style={{ backgroundColor: pal.badgeBg, color: pal.badgeText }}
                        >
                          {stockBadge}
                        </span>
                      )}
                    </div>

                    <div
                      className={`${
                        isVertical ? '' : 'md:col-span-7'
                      } flex flex-col justify-between space-y-3`}
                    >
                      <div className="space-y-2">
                        <h3
                          className="text-base sm:text-lg font-black leading-snug break-words"
                          style={{ color: pal.ink }}
                        >
                          {activeImageCard.title}
                        </h3>
                        {cfg.showSku && p.sku && (
                          <div className="text-xs font-mono font-bold text-slate-500">
                            SKU: {p.sku} · Marca: {p.brand}
                          </div>
                        )}
                        {cfg.showDescription && resolvedContent.description && (
                          <p
                            className="text-xs leading-relaxed whitespace-normal break-words"
                            style={{ color: pal.muted }}
                          >
                            {resolvedContent.description}
                          </p>
                        )}
                        {cfg.showSpecs && specMetrics.visibleSpecs.length > 0 && (
                          <div className="space-y-1.5 pt-1">
                            {specMetrics.visibleSpecs.map((f) => (
                              <div
                                key={f.label}
                                className={`rounded-lg font-semibold break-words ${
                                  cfg.specsStyle === 'boxed_rows' ? 'px-2.5 py-1.5' : 'px-0 py-0.5'
                                }`}
                                style={{
                                  backgroundColor:
                                    cfg.specsStyle === 'boxed_rows' ? pal.photoBg : 'transparent',
                                  color: pal.ink,
                                  fontSize: `${specMetrics.fontSizePx}px`,
                                  lineHeight: specMetrics.lineHeight,
                                }}
                              >
                                {cfg.specsStyle === 'clean_inline' ? '• ' : ''}
                                <span className="font-extrabold">{f.label}:</span> {f.value}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {cfg.showPrices && (
                        <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <div
                              className="px-4 py-2 rounded-xl border"
                              style={{ backgroundColor: pal.rowAlt, borderColor: pal.accent }}
                            >
                              <span
                                className="block text-[9px] font-extrabold uppercase"
                                style={{ color: pal.muted }}
                              >
                                PRECIO OFICIAL
                              </span>
                              <span
                                className="text-lg font-black font-mono tabular-nums"
                                style={{ color: pal.accent }}
                              >
                                {fmtPrice(p.price)}
                              </span>
                            </div>
                            {cfg.showComparePrice &&
                              p.compareAtPrice &&
                              p.compareAtPrice > p.price && (
                                <del className="text-xs text-slate-400 font-mono whitespace-nowrap">
                                  {fmtPrice(p.compareAtPrice)}
                                </del>
                              )}
                          </div>
                          {activeImageCard.variants.length > 1 && (
                            <div className="text-[11px] font-semibold text-slate-600">
                              {activeImageCard.variants.length} opciones disponibles
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

          {/* CASO B: 2 A 4 PRODUCTOS -> DESCRIPCIÓN COMPACTA */}
          {isMultiProductImage && (
            <div
              className={`p-4 grid gap-3 ${
                activeImageCards.length === 2 && cfg.imageFormat === 'story_vertical'
                  ? 'grid-cols-1'
                  : 'grid-cols-1 sm:grid-cols-2'
              }`}
            >
              {activeImageCards.map((card) => {
                const p = card.variants[0];
                const compactContent = resolveCardDescriptionAndSpecs(card, {
                  isMultiProductImage: true,
                  specsMaxCount: cfg.specsMaxCount || 3,
                });
                const totalStock = card.variants.reduce((a, b) => a + b.stock, 0);
                const stockBadge = formatStockBadgeText(totalStock, cfg);
                const discountPct =
                  cfg.showPrices &&
                  cfg.showDiscountBadge &&
                  p.compareAtPrice &&
                  p.compareAtPrice > p.price
                    ? Math.round(((p.compareAtPrice - p.price) / p.compareAtPrice) * 100)
                    : 0;

                return (
                  <div
                    key={card.id}
                    className="rounded-xl p-3 border flex flex-col justify-between gap-2.5"
                    style={{ backgroundColor: pal.cardBg, borderColor: pal.cardBorder }}
                  >
                    <div className="grid grid-cols-[38%_1fr] gap-2.5 items-start">
                      <div
                        className="rounded-lg p-2 flex flex-col items-center justify-between border relative"
                        style={{ backgroundColor: pal.photoBg, borderColor: '#E2E8F0' }}
                      >
                        {(cfg.showBrandBadge || discountPct >= 5) && (
                          <div
                            className={`w-full flex items-center gap-1 min-w-0 ${
                              cfg.showBrandBadge && discountPct >= 5
                                ? 'justify-between'
                                : discountPct >= 5
                                ? 'justify-end'
                                : 'justify-center'
                            }`}
                          >
                            {cfg.showBrandBadge && (
                              <span
                                className={`py-0.5 px-1.5 rounded bg-white text-[8.5px] font-extrabold uppercase border border-slate-200 whitespace-nowrap truncate min-w-0 ${
                                  discountPct >= 5 ? 'max-w-[60%]' : 'w-full text-center'
                                }`}
                                style={{ color: pal.accent }}
                              >
                                {p.brand}
                              </span>
                            )}
                            {discountPct >= 5 && (
                              <span
                                className="px-1.5 py-0.5 rounded text-[8.5px] font-extrabold whitespace-nowrap shrink-0"
                                style={{ backgroundColor: pal.highlight, color: pal.highlightText }}
                              >
                                -{discountPct}%
                              </span>
                            )}
                          </div>
                        )}
                        <img
                          src={imageSource(p)}
                          alt={card.title}
                          referrerPolicy="no-referrer"
                          className="h-24 w-full object-contain my-1 mix-blend-multiply"
                        />
                        {stockBadge && (
                          <span
                            className="w-full text-center py-0.5 px-1 rounded text-[8.5px] font-extrabold whitespace-nowrap truncate"
                            style={{ backgroundColor: pal.badgeBg, color: pal.badgeText }}
                          >
                            {stockBadge}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1 min-w-0">
                        <h4
                          className="text-xs font-extrabold leading-snug break-words"
                          style={{ color: pal.ink }}
                        >
                          {card.title}
                        </h4>
                        {cfg.showSku && p.sku && (
                          <div className="text-[9.5px] font-mono font-bold text-slate-500">
                            SKU: {p.sku}
                          </div>
                        )}
                        {cfg.showDescription && compactContent.description && (
                          <p
                            className="text-[10px] leading-snug break-words"
                            style={{ color: pal.muted }}
                          >
                            {compactContent.description}
                          </p>
                        )}
                        {cfg.showSpecs && compactContent.specs.length > 0 && (
                          <div className="space-y-1 pt-0.5">
                            {compactContent.specs.map((f) => (
                              <div
                                key={f.label}
                                className={`rounded text-[9.5px] font-semibold break-words ${
                                  cfg.specsStyle === 'boxed_rows' ? 'px-2 py-0.5' : 'px-0 py-0.5'
                                }`}
                                style={{
                                  backgroundColor:
                                    cfg.specsStyle === 'boxed_rows' ? pal.photoBg : 'transparent',
                                  color: pal.ink,
                                }}
                              >
                                {cfg.specsStyle === 'clean_inline' ? '• ' : ''}
                                <span className="font-extrabold">{f.label}:</span> {f.value}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {cfg.showPrices && (
                      <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="px-2.5 py-1 rounded-md font-mono tabular-nums text-xs font-extrabold border whitespace-nowrap"
                            style={{
                              backgroundColor: pal.rowAlt,
                              color: pal.accent,
                              borderColor: pal.accent,
                            }}
                          >
                            {fmtPrice(p.price)}
                          </span>
                          {cfg.showComparePrice &&
                            p.compareAtPrice &&
                            p.compareAtPrice > p.price && (
                              <del className="text-[10px] text-slate-400 font-mono whitespace-nowrap">
                                {fmtPrice(p.compareAtPrice)}
                              </del>
                            )}
                        </div>
                        {card.variants.length > 1 && (
                          <span className="text-[10px] font-semibold text-slate-500">
                            {card.variants.length} variantes
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Barra Inferior de Contacto */}
          <div
            className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-white"
            style={{ backgroundColor: pal.coverPrimary }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="text-[10px] font-black uppercase tracking-wider"
                style={{ color: pal.highlight }}
              >
                PEDIDOS:
              </span>
              {activePhones.slice(0, 2).map((phone, idx) => (
                <span
                  key={`${phone}-${idx}`}
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold"
                  style={{ backgroundColor: pal.highlight, color: pal.highlightText }}
                >
                  WhatsApp {formatPhoneDisplay(phone)}
                </span>
              ))}
            </div>
            <span className="text-xs font-extrabold">
              {cfg.coverWebsite || 'tecruta.com'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
