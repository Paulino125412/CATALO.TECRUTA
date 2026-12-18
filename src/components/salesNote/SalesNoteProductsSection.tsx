import React from 'react';
import {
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
  formatAmount,
  type ComputedNoteTotals,
  type SaleNoteItem,
} from '../../lib/salesNote';
import { ProductThumb } from './ProductThumb';
import { SmartNumberInput } from './SmartNumberInput';
import { InputField, SelectField } from '../ui/Field';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';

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
      className="bg-white border border-[#CBD5E1] rounded-2xl p-4 sm:p-6 space-y-4 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-6 h-6 rounded-md bg-[#0752CE] text-white text-xs font-mono font-bold flex items-center justify-center shrink-0">
            1
          </span>
          <div>
            <h2 className="text-sm font-bold text-[#0F172A] leading-tight">Productos</h2>
            <p className="text-[11px] text-[#64748B]">
              {items.length === 0
                ? 'Busca del catálogo o agrega un ítem manual'
                : `${items.length} ${items.length === 1 ? 'producto' : 'productos'} · ${
                    totals.totalUnits
                  } ${totals.totalUnits === 1 ? 'ud.' : 'uds.'}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={onAddDeliveryItem}
            leftIcon={<Truck className="w-3.5 h-3.5 text-[#0752CE]" />}
            className="text-xs h-10 px-3"
          >
            + Delivery
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={onAddManualItem}
            leftIcon={<Plus className="w-3.5 h-3.5 text-[#0752CE]" />}
            className="text-xs h-10 px-3"
          >
            Manual
          </Button>
        </div>
      </div>

      {/* Search Combobox */}
      <div ref={searchContainerRef} className="relative">
        <div className="relative flex items-center">
          <Search
            aria-hidden="true"
            className="w-4 h-4 text-[#64748B] absolute left-3.5 pointer-events-none"
          />
          <InputField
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
            className="pl-10 pr-10"
          />
          {query && (
            <button
              type="button"
              aria-label="Limpiar búsqueda"
              onClick={() => {
                onQueryChange('');
                onDropdownOpenChange(false);
              }}
              className="absolute right-3.5 text-slate-400 hover:text-[#0F172A] p-1"
              title="Limpiar búsqueda"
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
            className="absolute z-30 mt-1 w-full bg-white border border-[#CBD5E1] rounded-xl shadow-[0_12px_32px_rgba(15,23,42,0.14)] max-h-80 overflow-y-auto divide-y divide-slate-100"
          >
            {searchResults.length === 0 ? (
              <div className="p-4 text-center text-xs text-[#64748B]">
                No se encontraron productos coincidentes. Puedes usar el botón{' '}
                <strong className="text-[#0F172A]">Manual</strong> arriba.
              </div>
            ) : (
              searchResults.map((product, idx) => {
                const isHighlighted = idx === highlightedIndex;
                const activeQty = addedQtyByProductId.get(product.id) || 0;
                return (
                  <button
                    key={product.id}
                    role="option"
                    aria-selected={isHighlighted}
                    type="button"
                    onClick={() => onAddCatalogProduct(product)}
                    onMouseEnter={() => onHighlightedIndexChange(idx)}
                    className={`w-full text-left px-4 py-3 transition-colors flex items-center justify-between gap-3 ${
                      isHighlighted ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                        <ProductThumb src={imageSource(product)} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0F172A] truncate">{product.name}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px] font-mono text-[#64748B]">{product.sku}</span>
                          <span className="text-[10px] text-[#64748B]">·</span>
                          <span className="text-[10px] text-[#64748B] truncate">
                            {displayBrand(product)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-xs font-bold font-mono text-[#0F172A]">
                        {money(product.price)}
                      </p>
                      <div className="flex items-center justify-end gap-1.5 mt-0.5">
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                            product.stock > 0
                              ? 'bg-emerald-50 text-emerald-700 font-semibold'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {product.stock} en stock
                        </span>
                        {activeQty > 0 && (
                          <span className="text-[10px] font-mono font-bold bg-blue-100 text-[#0752CE] px-1.5 py-0.5 rounded">
                            +{activeQty} en nota
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Items List */}
      {items.length === 0 ? (
        <div className="border-2 border-dashed border-[#CBD5E1] rounded-2xl p-8 text-center bg-[#F8FAFC]">
          <p className="text-xs font-semibold text-[#64748B]">No hay ítems agregados en la nota aún.</p>
          <p className="text-[11px] text-[#64748B] mt-1">
            Usa el buscador superior o añade un ítem libre.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item, idx) => {
            const isHighlighted = highlightedItemId === item.id;
            const isUnnamed = unnamedItemIds[item.id];
            const isExpanded = expandedItemIds[item.id];
            const itemTotals = computeItemTotals(item);
            const refProduct = item.productId ? productById.get(item.productId) : undefined;
            const isManualOrDelivery = item.sku === 'ENVIO' || !item.sku;
            const exceedsStock = refProduct ? item.quantity > refProduct.stock : false;

            return (
              <div
                key={item.id}
                className={`bg-white border rounded-2xl p-4 transition-all shadow-sm ${
                  isHighlighted
                    ? 'border-2 border-[#0752CE] ring-4 ring-blue-50'
                    : isUnnamed
                    ? 'border-2 border-rose-400 bg-rose-50/20'
                    : 'border-[#CBD5E1]'
                }`}
              >
                {/* Top Row: Description / SKU badge / Delete */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <span className="w-6 h-6 rounded-lg bg-slate-100 border border-slate-200 text-[#64748B] text-xs font-mono font-bold flex items-center justify-center shrink-0 mt-1">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      {isManualOrDelivery ? (
                        <InputField
                          id={`item-desc-${item.id}`}
                          aria-label="Nombre del producto"
                          type="text"
                          value={item.description}
                          onChange={(e) => onUpdateItem(item.id, { description: e.target.value })}
                          placeholder={item.sku === 'ENVIO' ? 'Descripción del delivery' : 'Nombre del producto'}
                          error={isUnnamed ? 'Nombre requerido' : undefined}
                          className="font-bold text-xs"
                        />
                      ) : (
                        <div className="space-y-1">
                          <p className="text-xs font-bold text-[#0F172A] leading-snug">{item.description}</p>
                          <div className="flex items-center gap-2">
                            <Badge variant="neutral">{item.sku}</Badge>
                            <span className="text-[11px] text-[#64748B]">·</span>
                            <span className="text-[11px] text-[#64748B]">
                              {displayBrand({ brand: item.brand, category: (item as any).category } as any)}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label="Quitar producto"
                      onClick={() => onRemoveItem(item.id)}
                      className="text-rose-600 hover:text-rose-700 p-2 rounded-lg hover:bg-rose-50 transition-colors"
                      title="Eliminar ítem"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Second Row: Editable Quantity SmartNumberInput between − and +, Unit Price, Subtotal */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-3 border-t border-[#E2E8F0] items-center">
                  <div className="sm:col-span-5 flex items-center justify-between sm:justify-start gap-2">
                    <span className="text-xs font-semibold text-[#334155] sm:hidden">Cantidad:</span>
                    <div className="flex items-center bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl p-1 shadow-sm">
                      <button
                        type="button"
                        aria-label="Disminuir cantidad"
                        onClick={() => onUpdateItem(item.id, { quantity: Math.max(1, item.quantity - 1) })}
                        className="w-8 h-8 rounded-lg bg-white border border-[#CBD5E1] flex items-center justify-center text-[#334155] hover:bg-slate-100 transition-colors"
                        title="Disminuir"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      
                      <div className="w-16 px-1">
                        <SmartNumberInput
                          value={item.quantity}
                          min={1}
                          max={999_999}
                          integer
                          ariaLabel="Cantidad"
                          onValueChange={(next) => onUpdateItem(item.id, { quantity: Math.max(1, next) })}
                          className="w-full text-center font-mono font-bold text-xs bg-white border border-[#94A3B8] rounded-md py-1 focus:border-[#0752CE] focus:ring-2 focus:ring-[#0752CE]/25 focus:outline-none"
                        />
                      </div>

                      <button
                        type="button"
                        aria-label="Aumentar cantidad"
                        onClick={() => onUpdateItem(item.id, { quantity: item.quantity + 1 })}
                        className="w-8 h-8 rounded-lg bg-white border border-[#CBD5E1] flex items-center justify-center text-[#334155] hover:bg-slate-100 transition-colors"
                        title="Aumentar"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <Badge variant="neutral">{item.unit || 'UND'}</Badge>
                  </div>

                  {exceedsStock && refProduct && (
                    <div className="sm:col-span-12 text-[10px] text-amber-600 font-semibold">
                      ⚠️ La cantidad ({item.quantity}) supera el stock disponible ({refProduct.stock}).
                    </div>
                  )}

                  <div className="sm:col-span-4">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-[#334155] sm:hidden">Precio unitario:</span>
                      <div className="relative flex-1">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#64748B]">
                          S/
                        </span>
                        <SmartNumberInput
                          value={item.unitPrice}
                          min={0}
                          max={999_999}
                          ariaLabel={`Precio unitario de ${item.description}`}
                          onValueChange={(next) => onUpdateItem(item.id, { unitPrice: next })}
                          className="w-full min-h-[44px] pl-8 pr-3 py-2 text-sm font-mono font-bold bg-white border border-[#94A3B8] rounded-lg text-[#0F172A] focus:border-[#0752CE] focus:ring-2 focus:ring-[#0752CE]/25 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="sm:col-span-3 text-right">
                    <span className="text-[10px] font-bold text-[#64748B] uppercase block sm:hidden">
                      Subtotal ítem
                    </span>
                    <span className="text-sm font-bold font-mono text-[#0F172A]">
                      S/ {formatAmount(itemTotals.lineTotal)}
                    </span>
                    {itemTotals.discountAmount > 0 && (
                      <span className="text-[10px] font-mono text-emerald-600 block">
                        Desc. -S/ {formatAmount(itemTotals.discountAmount)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Third Row: Collapsible "Más opciones" per item */}
                <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => onToggleItemExpanded(item.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0752CE] hover:underline"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>{isExpanded ? 'Ocultar opciones de ítem' : 'Más opciones (Descuento, SKU, notas)'}</span>
                  </button>

                  {refProduct && item.unitPrice !== refProduct.price && (
                    <button
                      type="button"
                      onClick={() => onUpdateItem(item.id, { unitPrice: refProduct.price })}
                      className="text-[11px] font-medium text-[#64748B] hover:text-[#0F172A] flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Restaurar catálogo (S/ {formatAmount(refProduct.price)})</span>
                    </button>
                  )}
                </div>

                {isExpanded && (
                  <div className="mt-3 pt-3 border-t border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1.5">Descuento</label>
                      <div className="flex gap-2">
                        <SelectField
                          aria-label="Tipo de descuento"
                          value={item.discountMode}
                          onChange={(e) =>
                            onUpdateItem(item.id, { discountMode: e.target.value as 'amount' | 'percent' })
                          }
                          className="w-28"
                        >
                          <option value="amount">S/ Soles</option>
                          <option value="percent">% Porc.</option>
                        </SelectField>
                        <SmartNumberInput
                          value={item.discountValue}
                          min={0}
                          max={item.discountMode === 'percent' ? 100 : 9999}
                          ariaLabel="Valor de descuento"
                          onValueChange={(next) => onUpdateItem(item.id, { discountValue: next })}
                          className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono bg-white border border-[#94A3B8] rounded-lg text-[#0F172A] focus:border-[#0752CE] focus:ring-2 focus:ring-[#0752CE]/25 focus:outline-none"
                        />
                      </div>
                    </div>

                    {item.sku !== 'ENVIO' && item.sku !== '' && (
                      <InputField
                        label="SKU personalizado"
                        value={item.sku}
                        onChange={(e) => onUpdateItem(item.id, { sku: e.target.value })}
                        className="font-mono text-xs"
                      />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
