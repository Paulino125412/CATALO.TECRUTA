import React from 'react';
import {
  AlertTriangle,
  Minus,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { displayBrand, imageSource, money, type Product } from '../../lib/catalog';
import {
  computeItemTotals,
  DEFAULT_UNITS,
  formatAmount,
  type ComputedNoteTotals,
  type SaleNoteItem,
} from '../../lib/salesNote';
import { ProductThumb } from './ProductThumb';
import { SmartNumberInput } from './SmartNumberInput';

export type SalesNoteProductsSectionProps = {
  items: SaleNoteItem[];
  totals: ComputedNoteTotals;
  query: string;
  dropdownOpen: boolean;
  highlightedIndex: number;
  searchResults: Product[];
  addedQtyByProductId: Map<string, number>;
  productById: Map<string, Product>;
  expandedItemIds: Record<string, boolean>;
  highlightedItemId: string | null;
  unnamedItemIds: Record<string, boolean>;
  searchContainerRef: React.RefObject<HTMLDivElement | null>;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  itemNameInputRefs: React.MutableRefObject<Record<string, HTMLInputElement | null>>;
  onQueryChange: (next: string) => void;
  onDropdownOpenChange: (open: boolean) => void;
  onHighlightedIndexChange: (index: number) => void;
  onSearchKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onAddCatalogProduct: (product: Product) => void;
  onAddDeliveryItem: () => void;
  onAddManualItem: () => void;
  onUpdateItem: (id: string, patch: Partial<SaleNoteItem>) => void;
  onRemoveItem: (id: string) => void;
  onToggleItemExpanded: (id: string) => void;
};

export function SalesNoteProductsSection({
  items,
  totals,
  query,
  dropdownOpen,
  highlightedIndex,
  searchResults,
  addedQtyByProductId,
  productById,
  expandedItemIds,
  highlightedItemId,
  unnamedItemIds,
  searchContainerRef,
  searchInputRef,
  itemNameInputRefs,
  onQueryChange,
  onDropdownOpenChange,
  onHighlightedIndexChange,
  onSearchKeyDown,
  onAddCatalogProduct,
  onAddDeliveryItem,
  onAddManualItem,
  onUpdateItem,
  onRemoveItem,
  onToggleItemExpanded,
}: SalesNoteProductsSectionProps) {
  return (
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
              {items.length === 0
                ? 'Busca del catálogo o agrega un ítem manual'
                : `${items.length} ${items.length === 1 ? 'producto' : 'productos'} · ${
                    totals.totalUnits
                  } ${totals.totalUnits === 1 ? 'ud.' : 'uds.'}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onAddDeliveryItem}
            className="inline-flex items-center gap-1 h-9 px-2.5 text-xs font-semibold text-[#2B2B2B] bg-[#F3F3F3] border border-[#DDDDDD] hover:border-[#2B2B2B] rounded-lg transition-colors whitespace-nowrap"
          >
            <Truck className="w-3.5 h-3.5 text-[#6B6B6B]" />
            <span>+ Delivery</span>
          </button>
          <button
            type="button"
            onClick={onAddManualItem}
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
            onFocus={() => onDropdownOpenChange(true)}
            onChange={(e) => {
              onQueryChange(e.target.value);
              onDropdownOpenChange(true);
            }}
            onKeyDown={onSearchKeyDown}
            placeholder="Buscar producto por nombre, SKU o marca…"
            className="w-full h-11 pl-10 pr-10 text-sm bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] placeholder:text-[#6B6B6B]/75 focus:bg-white focus:outline-none focus:border-[#2B2B2B] transition-colors"
          />
          {query && (
            <button
              type="button"
              aria-label="Limpiar búsqueda"
              onClick={() => {
                onQueryChange('');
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
                    onDropdownOpenChange(false);
                    onAddManualItem();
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
                    onMouseEnter={() => onHighlightedIndexChange(idx)}
                    onClick={() => onAddCatalogProduct(p)}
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
                        {brandLabel && <span className="text-[#6B6B6B]">· {brandLabel}</span>}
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
      {items.length === 0 ? (
        <div className="border border-dashed border-[#DDDDDD] rounded-xl py-7 px-4 text-center bg-[#F3F3F3]/40">
          <p className="text-xs font-semibold text-[#2B2B2B]">Sin productos todavía</p>
          <p className="text-[11px] text-[#6B6B6B] mt-1">
            Busca arriba para agregar en un toque o presiona «Manual».
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => {
            const computed = computeItemTotals(item);
            const isExpanded = Boolean(expandedItemIds[item.id]);
            const isHighlighted = highlightedItemId === item.id;
            const linkedProduct = item.productId ? productById.get(item.productId) : undefined;
            const stockLimit = linkedProduct
              ? Math.max(0, Number(linkedProduct.stock) || 0)
              : null;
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
                          onChange={(e) => onUpdateItem(item.id, { description: e.target.value })}
                          placeholder="Nombre del producto o servicio…"
                          className={`w-full h-9 px-2.5 text-sm font-semibold rounded-lg text-[#2B2B2B] placeholder:text-[#6B6B6B]/70 focus:bg-white focus:outline-none ${
                            hasNameError
                              ? 'bg-red-50/60 border border-red-500 ring-1 ring-red-500/30 focus:border-red-600'
                              : 'bg-[#F3F3F3] border border-[#DDDDDD] focus:border-[#2B2B2B]'
                          }`}
                        />
                        {hasNameError && (
                          <p role="alert" className="text-[11px] font-semibold text-red-600 mt-1">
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
                      onClick={() => onRemoveItem(item.id)}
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
                          onUpdateItem(item.id, {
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
                        onValueChange={(next) => onUpdateItem(item.id, { quantity: next })}
                        className="w-11 h-full text-center text-sm font-mono font-bold text-[#2B2B2B] bg-white border-x border-[#DDDDDD] focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label="Aumentar cantidad"
                        onClick={() =>
                          onUpdateItem(item.id, { quantity: item.quantity + 1 })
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
                        onValueChange={(next) => onUpdateItem(item.id, { unitPrice: next })}
                        className="w-20 text-right text-sm font-mono font-bold text-[#2B2B2B] bg-transparent focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Item "Más opciones" Toggle (closed by default) */}
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    data-testid={`item-more-toggle-${item.id}`}
                    onClick={() => onToggleItemExpanded(item.id)}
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
                            onClick={() => onUpdateItem(item.id, { discountMode: 'amount' })}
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
                            onClick={() => onUpdateItem(item.id, { discountMode: 'percent' })}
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
                            onUpdateItem(item.id, { discountValue: next })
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
                          onUpdateItem(item.id, { sku: e.target.value.toUpperCase() })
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
                        onChange={(e) => onUpdateItem(item.id, { unit: e.target.value })}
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
                        onChange={(e) => onUpdateItem(item.id, { model: e.target.value })}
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
                        onChange={(e) => onUpdateItem(item.id, { brand: e.target.value })}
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
                        onChange={(e) => onUpdateItem(item.id, { description: e.target.value })}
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
                          onClick={() => onUpdateItem(item.id, { unitPrice: item.catalogPrice })}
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
  );
}
