import React, { useEffect, useState } from 'react';
import {
  type PdfDesignSettings,
  type PdfStockDisplayMode,
  isUsdCurrency,
  resolveExchangeRate,
  syncFooterCurrencyText,
} from '../lib/catalog';

type Props = {
  cfg: PdfDesignSettings;
  onUpdatePdfDesign: (partial: Partial<PdfDesignSettings>) => void;
  mode: 'pdf' | 'image';
  heading?: string;
};

export function VisibleDataControls({
  cfg,
  onUpdatePdfDesign,
  mode,
  heading = 'Datos visibles en cada ficha',
}: Props) {
  const usdActive = isUsdCurrency(cfg.currencySymbol);
  const resolvedRate = resolveExchangeRate(cfg.exchangeRate);
  const [rateDraft, setRateDraft] = useState<string>(String(resolvedRate));

  useEffect(() => {
    const parsed = Number(rateDraft);
    if (!Number.isFinite(parsed) || Math.abs(parsed - resolvedRate) > 0.0001) {
      setRateDraft(String(resolvedRate));
    }
  }, [resolvedRate]);

  function handleSelectCurrency(sym: string) {
    const nextFooter = syncFooterCurrencyText(cfg.footerCenterText, sym);
    const update: Partial<PdfDesignSettings> = {
      currencySymbol: sym,
      footerCenterText: nextFooter,
    };
    if (isUsdCurrency(sym) && (!cfg.exchangeRate || cfg.exchangeRate <= 0)) {
      update.exchangeRate = resolvedRate;
    }
    onUpdatePdfDesign(update);
  }

  function handleRateChange(raw: string) {
    setRateDraft(raw);
    const parsed = Number(raw.replace(',', '.'));
    if (Number.isFinite(parsed) && parsed > 0) {
      onUpdatePdfDesign({ exchangeRate: Math.round(parsed * 1000) / 1000 });
    }
  }

  function handleRateBlur() {
    const parsed = Number(rateDraft.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setRateDraft(String(resolvedRate));
    } else {
      const normalized = Math.round(parsed * 1000) / 1000;
      setRateDraft(String(normalized));
      if (Math.abs(normalized - resolvedRate) > 0.0001) {
        onUpdatePdfDesign({ exchangeRate: normalized });
      }
    }
  }

  return (
    <div className="space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-slate-900">
          {heading}
        </span>
        <span className="text-[11px] text-slate-400">
          Compartido PDF y PNG
        </span>
      </div>

      <div className="divide-y divide-slate-100 rounded-xl bg-slate-50/60 border border-slate-200/75 px-3.5">
        {/* Precios */}
        <div className="py-3 space-y-2.5">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="font-semibold text-slate-900">Mostrar precios</span>
            <input
              type="checkbox"
              checked={cfg.showPrices}
              onChange={(e) => onUpdatePdfDesign({ showPrices: e.target.checked })}
              className="w-4 h-4 rounded"
            />
          </label>
          {cfg.showPrices && (
            <div className="pt-2 border-t border-slate-200/60 space-y-2.5">
              <div className="flex flex-wrap gap-4 text-slate-700">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cfg.showComparePrice}
                    onChange={(e) => onUpdatePdfDesign({ showComparePrice: e.target.checked })}
                  />
                  <span>Precio anterior</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cfg.showDiscountBadge}
                    onChange={(e) => onUpdatePdfDesign({ showDiscountBadge: e.target.checked })}
                  />
                  <span>Insignia -% OFF</span>
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium text-slate-500">Moneda:</span>
                <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-200/70 rounded-lg">
                  {['S/', 'US$', 'S/ (Inc. IGV)'].map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => handleSelectCurrency(sym)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                        cfg.currencySymbol === sym
                          ? 'bg-white text-[#0752CE] shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {sym}
                    </button>
                  ))}
                </div>
              </div>
              {usdActive && (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/60">
                  <label
                    htmlFor={`exchange-rate-${mode}`}
                    className="text-[11px] font-medium text-slate-700"
                  >
                    Tipo de cambio (S/ por US$)
                  </label>
                  <input
                    id={`exchange-rate-${mode}`}
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    value={rateDraft}
                    onChange={(e) => handleRateChange(e.target.value)}
                    onBlur={handleRateBlur}
                    aria-label="Tipo de cambio"
                    className="w-24 px-2.5 py-1 text-xs font-mono font-semibold text-right border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#0752CE]"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Stock */}
        <div className="py-3 space-y-2.5">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="font-semibold text-slate-900">Mostrar stock</span>
            <input
              type="checkbox"
              checked={cfg.showStockCount}
              onChange={(e) => onUpdatePdfDesign({ showStockCount: e.target.checked })}
              className="w-4 h-4 rounded"
            />
          </label>
          {cfg.showStockCount && (
            <div className="grid grid-cols-3 gap-1 p-0.5 bg-slate-200/70 rounded-lg">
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
                  className={`py-1.5 px-2 rounded-md text-[11px] font-semibold text-center transition-all ${
                    cfg.stockDisplayMode === stMode.id
                      ? 'bg-white text-[#0752CE] shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {stMode.label}
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-4 pt-0.5 text-slate-700">
            {mode === 'pdf' && (
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.showVariantStock}
                  onChange={(e) => onUpdatePdfDesign({ showVariantStock: e.target.checked })}
                />
                <span>Stock en variantes</span>
              </label>
            )}
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.includeOutOfStock}
                onChange={(e) => onUpdatePdfDesign({ includeOutOfStock: e.target.checked })}
              />
              <span>Incluir agotados (Stock 0)</span>
            </label>
          </div>
        </div>

        {/* Toggles directos: Marca, SKU, Descripción (+ Variantes en PDF) */}
        <div className="py-3 grid grid-cols-2 gap-x-4 gap-y-2">
          <label className="flex items-center justify-between py-1 cursor-pointer">
            <span className="font-medium text-slate-700">Marca</span>
            <input
              type="checkbox"
              checked={cfg.showBrandBadge}
              onChange={(e) => onUpdatePdfDesign({ showBrandBadge: e.target.checked })}
            />
          </label>
          <label className="flex items-center justify-between py-1 cursor-pointer">
            <span className="font-medium text-slate-700">Código SKU</span>
            <input
              type="checkbox"
              checked={cfg.showSku}
              onChange={(e) => onUpdatePdfDesign({ showSku: e.target.checked })}
            />
          </label>
          <label className="flex items-center justify-between py-1 cursor-pointer">
            <span className="font-medium text-slate-700">Descripción</span>
            <input
              type="checkbox"
              checked={cfg.showDescription}
              onChange={(e) => onUpdatePdfDesign({ showDescription: e.target.checked })}
            />
          </label>
          {mode === 'pdf' && (
            <label className="flex items-center justify-between py-1 cursor-pointer">
              <span className="font-medium text-slate-700">Variantes / Colores</span>
              <input
                type="checkbox"
                checked={cfg.showVariantsList}
                onChange={(e) => onUpdatePdfDesign({ showVariantsList: e.target.checked })}
              />
            </label>
          )}
        </div>

        {/* Especificaciones */}
        <div className="py-3 space-y-2.5">
          <label className="flex items-center justify-between cursor-pointer">
            <span className="font-semibold text-slate-900">Especificaciones técnicas</span>
            <input
              type="checkbox"
              checked={cfg.showSpecs}
              onChange={(e) => onUpdatePdfDesign({ showSpecs: e.target.checked })}
              className="w-4 h-4 rounded"
            />
          </label>
          {cfg.showSpecs && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500">Máx:</span>
                <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-200/70 rounded-lg">
                  {([2, 3, 4, 5] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => onUpdatePdfDesign({ specsMaxCount: n })}
                      className={`w-6 h-6 rounded-md text-[11px] font-semibold transition-all ${
                        cfg.specsMaxCount === n
                          ? 'bg-white text-[#0752CE] shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-200/70 rounded-lg">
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
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                      cfg.specsStyle === sp.id
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {sp.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Botón interactivo (solo en PDF) */}
        {mode === 'pdf' && (
          <div className="py-3 space-y-2.5">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="font-semibold text-slate-900">Botón de acción en ficha</span>
              <input
                type="checkbox"
                checked={cfg.showCardActionButton}
                onChange={(e) => onUpdatePdfDesign({ showCardActionButton: e.target.checked })}
              />
            </label>
            {cfg.showCardActionButton && (
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/60">
                <input
                  type="text"
                  value={cfg.cardActionText}
                  onChange={(e) => onUpdatePdfDesign({ cardActionText: e.target.value })}
                  placeholder="Texto del botón"
                  className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-semibold text-slate-800 focus:outline-none focus:border-[#0752CE]"
                />
                <select
                  value={cfg.cardActionTarget}
                  onChange={(e) =>
                    onUpdatePdfDesign({
                      cardActionTarget: e.target.value as 'store' | 'whatsapp',
                    })
                  }
                  className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-medium text-slate-700 focus:outline-none focus:border-[#0752CE]"
                >
                  <option value="store">Abrir tecruta.com</option>
                  <option value="whatsapp">Abrir WhatsApp</option>
                </select>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
