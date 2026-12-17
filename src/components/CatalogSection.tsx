import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  Search,
  Edit3,
  ExternalLink,
  X,
  Package,
  Clock,
  ChevronDown,
} from 'lucide-react';
import {
  type Catalog,
  type Product,
  classify,
  computeCatalogMetrics,
  displayBrand,
  imageSource,
  money,
  norm,
  productUrl,
  sections,
} from '../lib/catalog';

type Props = {
  data: Catalog;
  onEditProduct: (p: Product) => void;
};

type StockFilter = 'all' | 'in_stock' | 'low_stock' | 'out_of_stock' | 'custom';
type SortMode = 'stock_asc' | 'stock_desc' | 'price_asc' | 'price_desc' | 'name_asc' | 'sku_asc';

const PAGE_SIZE = 50;

function InventoryThumb({
  src,
  alt,
  sizeClass = 'w-11 h-11',
}: {
  src?: string;
  alt: string;
  sizeClass?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div
        className={`${sizeClass} rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0`}
      >
        <Package className="w-4 h-4 text-slate-400" />
      </div>
    );
  }
  return (
    <div
      className={`${sizeClass} rounded-lg bg-white border border-slate-200 p-1 flex items-center justify-center shrink-0 overflow-hidden`}
    >
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-full h-full object-contain"
      />
    </div>
  );
}

