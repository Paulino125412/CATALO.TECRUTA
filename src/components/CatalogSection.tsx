import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Search,
  SlidersHorizontal,
  ArrowUpRight,
  Edit3,
  ShoppingBag,
  MessageCircle,
  Truck,
  MapPin,
  X,
  Check,
  Package,
  Copy,
  Eye,
} from 'lucide-react';
import {
  type Catalog,
  type Card,
  type Product,
  type Block,
  cardsFor,
  sections,
  samePrice,
  money,
  label,
  productUrl,
  whatsapp,
  facts,
  clean,
  norm,
  imageSource,
  validWhatsapps,
  formatPhoneDisplay,
} from '../lib/catalog';

type QuoteItem = {
  product: Product;
  variantLabel: string;
  qty: number;
};

type Props = {
  data: Catalog;
  onEditProduct: (p: Product) => void;
};

function ContentBlockView({ block }: { block: Block }) {
  return (
    <article
      className={`my-8 p-6 sm:p-8 bg-white border border-slate-200 rounded-xl ${
        block.image ? 'grid grid-cols-1 lg:grid-cols-2 gap-8 items-center' : ''
      }`}
    >
      <div>
        <p className="text-xs font-semibold tracking-wider text-[#0752CE] uppercase mb-2">
          Información Destacada · TecRuta
        </p>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight mb-3">{block.title}</h2>
        <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">{block.text}</p>
      </div>
      {block.image && (
        <div className="bg-slate-50 rounded-lg p-4 border border-slate-100 flex items-center justify-center">
          <img
            src={block.image}
            alt={block.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="max-h-72 w-full object-contain rounded-md"
          />
        </div>
      )}
    </article>
  );
}

function ProductCardItem({
  card,
  specsMaxCount = 4,
  onEditProduct,
  onAddToQuote,
  onQuickView,
}: {
  card: Card;
  specsMaxCount?: number;
  onEditProduct: (p: Product) => void;
  onAddToQuote: (p: Product, variantLabel: string) => void;
  onQuickView: (card: Card, variantId: string) => void;
}) {
  const [selectedId, setSelectedId] = useState(card.variants[0].id);
  const [imgFailed, setImgFailed] = useState<Record<string, number>>({});
  const p = card.variants.find((v) => v.id === selectedId) || card.variants[0];
  const uniform = samePrice(card);
  const specs = facts(p, specsMaxCount);
  const discountPct =
    p.compareAtPrice && p.compareAtPrice > p.price
      ? Math.round(((p.compareAtPrice - p.price) / p.compareAtPrice) * 100)
      : 0;

  const failStage = imgFailed[p.id] || 0;
  const currentImgSrc =
    failStage === 0
      ? imageSource(p)
      : failStage === 1
      ? '/api/image?id=' + encodeURIComponent(p.id)
      : '';

  return (
    <article className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col sm:grid sm:grid-cols-[40%_1fr] transition-all duration-200 hover:shadow-lg hover:border-slate-300">
      {/* Left / Top Photo Stage */}
      <div className="relative bg-[#F5F8FC] border-b sm:border-b-0 sm:border-r border-slate-200/80 p-5 flex flex-col items-center justify-center min-h-[240px]">
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 text-xs text-slate-500 z-10">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-bold uppercase tracking-wider text-slate-700 truncate">
              {p.brand}
            </span>
            {discountPct >= 5 && (
              <span className="px-1.5 py-0.5 rounded bg-[#FFD02C] text-[#071936] text-[10px] font-extrabold font-mono shrink-0">
                -{discountPct}%
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => onEditProduct(p)}
            aria-label={`Editar ${p.name}`}
            title="Modificar datos de este producto"
            className="p-1.5 text-slate-500 hover:text-[#0752CE] bg-white/95 hover:bg-white border border-slate-200 rounded-md transition-colors shrink-0"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onQuickView(card, p.id)}
          aria-label={`Ver ficha completa de ${card.title}`}
          className="w-full h-44 flex items-center justify-center my-4 cursor-pointer focus-visible:outline-none"
        >
          {currentImgSrc ? (
            <img
              key={p.id + '-' + failStage}
              src={currentImgSrc}
              alt={p.name}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() =>
                setImgFailed((prev) => ({ ...prev, [p.id]: (prev[p.id] || 0) + 1 }))
              }
              className="max-h-44 w-full object-contain mix-blend-multiply transition-transform duration-200 group-hover:scale-[1.04]"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-center p-4 text-slate-400">
              <Package className="w-10 h-10 mb-1.5 stroke-[1.5]" />
              <span className="text-xs font-medium text-slate-500">{p.brand}</span>
              <span className="text-[11px] text-slate-400 mt-0.5">{p.sku}</span>
            </div>
          )}
        </button>

        <div className="w-full flex items-center justify-between gap-2 text-[11px] text-slate-500 mt-auto pt-2 border-t border-slate-200/70">
          <span className="font-semibold text-emerald-700 truncate">
            Stock: <strong className="font-mono tabular-nums">{p.stock}</strong> unid.
            {(p.isManual || p.isModified) && (
              <span className="ml-1.5 text-[#0752CE]">· {p.isManual ? 'Manual' : 'Editado'}</span>
            )}
          </span>
          <button
            type="button"
            onClick={() => onQuickView(card, p.id)}
            className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-[#0752CE] transition-colors shrink-0 cursor-pointer"
          >
            <Eye className="w-3 h-3" />
            <span>Vista rápida</span>
          </button>
        </div>
      </div>

      {/* Right / Bottom Body Area */}
      <div className="p-5 flex flex-col justify-between min-w-0">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1.5">
            <span>Disponible</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-600">SKU: {p.sku}</span>
          </div>

          <h3 className="text-base font-display font-bold text-slate-900 leading-snug mb-2 break-words">
            <button
              type="button"
              onClick={() => onQuickView(card, p.id)}
              className="text-left hover:text-[#0752CE] transition-colors cursor-pointer"
            >
              {card.title}
            </button>
          </h3>

          {card.description && (
            <p className="text-xs text-slate-600 leading-relaxed mb-3 break-words">
              {card.description}
            </p>
          )}

          {specs.length > 0 && (
            <div className="space-y-1.5 mb-3.5 pt-2.5 border-t border-slate-100">
              {specs.map((s) => {
                const full = `${clean(s.label)}: ${clean(s.value)}`;
                const isLong = full.length > 44 || specs.length >= 4;
                return (
                  <div
                    key={s.label}
                    className={`px-2.5 py-1 rounded-md bg-slate-50 text-slate-800 whitespace-normal break-words ${
                      isLong ? 'text-[11px] leading-snug' : 'text-xs leading-snug'
                    }`}
                  >
                    <span className="font-bold text-slate-900">{clean(s.label)}:</span>{' '}
                    <span className="font-semibold text-slate-700">{clean(s.value)}</span>
                  </div>
                );
              })}
            </div>
          )}

          {card.variants.length > 1 && (
            <div className="mb-4">
              <span className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                Opciones disponibles ({card.variants.length}):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {card.variants.map((v) => {
                  const active = p.id === v.id;
                  return (
                    <button
                      type="button"
                      key={v.id}
                      onClick={() => setSelectedId(v.id)}
                      className={`px-2.5 py-1 text-xs rounded-md border transition-colors flex items-center gap-1.5 text-left ${
                        active
                          ? 'border-[#0752CE] bg-blue-50/80 text-[#0752CE] font-semibold'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span className="whitespace-normal break-words leading-tight">
                        {label(v, card.labels)}
                      </span>
                      {!uniform && (
                        <span className="font-mono tabular-nums text-[11px] font-bold shrink-0">
                          {money(v.price)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Price + Actions */}
        <div className="pt-3.5 mt-auto border-t border-slate-100 flex items-end justify-between gap-2">
          <div className="min-w-0">
            {p.compareAtPrice && p.compareAtPrice > p.price ? (
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <del className="text-[11px] font-mono tabular-nums text-slate-400 whitespace-nowrap">
                  Antes {money(p.compareAtPrice)}
                </del>
                {discountPct >= 5 && (
                  <span className="text-[10px] font-bold text-emerald-700 whitespace-nowrap">
                    Ahorras {money(p.compareAtPrice - p.price)}
                  </span>
                )}
              </div>
            ) : (
              <span className="block text-[11px] text-slate-500">
                {card.variants.length > 1 && uniform ? 'Mismo precio por opción' : 'Precio oficial'}
              </span>
            )}
            <strong className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-[#0752CE] tracking-tight whitespace-nowrap">
              {money(p.price)}
            </strong>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onAddToQuote(p, label(p, card.labels))}
              className="px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              title="Agregar al cotizador de WhatsApp"
            >
              + Cotizar
            </button>
            <a
              href={productUrl(p)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-[#0752CE] hover:bg-[#063E9B] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <span>Tienda</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}

export function CatalogSection({
  data,
  onEditProduct,
}: Props) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [brand, setBrand] = useState('all');
  const [sort, setSort] = useState('category');
  const [quoteItems, setQuoteItems] = useState<QuoteItem[]>([]);
  const [quoteDrawerOpen, setQuoteDrawerOpen] = useState(false);
  const [copiedQuote, setCopiedQuote] = useState(false);
  const [quickViewState, setQuickViewState] = useState<{
    card: Card;
    variantId: string;
  } | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (quickViewState) setQuickViewState(null);
        else if (quoteDrawerOpen) setQuoteDrawerOpen(false);
      } else if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quickViewState, quoteDrawerOpen]);

  const s = data.settings;
  const all = useMemo(() => cardsFor(data.products, s), [data.products, s]);
  const brands = useMemo(
    () => Array.from(new Set(all.flatMap((c) => c.variants.map((p) => p.brand)))).sort(),
    [all]
  );
  const activeSections = useMemo(
    () => sections.filter((x) => all.some((c) => c.section === x[0])),
    [all]
  );

  const filtered = useMemo(() => {
    const a = all.filter(
      (c) =>
        (category === 'all' || c.section === category) &&
        (brand === 'all' || c.variants.some((p) => p.brand === brand)) &&
        (!query ||
          norm(
            [c.title, c.description, ...c.variants.map((p) => p.sku + ' ' + p.name + ' ' + p.brand)].join(' ')
          ).includes(norm(query)))
    );
    if (sort === 'low') {
      a.sort(
        (x, y) =>
          Math.min(...x.variants.map((p) => p.price)) - Math.min(...y.variants.map((p) => p.price))
      );
    } else if (sort === 'high') {
      a.sort(
        (x, y) =>
          Math.min(...y.variants.map((p) => p.price)) - Math.min(...x.variants.map((p) => p.price))
      );
    } else if (sort === 'az') {
      a.sort((x, y) => x.title.localeCompare(y.title, 'es'));
    } else if (sort === 'manual') {
      return a.filter((c) => c.variants.some((v) => v.isManual || v.isModified));
    }
    return a;
  }, [all, query, category, brand, sort]);

  const totalAvailableVariants = useMemo(
    () => all.reduce((n, c) => n + c.variants.length, 0),
    [all]
  );

  function addToQuote(product: Product, variantLabel: string) {
    setQuoteItems((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [...prev, { product, variantLabel, qty: 1 }];
    });
    setQuoteDrawerOpen(true);
  }

  function updateQuoteQty(id: string, delta: number) {
    setQuoteItems((prev) =>
      prev
        .map((item) =>
          item.product.id === id ? { ...item, qty: item.qty + delta } : item
        )
        .filter((item) => item.qty > 0)
    );
  }

  const quoteTotal = quoteItems.reduce((acc, i) => acc + i.product.price * i.qty, 0);

  function buildWhatsAppQuoteMessage() {
    const lines = [
      'Hola TecRuta, quisiera consultar por los siguientes productos del catálogo:',
      '',
      ...quoteItems.map(
        (i) =>
          `• ${i.qty}x ${i.product.name} (${i.product.sku}) — ${money(i.product.price * i.qty)}`
      ),
      '',
      `Total estimado: ${money(quoteTotal)}`,
    ];
    return lines.join('\n');
  }

  return (
    <div className="space-y-8">
      {/* Clean Catalog Web Header & KPI Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-[#0752CE] block">
              CATÁLOGO WEB INTERACTIVO
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight text-balance">
              {s.title}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
              {s.subtitle}
            </p>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
              <span className="block text-[11px] text-slate-500">En Stock</span>
              <strong className="block text-xl font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">
                {totalAvailableVariants}
              </strong>
              <span className="block text-[10px] text-slate-500 mt-0.5">
                {all.length} fichas
              </span>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
              <span className="block text-[11px] text-slate-500">Categorías</span>
              <strong className="block text-xl font-extrabold font-mono tabular-nums text-[#0752CE] mt-0.5">
                {activeSections.length}
              </strong>
              <span className="block text-[10px] text-slate-500 mt-0.5">
                {brands.length} marcas
              </span>
            </div>

            <div className="col-span-2 sm:col-span-1 p-3.5 bg-slate-900 text-white rounded-xl flex sm:block items-center justify-between gap-2">
              <div>
                <span className="block text-[11px] text-slate-300">Copia API</span>
                <span className="block sm:hidden text-[10px] text-slate-400">Compartida</span>
              </div>
              <div className="text-right sm:text-left">
                <strong className="block text-xs font-mono tabular-nums text-amber-300 sm:mt-1 whitespace-nowrap">
                  {new Date(data.fetchedAt).toLocaleString('es-PE', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                    timeZone: 'America/Lima',
                  })}
                </strong>
                <span className="hidden sm:block text-[10px] text-slate-400 mt-0.5">Compartida</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {s.intro.filter((b) => b.visible).map((b) => (
        <ContentBlockView key={b.id} block={b} />
      ))}

      {/* Search, Filter & Category Bar */}
      <section id="productos" className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4 shadow-2xs">
          <div className="flex flex-col md:flex-row gap-3">
            <label className="flex-1 flex items-center gap-2.5 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg focus-within:border-[#0752CE] focus-within:bg-white transition-colors">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar producto, modelo, marca o SKU… (pulsa /)"
                aria-label="Buscar productos"
                className="w-full text-sm bg-transparent focus:outline-none text-slate-900"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Limpiar búsqueda"
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </label>

            <div className="flex flex-wrap sm:flex-nowrap gap-2.5">
              <label className="flex items-center gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 flex-1 sm:flex-initial">
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <select
                  aria-label="Filtrar por marca"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="bg-transparent focus:outline-none font-medium pr-2"
                >
                  <option value="all">Todas las marcas ({brands.length})</option>
                  {brands.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 flex-1 sm:flex-initial">
                <select
                  aria-label="Ordenar catálogo"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  className="bg-transparent focus:outline-none font-medium pr-2"
                >
                  <option value="category">Agrupado por categoría</option>
                  <option value="low">Precio: Menor a Mayor</option>
                  <option value="high">Precio: Mayor a Menor</option>
                  <option value="az">Nombre: A–Z</option>
                  <option value="manual">Solo Manuales / Editados</option>
                </select>
              </label>

              {quoteItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setQuoteDrawerOpen(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Cotizador ({quoteItems.reduce((a, b) => a + b.qty, 0)})</span>
                  <span className="font-mono tabular-nums">{money(quoteTotal)}</span>
                </button>
              )}
            </div>
          </div>

          {/* Interactive Category Filter Buttons */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
            <button
              type="button"
              onClick={() => setCategory('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                category === 'all'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
              }`}
            >
              Todo el catálogo ({all.length})
            </button>
            {activeSections.map(([id, title]) => {
              const count = all.filter((c) => c.section === id).length;
              const active = category === id;
              return (
                <button
                  type="button"
                  key={id}
                  onClick={() => setCategory(id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#0752CE] text-white border-[#0752CE]'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {title} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Results Meta Line */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 px-1">
          <span>
            Mostrando <strong className="text-slate-900 font-mono tabular-nums">{filtered.length}</strong>{' '}
            {filtered.length === 1 ? 'ficha de producto' : 'fichas de productos'}
            {category !== 'all'
              ? ` en ${sections.find((x) => x[0] === category)?.[1]}`
              : ''}
          </span>
          <span>Haz clic en el ícono de lápiz de cualquier tarjeta para editar sus datos al instante</span>
        </div>

        {/* Product Cards Grid */}
        {filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
            <Search className="w-8 h-8 text-slate-400 mx-auto" />
            <h3 className="text-base font-bold text-slate-900">
              No encontramos productos con esos filtros
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Prueba con otro término de búsqueda, limpia los filtros o agrega un producto manualmente.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCategory('all');
                  setBrand('all');
                  setSort('category');
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0752CE] hover:bg-[#063E9B] rounded-lg"
              >
                Restablecer filtros
              </button>
            </div>
          </div>
        ) : sort === 'category' ? (
          <div className="space-y-8">
            {activeSections
              .filter(([id]) => filtered.some((c) => c.section === id))
              .map(([id, title, sub]) => {
                const sectionList = filtered.filter((c) => c.section === id);
                return (
                  <section key={id} className="space-y-4">
                    <div className="flex items-baseline justify-between border-b border-slate-200 pb-2.5">
                      <div className="flex flex-wrap items-baseline gap-3">
                        <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                          {title}
                        </h2>
                        <span className="text-xs text-slate-500">{sub}</span>
                      </div>
                      <span className="text-xs font-mono tabular-nums font-semibold text-slate-500">
                        {String(sectionList.length).padStart(2, '0')} fichas
                      </span>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {sectionList.map((c) => (
                        <ProductCardItem
                          key={c.id}
                          card={c}
                          specsMaxCount={s.pdfDesign?.specsMaxCount || 4}
                          onEditProduct={onEditProduct}
                          onAddToQuote={addToQuote}
                          onQuickView={(cardItem, variantId) =>
                            setQuickViewState({ card: cardItem, variantId })
                          }
                        />
                      ))}
                    </div>
                  </section>
                );
              })}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filtered.map((c) => (
              <ProductCardItem
                key={c.id}
                card={c}
                specsMaxCount={s.pdfDesign?.specsMaxCount || 4}
                onEditProduct={onEditProduct}
                onAddToQuote={addToQuote}
                onQuickView={(cardItem, variantId) =>
                  setQuickViewState({ card: cardItem, variantId })
                }
              />
            ))}
          </div>
        )}
      </section>

      {s.outro.filter((b) => b.visible).map((b) => (
        <ContentBlockView key={b.id} block={b} />
      ))}

      {/* Contact & Shipping Section */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-3">
          <span className="text-xs font-bold uppercase tracking-wider text-[#0752CE]">
            Atención Directa y Envíos
          </span>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            Coordina tu pedido por WhatsApp con atención inmediata.
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
            Consulta disponibilidad en tiempo real o arma tu cotización desde el catálogo.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            {validWhatsapps(s.whatsapps).map((n) => (
              <a
                key={n}
                href={whatsapp(n, s.whatsappMessage)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-[#0752CE] hover:bg-[#063E9B] rounded-lg transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp {formatPhoneDisplay(n)}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4 lg:border-l lg:border-slate-200 lg:pl-8">
          <div className="flex items-start gap-3">
            <Truck className="w-5 h-5 text-[#0752CE] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">Envíos a todo el Perú</h3>
              <p className="text-xs text-slate-600 leading-relaxed mt-0.5">{s.shipping}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 text-[#0752CE] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">Entregas en Lima</h3>
              <p className="text-xs text-slate-600 leading-relaxed mt-0.5">{s.lima}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Slide-over Quick Quote Builder Drawer */}
      {quoteDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Cotizador rápido de WhatsApp"
        >
          <div className="bg-white w-full max-w-md h-full flex flex-col shadow-2xl border-l border-slate-200">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-amber-400" />
                <h2 className="text-base font-bold">Cotizador Rápido TecRuta</h2>
              </div>
              <button
                type="button"
                onClick={() => setQuoteDrawerOpen(false)}
                aria-label="Cerrar cotizador"
                className="p-1.5 text-slate-300 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {quoteItems.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-12">
                  Aún no has agregado productos a la cotización.
                </p>
              ) : (
                quoteItems.map((item) => (
                  <div
                    key={item.product.id}
                    className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {item.product.name}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                        SKU: {item.product.sku} · {money(item.product.price)} c/u
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateQuoteQty(item.product.id, -1)}
                        className="w-6 h-6 rounded bg-white border border-slate-300 text-xs font-bold"
                      >
                        -
                      </button>
                      <span className="text-xs font-mono font-bold w-5 text-center">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuoteQty(item.product.id, 1)}
                        className="w-6 h-6 rounded bg-white border border-slate-300 text-xs font-bold"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {quoteItems.length > 0 && (
              <div className="p-5 border-t border-slate-200 bg-slate-50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600">Total Cotizado</span>
                  <strong className="text-xl font-extrabold font-mono tabular-nums text-[#0752CE]">
                    {money(quoteTotal)}
                  </strong>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(buildWhatsAppQuoteMessage());
                      setCopiedQuote(true);
                      setTimeout(() => setCopiedQuote(false), 2000);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg"
                  >
                    {copiedQuote ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    {copiedQuote ? 'Copiado' : 'Copiar Texto'}
                  </button>
                  <a
                    href={whatsapp(validWhatsapps(s.whatsapps)[0] || '970855278', buildWhatsAppQuoteMessage())}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Enviar WhatsApp
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {/* Quick-View Product Spotlight Modal */}
      {quickViewState &&
        (() => {
          const { card: qCard, variantId } = quickViewState;
          const activeProd =
            qCard.variants.find((v) => v.id === variantId) || qCard.variants[0];
          const allSpecs = facts(activeProd, 8);
          const secName =
            sections.find((sec) => sec[0] === qCard.section)?.[1] || qCard.section;
          const discountPct =
            activeProd.compareAtPrice && activeProd.compareAtPrice > activeProd.price
              ? Math.round(
                  ((activeProd.compareAtPrice - activeProd.price) /
                    activeProd.compareAtPrice) *
                    100
                )
              : 0;
          const mainWhatsapp = validWhatsapps(s.whatsapps)[0] || '970855278';

          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-xs"
              role="dialog"
              aria-modal="true"
              aria-label={`Vista rápida de ${qCard.title}`}
              onClick={() => setQuickViewState(null)}
            >
              <div
                className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 grid grid-cols-1 md:grid-cols-12"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Left Gallery Stage */}
                <div className="md:col-span-5 bg-[#F5F8FC] border-b md:border-b-0 md:border-r border-slate-200 p-6 flex flex-col justify-between relative">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold uppercase tracking-wider text-[#0752CE]">
                      {activeProd.brand} · {secName}
                    </span>
                    {discountPct >= 5 && (
                      <span className="px-2 py-0.5 rounded bg-[#FFD02C] text-[#071936] font-extrabold font-mono text-[11px]">
                        -{discountPct}% OFF
                      </span>
                    )}
                  </div>

                  <div className="my-6 flex items-center justify-center min-h-[220px]">
                    <img
                      src={imageSource(activeProd)}
                      alt={activeProd.name}
                      referrerPolicy="no-referrer"
                      className="max-h-64 w-full object-contain mix-blend-multiply"
                    />
                  </div>

                  <div className="pt-3 border-t border-slate-200/80 flex items-center justify-between text-xs text-slate-600">
                    <span className="font-semibold text-emerald-700">
                      Stock disponible: <strong className="font-mono">{activeProd.stock}</strong> unid.
                    </span>
                    <span className="font-mono text-slate-500">SKU: {activeProd.sku}</span>
                  </div>
                </div>

                {/* Right Specs & Purchase Module */}
                <div className="md:col-span-7 p-6 sm:p-7 flex flex-col justify-between gap-5">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="text-xl sm:text-2xl font-display font-extrabold text-slate-900 leading-tight text-balance">
                        {qCard.title}
                      </h2>
                      <button
                        type="button"
                        onClick={() => setQuickViewState(null)}
                        aria-label="Cerrar vista rápida"
                        className="p-1.5 text-slate-400 hover:text-slate-900 rounded-lg border border-slate-200 shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {qCard.description && (
                      <p className="text-sm text-slate-600 leading-relaxed">
                        {qCard.description}
                      </p>
                    )}

                    {qCard.variants.length > 1 && (
                      <div className="space-y-2">
                        <span className="block text-xs font-bold text-slate-700">
                          Selecciona una opción ({qCard.variants.length}):
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {qCard.variants.map((v) => {
                            const isSel = v.id === activeProd.id;
                            return (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() =>
                                  setQuickViewState({ card: qCard, variantId: v.id })
                                }
                                className={`px-3 py-1.5 text-xs rounded-lg border transition-colors flex items-center gap-2 ${
                                  isSel
                                    ? 'border-[#0752CE] bg-blue-50 text-[#0752CE] font-bold'
                                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                                }`}
                              >
                                <span>{label(v, qCard.labels)}</span>
                                <span className="font-mono tabular-nums font-bold">
                                  {money(v.price)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {allSpecs.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-slate-100">
                        <span className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                          Especificaciones técnicas
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {allSpecs.map((sp) => (
                            <div
                              key={sp.label}
                              className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/70 text-xs"
                            >
                              <span className="block text-[10px] font-bold uppercase text-slate-500">
                                {clean(sp.label)}
                              </span>
                              <span className="font-semibold text-slate-900">
                                {clean(sp.value)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Sticky Bottom Purchase Bar */}
                  <div className="pt-4 border-t border-slate-200 space-y-3">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div>
                        {activeProd.compareAtPrice &&
                          activeProd.compareAtPrice > activeProd.price && (
                            <div className="flex items-center gap-2 text-xs">
                              <del className="font-mono text-slate-400">
                                Antes {money(activeProd.compareAtPrice)}
                              </del>
                              <span className="font-bold text-emerald-700">
                                Ahorras {money(activeProd.compareAtPrice - activeProd.price)}
                              </span>
                            </div>
                          )}
                        <div className="text-3xl font-extrabold font-mono tabular-nums text-[#0752CE]">
                          {money(activeProd.price)}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setQuickViewState(null);
                          onEditProduct(activeProd);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Editar datos</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          addToQuote(activeProd, label(activeProd, qCard.labels));
                          setQuickViewState(null);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-bold text-slate-900 bg-[#FFD02C] hover:bg-[#FACC15] rounded-lg transition-colors"
                      >
                        <ShoppingBag className="w-4 h-4" />
                        <span>+ Al Cotizador</span>
                      </button>
                      <a
                        href={whatsapp(
                          mainWhatsapp,
                          `Hola TecRuta, quiero consultar por ${activeProd.name} (SKU: ${activeProd.sku}) - ${money(activeProd.price)}`
                        )}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>Pedir WhatsApp</span>
                      </a>
                      <a
                        href={productUrl(activeProd)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-[#0752CE] hover:bg-[#063E9B] rounded-lg transition-colors"
                      >
                        <span>Ver en tienda</span>
                        <ArrowUpRight className="w-4 h-4" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
}
