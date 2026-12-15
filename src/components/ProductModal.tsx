import React, { useState } from 'react';
import { X, Plus, Trash2, Upload, Check, Package } from 'lucide-react';
import { type Product, sections, classify } from '../lib/catalog';

type Props = {
  product?: Product | null;
  onClose: () => void;
  onSave: (product: Product, isNew: boolean) => void;
  onDelete?: (id: string) => void;
};

export function ProductModal({ product, onClose, onSave, onDelete }: Props) {
  const isNew = !product;
  const [name, setName] = useState(product?.name || '');
  const [sku, setSku] = useState(product?.sku || '');
  const [brand, setBrand] = useState(product?.brand || 'UGREEN');
  const [customSection, setCustomSection] = useState(
    product ? product.customSection || classify(product) : 'power'
  );
  const [price, setPrice] = useState(product ? String(product.price) : '');
  const [compareAtPrice, setCompareAtPrice] = useState(
    product?.compareAtPrice ? String(product.compareAtPrice) : ''
  );
  const [stock, setStock] = useState(product ? String(product.stock) : '10');
  const [image, setImage] = useState(product?.image || '');
  const [slug, setSlug] = useState(product?.slug || '');
  const [shortDescription, setShortDescription] = useState(
    product?.shortDescription || product?.description || ''
  );
  const [specs, setSpecs] = useState<{ label: string; value: string }[]>(
    product?.specifications?.length
      ? product.specifications
      : [
          { label: 'Potencia / Capacidad', value: '' },
          { label: 'Color', value: '' },
        ]
  );
  const [formError, setFormError] = useState('');

  function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Ingresa el nombre del producto.');
      return;
    }
    const numPrice = Number(price);
    if (!Number.isFinite(numPrice) || numPrice <= 0) {
      setFormError('Ingresa un precio válido mayor a S/ 0.00.');
      return;
    }
    const numStock = Math.max(0, Math.floor(Number(stock) || 0));
    const numCompare = compareAtPrice ? Number(compareAtPrice) : undefined;
    const generatedSlug =
      slug.trim() ||
      name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

    const cleanSpecs = specs
      .map((s) => ({ label: s.label.trim(), value: s.value.trim() }))
      .filter((s) => s.label && s.value);

    const saved: Product = {
      ...(product || {
        id: 'manual-' + Date.now().toString(36),
        category: customSection,
      }),
      name: name.trim(),
      sku: sku.trim() || 'TR-' + Date.now().toString().slice(-4),
      brand: brand.trim() || 'TecRuta',
      customSection,
      price: Number(numPrice.toFixed(2)),
      compareAtPrice: numCompare && numCompare > numPrice ? Number(numCompare.toFixed(2)) : undefined,
      stock: numStock,
      image: image.trim(),
      slug: generatedSlug,
      shortDescription: shortDescription.trim(),
      description: shortDescription.trim(),
      specifications: cleanSpecs,
      isManual: isNew ? true : product?.isManual,
      isModified: !isNew ? true : undefined,
      updatedAt: new Date().toISOString(),
    };

    onSave(saved, isNew);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-product-title"
    >
      <div className="bg-white border border-slate-200/90 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl my-8">
        <div className="flex items-start justify-between gap-4 px-6 py-4 bg-slate-50/85 border-b border-slate-200/80">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#0752CE] border border-blue-100 flex items-center justify-center shrink-0 mt-0.5">
              <Package className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="modal-product-title"
                className="text-base font-display font-bold tracking-tight text-slate-950"
              >
                {isNew ? 'Agregar producto manualmente' : 'Modificar producto del catálogo'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isNew
                  ? 'Se guardará localmente sin consumir créditos de la API y aparecerá en la web y el PDF.'
                  : 'Tus cambios manuales quedan protegidos incluso cuando actualices la API.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="p-1.5 text-slate-400 hover:text-slate-800 rounded-lg hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-medium rounded-lg">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nombre del Producto *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. UGREEN Nexode Power Bank 20000mAh 130W"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0752CE]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Código / SKU
              </label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="Ej. PB721-25188"
                className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#0752CE]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Marca
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="UGREEN, Anker, CUKTECH, Xiaomi…"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0752CE]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Categoría del Catálogo
              </label>
              <select
                value={customSection}
                onChange={(e) => setCustomSection(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#0752CE]"
              >
                {sections.map(([id, title]) => (
                  <option key={id} value={id}>
                    {title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Precio de Venta (S/) *
              </label>
              <input
                type="number"
                step="0.10"
                min="0.10"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="149.90"
                className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0752CE]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Precio Anterior / Oferta (S/)
              </label>
              <input
                type="number"
                step="0.10"
                min="0"
                value={compareAtPrice}
                onChange={(e) => setCompareAtPrice(e.target.value)}
                placeholder="199.90 (Opcional)"
                className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0752CE]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Stock Disponible (Unid.) *
              </label>
              <input
                type="number"
                step="1"
                min="0"
                required
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0752CE]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Descripción Corta (Visible en Web y PDF)
            </label>
            <textarea
              rows={3}
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              placeholder="Describe las ventajas principales, puertos, potencia de carga y compatibilidad…"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0752CE]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-4 items-center p-4 border border-slate-200 rounded-lg">
            <div className="w-28 h-28 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-center overflow-hidden mx-auto sm:mx-0">
              {image ? (
                <img
                  src={image}
                  alt="Vista previa"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain p-2"
                />
              ) : (
                <Package className="w-8 h-8 text-slate-400" />
              )}
            </div>
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-slate-700">
                Fotografía del Producto (URL o subir desde tu equipo)
              </label>
              <input
                type="text"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                placeholder="https://... o sube una imagen abajo"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#0752CE]"
              />
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Subir Foto Local</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
                {image && (
                  <button
                    type="button"
                    onClick={() => setImage('')}
                    className="px-2.5 py-1.5 text-xs text-slate-500 hover:text-red-600"
                  >
                    Quitar imagen
                  </button>
                )}
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-700">
                Especificaciones Técnicas (Se muestran nítidas en la ficha y el PDF)
              </label>
              <button
                type="button"
                onClick={() => setSpecs([...specs, { label: '', value: '' }])}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0752CE] hover:underline"
              >
                <Plus className="w-3.5 h-3.5" /> Agregar especificación
              </button>
            </div>
            <div className="space-y-2">
              {specs.map((sp, index) => (
                <div key={index} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={sp.label}
                    onChange={(e) =>
                      setSpecs(
                        specs.map((item, idx) =>
                          idx === index ? { ...item, label: e.target.value } : item
                        )
                      )
                    }
                    placeholder="Atributo (ej. Potencia, Longitud)"
                    className="w-2/5 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    value={sp.value}
                    onChange={(e) =>
                      setSpecs(
                        specs.map((item, idx) =>
                          idx === index ? { ...item, value: e.target.value } : item
                        )
                      )
                    }
                    placeholder="Valor (ej. 100W GaN, 2 metros)"
                    className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => setSpecs(specs.filter((_, idx) => idx !== index))}
                    aria-label="Eliminar especificación"
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Slug o URL de destino en Tienda
            </label>
            <input
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="Se genera automáticamente si lo dejas en blanco"
              className="w-full px-3.5 py-2 text-xs font-mono border border-slate-300 rounded-lg text-slate-600"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
            {!isNew && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(product.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Eliminar Producto
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#0752CE] hover:bg-[#063E9B] rounded-lg transition-colors"
              >
                <Check className="w-4 h-4" />
                {isNew ? 'Crear Producto en Catálogo' : 'Guardar Modificaciones'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
