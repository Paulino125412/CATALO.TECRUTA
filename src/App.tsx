import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Plus,
  RefreshCw,
  Package,
  FileText,
  ReceiptText,
  CheckCircle2,
  AlertCircle,
  X,
  ArrowUpRight,
  Building2,
} from 'lucide-react';
import {
  type Catalog,
  type Card,
  type Product,
  type PdfDesignSettings,
  type SalesNoteProfile,
  type SharedCompanyConfig,
  applySharedCompanySettings,
  computeCatalogMetrics,
  defaults,
  formatSyncSummaryToast,
  sanitizeGroups,
} from './lib/catalog';
import { downloadCatalog, downloadProductImagePng } from './lib/pdf';
import { CatalogSection } from './components/CatalogSection';
import { CompanySettingsModal } from './components/CompanySettingsModal';
import { PdfStudio } from './components/PdfStudio';
import { ProductModal } from './components/ProductModal';
import { SalesNoteWorkspace } from './components/SalesNoteWorkspace';
import initialProductsJson from './data/initial-products.json';

type WorkspaceMode = 'pdf' | 'catalog' | 'sales_note';

const LOCAL_STORAGE_KEY = 'tecruta_unified_catalog_v3';

const INITIAL_FALLBACK_PRODUCTS: Product[] = initialProductsJson as Product[];

function normalizeCatalogPayload(raw: Catalog): Catalog {
  const products = Array.isArray(raw.products) ? raw.products : INITIAL_FALLBACK_PRODUCTS;
  const rawGroups = Array.isArray(raw.settings?.groups) ? raw.settings.groups : defaults.groups;
  return {
    ...raw,
    products,
    settings: {
      ...defaults,
      ...raw.settings,
      groups: sanitizeGroups(rawGroups, products),
      pdfDesign: {
        ...defaults.pdfDesign,
        ...(raw.settings?.pdfDesign || {}),
      },
    },
  };
}

function getFallbackCatalog(): Catalog {
  try {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Catalog;
      if (Array.isArray(parsed.products) && parsed.products.length > 0) {
        return normalizeCatalogPayload(parsed);
      }
    }
  } catch {
    // ignore storage errors
  }

  return normalizeCatalogPayload({
    settings: structuredClone(defaults),
    revision: 1,
    products: INITIAL_FALLBACK_PRODUCTS,
    fetchedAt: '2026-10-31T18:30:00.000Z',
    stale: false,
  });
}

