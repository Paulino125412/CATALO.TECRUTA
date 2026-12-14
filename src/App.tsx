import React, { useState, useEffect, useCallback, useRef } from 'react';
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
} from 'lucide-react';
import {
  type Catalog,
  type Card,
  type Product,
  type PdfDesignSettings,
  type SalesNoteProfile,
  defaults,
  sanitizeGroups,
} from './lib/catalog';
import { downloadCatalog, downloadProductImagePng } from './lib/pdf';
import { CatalogSection } from './components/CatalogSection';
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
  const serverVersionRef = useRef<{ revision: number; fetchedAt: string }>({
    revision: 0,
    fetchedAt: '',
  });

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
            'Catálogo actualizado automáticamente desde el servidor compartido (sin gastar consulta API).',
            'success'
          );
        }
      } catch {
        // Fallback already loaded from localStorage / seed
      }
    },
    [showToast]
  );

  // Load authoritative shared snapshot from Express server on mount and keep in sync across computers
  useEffect(() => {
    pullSharedCatalogFromServer(false);

    const checkServerVersion = async () => {
      try {
        const r = await fetch('/api/catalog/version', { cache: 'no-store' });
        if (!r.ok) return;
        const v = (await r.json()) as {
          revision: number;
          fetchedAt: string;
          productCount: number;
        };
        if (
          (serverVersionRef.current.revision > 0 &&
            v.revision > serverVersionRef.current.revision) ||
          (serverVersionRef.current.fetchedAt &&
            v.fetchedAt !== serverVersionRef.current.fetchedAt)
        ) {
          await pullSharedCatalogFromServer(true);
        }
      } catch {
        // ignore network hiccups
      }
    };

    const interval = setInterval(checkServerVersion, 12000);
    const onFocus = () => {
      checkServerVersion();
    };
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [pullSharedCatalogFromServer]);

  // Persist updates to both localStorage and Express backend (sending only partial payload so settings edits never overwrite another computer's synced products)
  const persistCatalogUpdate = useCallback(
    async (partial: Partial<Catalog>, toastMessage?: string) => {
      setData((prev) => {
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
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        fetch('/api/catalog', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(partial),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((savedServer: Catalog | null) => {
            if (savedServer && typeof savedServer.revision === 'number') {
              serverVersionRef.current = {
                revision: savedServer.revision,
                fetchedAt: savedServer.fetchedAt,
              };
            }
          })
          .catch(() => {});
        return next;
      });
      if (toastMessage) {
        showToast(toastMessage, 'success');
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
            'API sincronizada y guardada en el servidor. Cualquier otra computadora verá este catálogo actualizado sin volver a consultar la API.',
            'success'
          );
        }
      }
    } catch (e) {
      showToast((e as Error).message || 'Error al sincronizar con la API.', 'error');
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

  function handleUpdatePdfDesign(partial: Partial<PdfDesignSettings>) {
    persistCatalogUpdate({
      settings: {
        ...data.settings,
        pdfDesign: {
          ...data.settings.pdfDesign,
          ...partial,
        },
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

  function handleUpdateWhatsapps(whatsapps: string[]) {
    persistCatalogUpdate(
      {
        settings: {
          ...data.settings,
          whatsapps,
        },
      },
      'Números de WhatsApp actualizados.'
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* 3-Zone Top Bar Contract */}
      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-6 px-4 sm:px-6 py-3.5">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setWorkspace('pdf');
            }}
            className="text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Tec<span className="text-[#0752CE]">Ruta</span>
          </a>

          {/* Zone 2: 4 concise single-line navigation links */}
          <nav
            aria-label="Navegación principal del panel único de catálogo PDF"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => setWorkspace('pdf')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                workspace === 'pdf'
                  ? 'border-[#0752CE] text-[#0752CE] font-bold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Estudio PDF / PNG
            </button>
            <button
              type="button"
              onClick={() => setWorkspace('catalog')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                workspace === 'catalog'
                  ? 'border-[#0752CE] text-[#0752CE] font-bold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Catálogo Web
            </button>
            <button
              type="button"
              onClick={() => setWorkspace('sales_note')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                workspace === 'sales_note'
                  ? 'border-[#0752CE] text-[#0752CE] font-bold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              Nota de Venta
            </button>
          </nav>

          {/* Zone 3: Single Global Data Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <span
              title={`Catálogo compartido en servidor (${data.products.length} productos). Última sincronización: ${new Date(
                data.fetchedAt
              ).toLocaleString('es-PE', {
                dateStyle: 'short',
                timeStyle: 'short',
                hour12: false,
                timeZone: 'America/Lima',
              })}.`}
              className="hidden lg:inline-block text-[11px] font-mono tabular-nums font-semibold text-slate-500 whitespace-nowrap"
            >
              {data.products.length} productos
            </span>
            <button
              type="button"
              onClick={() => setModalProduct(null)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-2 text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 text-[#0752CE]" />
              <span className="sm:hidden">Nuevo</span>
              <span className="hidden sm:inline">Nuevo Producto</span>
            </button>
            <button
              type="button"
              onClick={handleManualSync}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-2 text-xs font-bold text-white bg-[#0752CE] hover:bg-[#063E9B] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`}
              />
              <span>{syncing ? 'Sincronizando…' : 'Sincronizar'}</span>
              {!syncing && <span className="hidden sm:inline">API</span>}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Workspace Switcher */}
      <div className="no-print md:hidden bg-white border-b border-slate-200 px-3 py-2">
        <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-lg">
          {[
            { id: 'pdf', label: 'PDF / PNG', icon: FileText },
            { id: 'catalog', label: 'Catálogo', icon: Package },
            { id: 'sales_note', label: 'Nota Venta', icon: ReceiptText },
          ].map((item) => {
            const Icon = item.icon;
            const active = workspace === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setWorkspace(item.id as WorkspaceMode)}
                className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#0752CE] shadow-2xs'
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
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7">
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
            onUpdateWhatsapps={handleUpdateWhatsapps}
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

      {/* Clean Footer (No duplicate action buttons) */}
      <footer className="no-print bg-slate-900 text-slate-300 border-t border-slate-800 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            <span className="text-base font-extrabold text-white">
              Tec<span className="text-[#FFD02C]">Ruta</span>
            </span>
            <span>·</span>
            <span>Catálogo Unificado y Generador PDF / PNG</span>
          </div>
          <a
            href="https://www.tecruta.com"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[#FFD02C] font-semibold hover:underline"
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

      {/* Toast Notification */}
      {(toast || downloading) && (
        <div
          role="status"
          className="no-print fixed bottom-5 right-5 z-50 max-w-md bg-slate-900 text-white border border-slate-700 rounded-xl px-4 py-3.5 shadow-xl flex items-start gap-3 text-xs"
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