export function CatalogSection({ data, onEditProduct }: Props) {
  const [query, setQuery] = useState('');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [brandFilter, setBrandFilter] = useState('all');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [sortMode, setSortMode] = useState<SortMode>('name_asc');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const cur = data.settings.pdfDesign?.currencySymbol || 'S/';
  const hiddenSet = useMemo(() => new Set(data.settings.hiddenIds || []), [data.settings.hiddenIds]);
  const sectionMap = useMemo(() => new Map(sections.map(([id, title]) => [id, title])), []);

  const metrics = useMemo(
    () => computeCatalogMetrics(data.products, data.settings),
    [data.products, data.settings]
  );

  const lowStockCount = useMemo(
    () => data.products.filter((p) => (Number(p.stock) || 0) > 0 && (Number(p.stock) || 0) <= 3).length,
    [data.products]
  );

  const customCount = useMemo(
    () => data.products.filter((p) => p.isManual || p.isModified).length,
    [data.products]
  );

  const availableBrands = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of data.products) {
      const b = displayBrand(p);
      counts.set(b, (counts.get(b) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))
      .map(([brand, count]) => ({ brand, count }));
  }, [data.products]);

  const availableSections = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of data.products) {
      const sec = classify(p);
      counts.set(sec, (counts.get(sec) || 0) + 1);
    }
    return sections
      .map(([id, title]) => ({ id, title, count: counts.get(id) || 0 }))
      .filter((item) => item.count > 0);
  }, [data.products]);

  // Reset pagination when filters change
  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [query, stockFilter, brandFilter, sectionFilter, sortMode]);

  // Shortcut "/" focuses inventory search
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const inField =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (!inField && e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const filteredProducts = useMemo(() => {
    const q = norm(query.trim());
    const matched = data.products.filter((p) => {
      const stock = Number(p.stock) || 0;
      const price = Number(p.price) || 0;
      if (stockFilter === 'in_stock' && (stock <= 0 || price <= 0 || hiddenSet.has(p.id))) {
        return false;
      }
      if (stockFilter === 'low_stock' && (stock <= 0 || stock > 3)) return false;
      if (stockFilter === 'out_of_stock' && stock > 0) return false;
      if (stockFilter === 'custom' && !p.isManual && !p.isModified) return false;

      if (brandFilter !== 'all' && displayBrand(p) !== brandFilter) return false;
      if (sectionFilter !== 'all' && classify(p) !== sectionFilter) return false;

      if (q) {
        const hay = norm(
          `${p.sku} ${p.name} ${displayBrand(p)} ${p.category || ''} ${
            sectionMap.get(classify(p)) || ''
          }`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...matched];
    sorted.sort((a, b) => {
      const stockA = Number(a.stock) || 0;
      const stockB = Number(b.stock) || 0;
      const priceA = Number(a.price) || 0;
      const priceB = Number(b.price) || 0;
      switch (sortMode) {
        case 'stock_asc':
          return stockA - stockB || a.name.localeCompare(b.name, 'es');
        case 'stock_desc':
          return stockB - stockA || a.name.localeCompare(b.name, 'es');
        case 'price_asc':
          return priceA - priceB || a.name.localeCompare(b.name, 'es');
        case 'price_desc':
          return priceB - priceA || a.name.localeCompare(b.name, 'es');
        case 'sku_asc':
          return (a.sku || '').localeCompare(b.sku || '', 'es');
        case 'name_asc':
        default:
          return a.name.localeCompare(b.name, 'es');
      }
    });
    return sorted;
  }, [data.products, query, stockFilter, brandFilter, sectionFilter, sortMode, sectionMap]);

  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, visibleLimit),
    [filteredProducts, visibleLimit]
  );

  const hasActiveFilters =
    query.trim() !== '' ||
    stockFilter !== 'all' ||
    brandFilter !== 'all' ||
    sectionFilter !== 'all';

  const formattedSyncDate = useMemo(() => {
    try {
      return new Date(data.fetchedAt).toLocaleString('es-PE', {
        dateStyle: 'medium',
        timeStyle: 'short',
        hour12: false,
        timeZone: 'America/Lima',
      });
    } catch {
      return data.fetchedAt || 'Sin fecha';
    }
  }, [data.fetchedAt]);

  function clearFilters() {
    setQuery('');
    setStockFilter('all');
    setBrandFilter('all');
    setSectionFilter('all');
  }

  return (
    <div className="space-y-5">
      {/* Header + Sync Status */}
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-slate-200/80">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight text-slate-950">
            Inventario
          </h1>
          <p className="text-[13px] text-slate-500 mt-1">
            Revisa stock real, busca por SKU o nombre y edita productos puntuales antes de generar PDF o Nota de Venta.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs text-slate-500 self-start sm:self-auto">
          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>Última sincronización</span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <strong className="font-mono tabular-nums font-semibold text-slate-800">{formattedSyncDate}</strong>
        </div>
      </section>

      {/* Coherent Inventory KPI Strip (Acts as quick filter) */}
      <section
        aria-label="Resumen de inventario"
        className="grid grid-cols-2 lg:grid-cols-5 gap-3"
      >
        <button
          type="button"
          onClick={() => setStockFilter('all')}
          className={`text-left p-4 rounded-2xl border shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all ${
            stockFilter === 'all'
              ? 'bg-blue-50/70 border-[#0752CE]/50 ring-1 ring-[#0752CE]/15'
              : 'bg-white border-slate-200/85 hover:border-slate-300'
          }`}
        >
          <div
            className={`text-xs font-medium ${
              stockFilter === 'all' ? 'text-[#0752CE]' : 'text-slate-500'
            }`}
          >
            Total de productos
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-950 mt-1">
            {metrics.totalSkus}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            SKUs registrados
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStockFilter('in_stock')}
          className={`text-left p-4 rounded-2xl border shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all ${
            stockFilter === 'in_stock'
              ? 'bg-blue-50/80 border-[#0752CE]/50 ring-1 ring-[#0752CE]/15'
              : 'bg-white border-slate-200/85 hover:border-[#0752CE]/40'
          }`}
        >
          <div
            className={`text-xs font-medium ${
              stockFilter === 'in_stock' ? 'text-[#0752CE]' : 'text-slate-500'
            }`}
          >
            En stock
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#0752CE] mt-1">
            {metrics.inStockSkus}
          </div>
          <div className="text-[11px] text-emerald-700 font-medium mt-0.5">
            {metrics.inStockCards} fichas en PDF
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStockFilter('low_stock')}
          className={`text-left p-4 rounded-2xl border shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all ${
            stockFilter === 'low_stock'
              ? 'bg-amber-50/85 border-amber-400/70 ring-1 ring-amber-400/20'
              : 'bg-white border-slate-200/85 hover:border-amber-300'
          }`}
        >
          <div
            className={`text-xs font-medium ${
              stockFilter === 'low_stock' ? 'text-amber-800' : 'text-slate-500'
            }`}
          >
            Stock bajo (≤3)
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
            {lowStockCount}
          </div>
          <div className="text-[11px] text-amber-700/85 mt-0.5">
            Por reponer
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStockFilter('out_of_stock')}
          className={`text-left p-4 rounded-2xl border shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all ${
            stockFilter === 'out_of_stock'
              ? 'bg-rose-50/85 border-rose-400/70 ring-1 ring-rose-400/20'
              : 'bg-white border-slate-200/85 hover:border-rose-300'
          }`}
        >
          <div
            className={`text-xs font-medium ${
              stockFilter === 'out_of_stock' ? 'text-rose-800' : 'text-slate-500'
            }`}
          >
            Agotados
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-rose-700 mt-1">
            {metrics.outOfStockSkus}
          </div>
          <div className="text-[11px] text-rose-700/80 mt-0.5">
            Excluidos del PDF
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStockFilter('custom')}
          className={`col-span-2 lg:col-span-1 text-left p-4 rounded-2xl border shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all ${
            stockFilter === 'custom'
              ? 'bg-slate-100/90 border-slate-400/70 ring-1 ring-slate-400/15'
              : 'bg-white border-slate-200/85 hover:border-slate-300'
          }`}
        >
          <div
            className={`text-xs font-medium ${
              stockFilter === 'custom' ? 'text-slate-900' : 'text-slate-500'
            }`}
          >
            Editados / Manuales
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {customCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Protegidos al sincronizar
          </div>
        </button>
      </section>

      {/* Clean Search & Filter Bar */}
      <section className="bg-white border border-slate-200/85 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por SKU, nombre o marca… (tecla /)"
              aria-label="Buscar producto en inventario"
              className="w-full h-9 pl-9 pr-8 text-xs bg-slate-50/70 border border-slate-200/90 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0752CE]/20 focus:border-[#0752CE]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="md:col-span-2">
            <select
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              aria-label="Filtrar por marca"
              className="w-full h-9 px-2.5 text-xs bg-slate-50/70 border border-slate-200/90 rounded-xl focus:bg-white focus:outline-none focus:border-[#0752CE]"
            >
              <option value="all">Todas las marcas ({availableBrands.length})</option>
              {availableBrands.map(({ brand, count }) => (
                <option key={brand} value={brand}>
                  {brand} ({count})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              aria-label="Filtrar por categoría"
              className="w-full h-9 px-2.5 text-xs bg-slate-50/70 border border-slate-200/90 rounded-xl focus:bg-white focus:outline-none focus:border-[#0752CE]"
            >
              <option value="all">Todas las categorías</option>
              {availableSections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.title} ({sec.count})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="Ordenar productos"
              className="w-full h-9 px-2.5 text-xs bg-slate-50/70 border border-slate-200/90 rounded-xl focus:bg-white focus:outline-none focus:border-[#0752CE]"
            >
              <option value="name_asc">Nombre (A–Z)</option>
              <option value="stock_asc">Stock (menor a mayor)</option>
              <option value="stock_desc">Stock (mayor a menor)</option>
              <option value="price_asc">Precio (menor a mayor)</option>
              <option value="price_desc">Precio (mayor a menor)</option>
              <option value="sku_asc">SKU (A–Z)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div className="font-mono tabular-nums">
            Mostrando <strong className="text-slate-900">{visibleProducts.length}</strong> de{' '}
            <strong className="text-slate-900">{filteredProducts.length}</strong>{' '}
            {filteredProducts.length === 1 ? 'SKU' : 'SKUs'}
            {filteredProducts.length !== data.products.length && (
              <span> (total de productos: {data.products.length})</span>
            )}
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-semibold text-[#0752CE] hover:underline"
            >
              Limpiar filtros
            </button>
          )}
        </div>
      </section>

      {/* Inventory List / Table */}
      {filteredProducts.length === 0 ? (
        <section className="bg-white border border-slate-200/85 rounded-2xl p-10 shadow-[0_1px_2px_rgba(15,23,42,0.04)] text-center space-y-2">
          <Package className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-800">
            No se encontraron productos con estos filtros
          </p>
          <p className="text-xs text-slate-500">
            Prueba cambiando el término de búsqueda o el filtro de stock.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0752CE] hover:bg-[#0645B0] rounded-lg"
            >
              Restablecer filtros
            </button>
          )}
        </section>
      ) : (
        <section className="bg-white border border-slate-200/85 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
          {/* Mobile Product Cards (< 768px) */}
          <div
            data-testid="inventory-mobile-cards"
            className="md:hidden divide-y divide-slate-100"
          >
            {visibleProducts.map((p) => {
              const stock = Number(p.stock) || 0;
              const brand = displayBrand(p);
              const isHidden = hiddenSet.has(p.id);
              const hasDiscount = Boolean(p.compareAtPrice && p.compareAtPrice > p.price);
              const storeLink = p.slug ? productUrl(p) : '';

              return (
                <article key={p.id} className="p-3.5 space-y-2.5">
                  <div className="flex items-start gap-3 min-w-0">
                    <InventoryThumb
                      src={imageSource(p)}
                      alt={p.name}
                      sizeClass="w-14 h-14"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="text-[13px] font-semibold text-slate-900 line-clamp-2 leading-snug break-words">
                        {p.name}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px]">
                        <span className="font-bold text-[#0752CE]">{brand}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="font-mono tabular-nums text-slate-600 break-all">
                          SKU: {p.sku || '—'}
                        </span>
                      </div>
                      {(p.isManual || p.isModified || isHidden) && (
                        <div className="flex flex-wrap items-center gap-1 text-[10px]">
                          {p.isManual && (
                            <span className="px-1.5 py-0.5 rounded bg-blue-50 text-[#0752CE] font-bold">
                              Manual
                            </span>
                          )}
                          {!p.isManual && p.isModified && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 font-bold">
                              Editado
                            </span>
                          )}
                          {isHidden && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-bold">
                              Oculto en PDF
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
                        <span className="text-sm font-bold text-slate-950">
                          {money(p.price, cur)}
                        </span>
                        {hasDiscount && p.compareAtPrice && (
                          <span className="text-[11px] text-slate-400 line-through">
                            {money(p.compareAtPrice, cur)}
                          </span>
                        )}
                      </div>
                      <span
                        className={`inline-flex items-center justify-center px-2 py-0.5 rounded-md font-mono tabular-nums text-[11px] font-bold whitespace-nowrap ${
                          stock <= 0
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : stock <= 3
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        {stock <= 0 ? 'Agotado (0)' : `${stock} unid.`}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {storeLink && (
                        <a
                          href={storeLink}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Ver ${p.name} en tecruta.com`}
                          title="Ver en tecruta.com"
                          className="p-2 text-slate-400 hover:text-[#0752CE] hover:bg-slate-100 rounded-lg transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => onEditProduct(p)}
                        aria-label={`Editar ${p.name}`}
                        className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:border-[#0752CE] hover:text-[#0752CE] rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Editar</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop Table (>= 768px) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Producto</th>
                  <th className="py-3 px-3">SKU</th>
                  <th className="py-3 px-3 hidden lg:table-cell">Marca / Categoría</th>
                  <th className="py-3 px-3 text-right">Precio</th>
                  <th className="py-3 px-3 text-center">Stock</th>
                  <th className="py-3 px-4 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {visibleProducts.map((p) => {
                  const stock = Number(p.stock) || 0;
                  const brand = displayBrand(p);
                  const secTitle = sectionMap.get(classify(p)) || p.category || 'Sin categoría';
                  const isHidden = hiddenSet.has(p.id);
                  const hasDiscount = Boolean(p.compareAtPrice && p.compareAtPrice > p.price);
                  const storeLink = p.slug ? productUrl(p) : '';

                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-2.5 px-4 max-w-md">
                        <div className="flex items-center gap-3 min-w-0">
                          <InventoryThumb src={imageSource(p)} alt={p.name} />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 line-clamp-2 leading-snug">
                              {p.name}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10px]">
                              <span className="lg:hidden font-bold text-[#0752CE]">{brand}</span>
                              {p.isManual && (
                                <span className="px-1.5 py-0.5 rounded bg-blue-50 text-[#0752CE] font-bold">
                                  Manual
                                </span>
                              )}
                              {!p.isManual && p.isModified && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 font-bold">
                                  Editado
                                </span>
                              )}
                              {isHidden && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-bold">
                                  Oculto en PDF
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-2.5 px-3 font-mono tabular-nums text-[11px] font-semibold text-slate-700 whitespace-nowrap">
                        {p.sku || '—'}
                      </td>

                      <td className="py-2.5 px-3 hidden lg:table-cell whitespace-nowrap">
                        <div className="font-bold text-slate-800">{brand}</div>
                        <div className="text-[11px] text-slate-500">{secTitle}</div>
                      </td>

                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-bold text-slate-900">
                          {money(p.price, cur)}
                        </div>
                        {hasDiscount && p.compareAtPrice && (
                          <div className="text-[10px] text-slate-400 line-through">
                            {money(p.compareAtPrice, cur)}
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center justify-center px-2 py-0.5 rounded-md font-mono tabular-nums text-[11px] font-bold ${
                            stock <= 0
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : stock <= 3
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {stock <= 0 ? 'Agotado (0)' : `${stock} unid.`}
                        </span>
                      </td>

                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onEditProduct(p)}
                            aria-label={`Editar ${p.name}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 bg-white border border-slate-200 hover:border-[#0752CE] hover:text-[#0752CE] rounded-lg transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Editar</span>
                          </button>
                          {storeLink && (
                            <a
                              href={storeLink}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={`Ver ${p.name} en tecruta.com`}
                              title="Ver en tecruta.com"
                              className="p-1.5 text-slate-400 hover:text-[#0752CE] hover:bg-slate-100 rounded-lg transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {filteredProducts.length > visibleProducts.length && (
            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
              <span className="text-slate-500 font-mono tabular-nums">
                Restan {filteredProducts.length - visibleProducts.length} SKUs por mostrar
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 font-bold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Mostrar {PAGE_SIZE} más</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleLimit(filteredProducts.length)}
                  className="px-3 py-1.5 font-bold text-[#0752CE] hover:underline"
                >
                  Ver todos ({filteredProducts.length})
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
