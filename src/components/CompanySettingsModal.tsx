import React, { useState, useEffect } from 'react';
import { Building2, Phone, Globe, Save, X } from 'lucide-react';
import {
  type Settings,
  type SharedCompanyConfig,
  extractSharedCompanyConfig,
  formatPhoneDisplay,
  parseWhatsappListInput,
} from '../lib/catalog';

type Props = {
  settings: Settings;
  onClose: () => void;
  onSave: (config: SharedCompanyConfig) => void;
};

export function CompanySettingsModal({ settings, onClose, onSave }: Props) {
  const initial = extractSharedCompanyConfig(settings);
  const [companyName, setCompanyName] = useState(initial.companyName);
  const [ruc, setRuc] = useState(initial.ruc);
  const [addressLine1, setAddressLine1] = useState(initial.addressLine1);
  const [website, setWebsite] = useState(initial.website);
  const [email, setEmail] = useState(initial.email);
  const [defaultSeller, setDefaultSeller] = useState(initial.defaultSeller);
  const [whatsappsText, setWhatsappsText] = useState(initial.whatsapps.join(', '));

  const parsedWhatsapps = parseWhatsappListInput(whatsappsText);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSave({
      companyName: companyName.trim() || 'TECRUTA',
      ruc: ruc.trim(),
      addressLine1: addressLine1.trim(),
      website: website.trim().replace(/^https?:\/\//i, '') || 'tecruta.com',
      email: email.trim(),
      whatsapps: parsedWhatsapps,
      defaultSeller: defaultSeller.trim(),
    });
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="company-settings-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#0752CE]/10 text-[#0752CE] flex items-center justify-center shrink-0 mt-0.5">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="company-settings-title"
                className="text-base font-extrabold text-slate-900"
              >
                Empresa y WhatsApp
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Configuración compartida para Estudio PDF / PNG y Nota de Venta.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar configuración de empresa"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          {/* Shared WhatsApp Section */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="shared-whatsapps-input"
                className="text-xs font-extrabold text-slate-900 inline-flex items-center gap-1.5"
              >
                <Phone className="w-3.5 h-3.5 text-[#0752CE]" />
                <span>Números de WhatsApp activos ({parsedWhatsapps.length})</span>
              </label>
              <span className="text-[11px] text-slate-500">
                Usados en PDF, PNG, QR y Nota de Venta
              </span>
            </div>
            <input
              id="shared-whatsapps-input"
              type="text"
              value={whatsappsText}
              onChange={(e) => setWhatsappsText(e.target.value)}
              placeholder="970855278, 919147293"
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0752CE]/30 focus:border-[#0752CE]"
            />
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
              <span>Separados por coma o barra (/). Vista previa:</span>
              <span className="font-mono font-bold text-slate-800">
                {parsedWhatsapps.length > 0
                  ? parsedWhatsapps.map((p) => formatPhoneDisplay(p)).join(' / ')
                  : 'Sin números configurados'}
              </span>
            </div>
          </div>

          {/* Company Identity Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">
                Razón Social / Nombre comercial
              </span>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="TECRUTA"
                className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0752CE]/30 focus:border-[#0752CE]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">RUC</span>
              <input
                type="text"
                value={ruc}
                onChange={(e) => setRuc(e.target.value)}
                placeholder="Ingresa tu RUC (opcional)"
                className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0752CE]/30 focus:border-[#0752CE]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1">
                <Globe className="w-3 h-3 text-slate-400" />
                <span>Sitio web (Portada PDF y Nota)</span>
              </span>
              <input
                type="text"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="tecruta.com"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0752CE]/30 focus:border-[#0752CE]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">
                Vendedor por defecto
              </span>
              <input
                type="text"
                value={defaultSeller}
                onChange={(e) => setDefaultSeller(e.target.value)}
                placeholder="Nombre del vendedor"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0752CE]/30 focus:border-[#0752CE]"
              />
            </label>

            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-semibold text-slate-700">
                Dirección de la tienda
              </span>
              <input
                type="text"
                value={addressLine1}
                onChange={(e) => setAddressLine1(e.target.value)}
                placeholder="Dirección fiscal o comercial (opcional)"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0752CE]/30 focus:border-[#0752CE]"
              />
            </label>

            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-semibold text-slate-700">
                Correo electrónico
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ventas@tecruta.com (opcional)"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0752CE]/30 focus:border-[#0752CE]"
              />
            </label>
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0752CE] hover:bg-[#063E9B] rounded-lg transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Guardar configuración compartida</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