export default function App() {
  const [data, setData] = useState<Catalog>(() => getFallbackCatalog());
  const [workspace, setWorkspace] = useState<WorkspaceMode>('pdf');
  const [syncing, setSyncing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadingImage, setDownloadingImage] = useState(false);
  const [pdfProgress, setPdfProgress] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [modalProduct, setModalProduct] = useState<Product | null | undefined>(undefined);
  const [showCompanyModal, setShowCompanyModal] = useState(false);
  const dataRef = useRef<Catalog>(data);
  const serverVersionRef = useRef<{ revision: number; fetchedAt: string }>({
    revision: 0,
    fetchedAt: '',
  });

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const showToast = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    setToast({ text, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const pullSharedCatalogFromServer = useCallback(
    async (notifyIfUpdatedByPeer = false) => {
      try {
        const r = await fetch('/api/catalog', { cache: 'no-store' });
        if (!r.ok) return;
        const serverData = (await r.json()) as Catalog | null;
        if (!serverData || !Array.isArray(serverData.products)) return;
        const prevFetchedAt = serverVersionRef.current.fetchedAt;
        const merged = normalizeCatalogPayload(serverData);
        serverVersionRef.current = {
          revision: merged.revision,
          fetchedAt: merged.fetchedAt,
        };
        dataRef.current = merged;
        setData(merged);
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(merged));
        } catch {
          // ignore
        }
        if (
          notifyIfUpdatedByPeer &&
          prevFetchedAt &&
          merged.fetchedAt &&
          prevFetchedAt !== merged.fetchedAt
        ) {
          showToast(
            'Catálogo actualizado automáticamente desde el servidor compartido.',
            'success'
          );
        }
      } catch {
        // Fallback already loaded from localStorage / seed
      }
    },
    [showToast]
  );

  // Load authoritative local snapshot from Express server once on mount (no automatic background polling or external API calls)
  useEffect(() => {
    void pullSharedCatalogFromServer(false);
  }, [pullSharedCatalogFromServer]);

  // Persist updates to both localStorage and Express backend outside setData updater to avoid duplicate PUT requests
  const persistCatalogUpdate = useCallback(
    async (partial: Partial<Catalog>, toastMessage?: string) => {
      const prev = dataRef.current;
      const nextProducts = Array.isArray(partial.products) ? partial.products : prev.products;
      const nextSettings = partial.settings
        ? {
            ...prev.settings,
            ...partial.settings,
            groups: sanitizeGroups(
              partial.settings.groups || prev.settings.groups,
              nextProducts
            ),
            pdfDesign: {
              ...prev.settings.pdfDesign,
              ...(partial.settings.pdfDesign || {}),
            },
          }
        : prev.settings;

      const next: Catalog = {
        ...prev,
        ...partial,
        products: nextProducts,
        settings: nextSettings,
        revision: prev.revision + 1,
      };

      dataRef.current = next;
      setData(next);

      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }

      if (toastMessage) {
        showToast(toastMessage, 'success');
      }

      try {
        const res = await fetch('/api/catalog', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(partial),
        });
        if (res.ok) {
          const savedServer = (await res.json()) as Catalog | null;
          if (savedServer && typeof savedServer.revision === 'number') {
            serverVersionRef.current = {
              revision: savedServer.revision,
              fetchedAt: savedServer.fetchedAt,
            };
          }
        }
      } catch {
        // local state & localStorage already updated
      }
    },
    [showToast]
  );

  // Manual API Sync (Explicit user action only — updates server for all computers)
  async function handleManualSync() {
    if (syncing) return;
    setSyncing(true);
    try {
      const r = await fetch('/api/catalog/sync', { method: 'POST' });
      const updated = (await r.json()) as Catalog & { error?: string };
      if (updated && Array.isArray(updated.products)) {
        const merged = normalizeCatalogPayload(updated);
        serverVersionRef.current = {
          revision: merged.revision,
          fetchedAt: merged.fetchedAt,
        };
        dataRef.current = merged;
        setData(merged);
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(merged));
        } catch {
          // ignore
        }
        if (updated.error) {
          showToast(updated.error, 'error');
        } else {
          showToast(
            formatSyncSummaryToast(merged.lastSyncSummary, merged.products.length),
            'success'
          );
        }
      }
    } catch (e) {
      showToast((e as Error).message || 'Error al actualizar el catálogo.', 'error');
    } finally {
      setSyncing(false);
    }
  }

  // Generate & Download High-Legibility PDF
  async function handleDownloadPdf() {
    if (downloading) return;
    setDownloading(true);
    setPdfProgress('Preparando diseño de alta legibilidad…');
    try {
      await downloadCatalog(data, setPdfProgress);
      showToast('Catálogo PDF generado con éxito y descargado en tu equipo.', 'success');
    } catch (e) {
      showToast((e as Error).message || 'No se pudo generar el PDF.', 'error');
    } finally {
      setDownloading(false);
      setPdfProgress('');
    }
  }

  // Generate & Download High-Resolution Product Card PNG Image (1 to 4 products)
  async function handleDownloadImage(cardsOverride?: Card | Card[]) {
    if (downloadingImage) return;
    setDownloadingImage(true);
    setPdfProgress('Renderizando imagen PNG de alta resolución…');
    try {
      const fileName = await downloadProductImagePng(data, cardsOverride, setPdfProgress);
      showToast(`Imagen PNG "${fileName}" descargada con éxito.`, 'success');
    } catch (e) {
      showToast((e as Error).message || 'No se pudo generar la imagen PNG.', 'error');
    } finally {
      setDownloadingImage(false);
      setPdfProgress('');
    }
  }

  function handleSaveProduct(saved: Product, isNew: boolean) {
    const nextProducts = isNew
      ? [saved, ...data.products]
      : data.products.map((p) => (p.id === saved.id ? saved : p));
    persistCatalogUpdate(
      { products: nextProducts },
      isNew
        ? `Producto "${saved.name}" agregado manualmente al catálogo.`
        : `Cambios guardados en "${saved.name}".`
    );
    setModalProduct(undefined);
  }

  function handleDeleteProduct(id: string) {
    const target = data.products.find((p) => p.id === id);
    const nextProducts = data.products.filter((p) => p.id !== id);
    persistCatalogUpdate(
      { products: nextProducts },
      target ? `Producto "${target.name}" eliminado.` : 'Producto eliminado.'
    );
  }

  const catalogMetrics = useMemo(
    () => computeCatalogMetrics(data.products, data.settings),
    [data.products, data.settings]
  );

  function handleUpdatePdfDesign(partial: Partial<PdfDesignSettings>) {
    const nextSalesNoteProfile =
      partial.coverWebsite !== undefined && data.settings.salesNoteProfile
        ? {
            ...data.settings.salesNoteProfile,
            addressLine2:
              partial.coverWebsite.trim().replace(/^https?:\/\//i, '').toUpperCase() ||
              'TECRUTA.COM',
          }
        : data.settings.salesNoteProfile;

    persistCatalogUpdate({
      settings: {
        ...data.settings,
        pdfDesign: {
          ...data.settings.pdfDesign,
          ...partial,
        },
        ...(nextSalesNoteProfile ? { salesNoteProfile: nextSalesNoteProfile } : {}),
      },
    });
  }

  function handleSaveSalesNoteProfile(profile: SalesNoteProfile, toastMessage?: string) {
    persistCatalogUpdate(
      {
        settings: {
          ...data.settings,
          salesNoteProfile: profile,
        },
      },
      toastMessage
    );
  }

  function handleSaveSharedCompany(config: SharedCompanyConfig) {
    const nextSettings = applySharedCompanySettings(data.settings, config);
    persistCatalogUpdate(
      {
        settings: nextSettings,
      },
      'Datos de Empresa y WhatsApp actualizados para PDF / PNG y Nota de Venta.'
    );
    setShowCompanyModal(false);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-[#0F172A]">
      {/* Refined 3-Zone SaaS Top Bar */}
      <header className="no-print sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-6 px-4 sm:px-6 h-16">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setWorkspace('pdf');
            }}
            className="font-display text-xl font-extrabold tracking-tight text-slate-950 whitespace-nowrap shrink-0"
          >
            Tec<span className="text-[#0752CE]">Ruta</span>
          </a>

          {/* Zone 2: Clean single-line navigation links */}
          <nav
            aria-label="Navegación principal del panel único de catálogo PDF"
            className="hidden md:flex items-center gap-7 h-full text-sm"
          >
            <button
              type="button"
              onClick={() => setWorkspace('pdf')}
              className={`h-full inline-flex items-center transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                workspace === 'pdf'
                  ? 'border-[#0752CE] text-[#0752CE] font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-950 font-medium'
              }`}
            >
              Catálogo PDF / PNG
            </button>
            <button
              type="button"
              onClick={() => setWorkspace('catalog')}
              className={`h-full inline-flex items-center transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                workspace === 'catalog'
                  ? 'border-[#0752CE] text-[#0752CE] font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-950 font-medium'
              }`}
            >
              Inventario
            </button>
            <button
              type="button"
              onClick={() => setWorkspace('sales_note')}
              className={`h-full inline-flex items-center transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                workspace === 'sales_note'
                  ? 'border-[#0752CE] text-[#0752CE] font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-950 font-medium'
              }`}
            >
              Nota de Venta
            </button>
          </nav>

          {/* Zone 3: Quiet unboxed metrics + Consistent SaaS Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <span
              data-testid="header-catalog-metrics"
              title={`${catalogMetrics.inStockCards} fichas agrupadas (${catalogMetrics.inStockSkus} SKUs en stock de ${catalogMetrics.totalSkus} en total; ${catalogMetrics.outOfStockSkus} agotados). Última sincronización: ${new Date(
                data.fetchedAt
              ).toLocaleString('es-PE', {
                dateStyle: 'short',
                timeStyle: 'short',
                hour12: false,
                timeZone: 'America/Lima',
              })}.`}
              className="hidden xl:inline-block text-xs font-mono tabular-nums text-slate-500 pr-2 mr-1 border-r border-slate-200 whitespace-nowrap"
            >
              <strong className="font-semibold text-slate-800">{catalogMetrics.inStockCards}</strong> fichas ·{' '}
              <strong className="font-semibold text-slate-800">{catalogMetrics.inStockSkus}</strong> SKUs en stock
            </span>
            <button
              type="button"
              onClick={() => setShowCompanyModal(true)}
              aria-label="Configurar Empresa y WhatsApp"
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200/90 hover:bg-slate-50 hover:border-slate-300 rounded-lg transition-colors whitespace-nowrap"
            >
              <Building2 className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">Empresa</span>
            </button>
            <button
              type="button"
              onClick={() => setModalProduct(null)}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200/90 hover:bg-slate-50 hover:border-slate-300 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 text-[#0752CE]" />
              <span className="sm:hidden">Nuevo</span>
              <span className="hidden sm:inline">Nuevo Producto</span>
            </button>
            <button
              type="button"
              onClick={handleManualSync}
              disabled={syncing}
              aria-label="Actualizar catálogo"
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-white bg-[#0752CE] hover:bg-[#0645B0] disabled:opacity-60 rounded-lg shadow-xs transition-colors whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`}
              />
              <span className="sm:hidden">{syncing ? 'Actualizando…' : 'Actualizar'}</span>
              <span className="hidden sm:inline">
                {syncing ? 'Actualizando…' : 'Actualizar catálogo'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Workspace Switcher */}
      <div className="no-print md:hidden bg-white border-b border-slate-200/80 px-3 py-2">
        <div className="grid grid-cols-3 gap-1 bg-slate-100/90 p-1 rounded-xl">
          {[
            { id: 'pdf', label: 'PDF / PNG', icon: FileText },
            { id: 'catalog', label: 'Inventario', icon: Package },
            { id: 'sales_note', label: 'Nota Venta', icon: ReceiptText },
          ].map((item) => {
            const Icon = item.icon;
            const active = workspace === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setWorkspace(item.id as WorkspaceMode)}
                className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-lg text-[11px] font-semibold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#0752CE] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5 mb-0.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Single-Panel Content Viewport */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {workspace === 'pdf' && (
          <PdfStudio
            data={data}
            downloading={downloading}
            downloadingImage={downloadingImage}
            progress={pdfProgress}
            onDownloadPdf={handleDownloadPdf}
            onDownloadImage={handleDownloadImage}
            onUpdatePdfDesign={handleUpdatePdfDesign}
            onEditProduct={(p) => setModalProduct(p)}
            onOpenCompanySettings={() => setShowCompanyModal(true)}
            onOpenCatalog={() => setWorkspace('catalog')}
          />
        )}

        {workspace === 'catalog' && (
          <CatalogSection
            data={data}
            onEditProduct={(p) => setModalProduct(p)}
          />
        )}

        {workspace === 'sales_note' && (
          <SalesNoteWorkspace
            data={data}
            onNotify={showToast}
            onSaveProfile={handleSaveSalesNoteProfile}
          />
        )}
      </main>

      {/* Quiet SaaS Footer */}
      <footer className="no-print bg-white border-t border-slate-200/80 text-slate-500 mt-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="font-display text-sm font-extrabold text-slate-900">
              Tec<span className="text-[#0752CE]">Ruta</span>
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <span>Panel Interno · Catálogo PDF / PNG y Nota de Venta</span>
          </div>
          <a
            href="https://www.tecruta.com"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0752CE] font-medium transition-colors"
          >
            <span>tecruta.com</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </footer>

      {/* Product Add/Edit Modal */}
      {modalProduct !== undefined && (
        <ProductModal
          product={modalProduct}
          onClose={() => setModalProduct(undefined)}
          onSave={handleSaveProduct}
          onDelete={handleDeleteProduct}
        />
      )}

      {/* Unified Company & WhatsApp Settings Modal */}
      {showCompanyModal && (
        <CompanySettingsModal
          settings={data.settings}
          onClose={() => setShowCompanyModal(false)}
          onSave={handleSaveSharedCompany}
        />
      )}

      {/* Toast Notification */}
      {(toast || downloading) && (
        <div
          role="status"
          className={`no-print fixed ${
            workspace === 'sales_note'
              ? 'bottom-20 left-4 right-4 sm:left-auto sm:right-5'
              : 'bottom-5 right-5'
          } z-50 max-w-md bg-[#2B2B2B] text-white border border-[#404040] rounded-xl px-4 py-3 shadow-xl flex items-start gap-3 text-xs`}
        >
          {downloading ? (
            <div className="w-4 h-4 border-2 border-slate-500 border-t-[#FFD02C] rounded-full animate-spin shrink-0 mt-0.5" />
          ) : toast?.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          )}
          <div className="flex-1">
            <p className="font-semibold">
              {downloading ? 'Generando Catálogo PDF Nítido' : toast?.text}
            </p>
            {downloading && pdfProgress && (
              <p className="text-slate-300 mt-0.5">{pdfProgress}</p>
            )}
          </div>
          {!downloading && (
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Cerrar aviso"
              className="text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
