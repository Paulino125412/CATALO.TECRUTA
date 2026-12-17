import React, { useState, useEffect, useRef } from 'react';
import {
  Building2,
  Phone,
  Globe,
  Save,
  X,
  Plus,
  Trash2,
  Star,
  Upload,
  RotateCcw,
  Mail,
  MapPin,
  User,
  Wallet,
  Landmark,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  type Settings,
  type SharedCompanyConfig,
  extractSharedCompanyConfig,
  formatPhoneDisplay,
  parseWhatsappListInput,
  setPrimaryWhatsapp,
} from '../lib/catalog';
import { formatNoteDateDisplay, getLimaDateAndTime } from '../lib/salesNote';
import { TecrutaMonogram } from './SalesNoteDocument';

type Props = {
  settings: Settings;
  onClose: () => void;
  onSave: (config: SharedCompanyConfig) => void;
};

/**
 * Resizes an uploaded image file cleanly to a compact PNG data URL (max 420x160px)
 * so it persists smoothly in catalog settings and renders crisp on A4 preview and PDF.
 */
async function processUploadedLogoFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecciona un archivo de imagen válido (PNG, JPG o WEBP).');
  }
  if (file.size > 4 * 1024 * 1024) {
    throw new Error('El logotipo no debe superar los 4 MB.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });

  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const naturalW = img.naturalWidth || img.width;
        const naturalH = img.naturalHeight || img.height;
        if (!naturalW || !naturalH) {
          reject(new Error('La imagen seleccionada no tiene dimensiones válidas.'));
          return;
        }
        const maxW = 420;
        const maxH = 160;
        const ratio = Math.min(1, maxW / naturalW, maxH / naturalH);
        const w = Math.max(1, Math.round(naturalW * ratio));
        const h = Math.max(1, Math.round(naturalH * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo procesar la imagen del logotipo.'));
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        reject(new Error('No se pudo optimizar el logotipo.'));
      }
    };
    img.onerror = () => reject(new Error('No se pudo cargar la imagen del logotipo.'));
    img.src = rawDataUrl;
  });
}

export function CompanySettingsModal({ settings, onClose, onSave }: Props) {
  const initial = extractSharedCompanyConfig(settings);
  const [companyName, setCompanyName] = useState(initial.companyName);
  const [tagline, setTagline] = useState(initial.tagline ?? '');
  const [ruc, setRuc] = useState(initial.ruc);
  const [addressLine1, setAddressLine1] = useState(initial.addressLine1);
  const [website, setWebsite] = useState(initial.website);
  const [email, setEmail] = useState(initial.email);
  const [defaultSeller, setDefaultSeller] = useState(initial.defaultSeller);
  const [logo, setLogo] = useState(initial.logo || '');
  const [whatsapps, setWhatsapps] = useState<string[]>(initial.whatsapps);
  const [yapePlin, setYapePlin] = useState(initial.yapePlin || '');
  const [bankAccounts, setBankAccounts] = useState(initial.bankAccounts || '');
  const [warrantyText, setWarrantyText] = useState(initial.warrantyText || '');
  const [showOptionalPaymentSection, setShowOptionalPaymentSection] = useState(
    Boolean(
      (initial.yapePlin || '').trim() ||
        (initial.bankAccounts || '').trim() ||
        (initial.warrantyText || '').trim()
    )
  );
  const [newWhatsappInput, setNewWhatsappInput] = useState('');
  const [whatsappError, setWhatsappError] = useState('');
  const [logoError, setLogoError] = useState('');
  const [logoProcessing, setLogoProcessing] = useState(false);

  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  function handleAddWhatsapp() {
    const parsed = parseWhatsappListInput(newWhatsappInput);
    if (parsed.length === 0) {
      setWhatsappError('Ingresa un número válido de al menos 8 dígitos (ej. 970855278).');
      return;
    }
    setWhatsappError('');
    setWhatsapps((prev) => {
      const merged = [...prev];
      for (const phone of parsed) {
        if (!merged.includes(phone)) merged.push(phone);
      }
      return merged;
    });
    setNewWhatsappInput('');
  }

  function handleSetPrimaryWhatsapp(index: number) {
    setWhatsapps((prev) => setPrimaryWhatsapp(prev, index));
  }

  function handleRemoveWhatsapp(index: number) {
    setWhatsapps((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleLogoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoError('');
    setLogoProcessing(true);
    try {
      const processed = await processUploadedLogoFile(file);
      setLogo(processed);
    } catch (err) {
      setLogoError((err as Error).message || 'No se pudo cargar el logotipo.');
    } finally {
      setLogoProcessing(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const pendingInput = parseWhatsappListInput(newWhatsappInput);
    const finalWhatsapps = [...whatsapps];
    for (const phone of pendingInput) {
      if (!finalWhatsapps.includes(phone)) finalWhatsapps.push(phone);
    }

    onSave({
      companyName: companyName.trim() || 'TECRUTA',
      tagline: tagline.trim(),
      ruc: ruc.trim(),
      addressLine1: addressLine1.trim(),
      website: website.trim().replace(/^https?:\/\//i, ''),
      email: email.trim(),
      whatsapps: finalWhatsapps,
      defaultSeller: defaultSeller.trim(),
      logo,
      yapePlin: yapePlin.trim(),
      bankAccounts: bankAccounts.trim(),
      warrantyText: warrantyText.trim(),
    });
  }

  // Live preview values (strictly hiding any empty optional field)
  const previewName = companyName.trim() || 'TECRUTA';
  const previewTagline = tagline.trim();
  const previewRuc = ruc.trim();
  const previewAddress = addressLine1.trim();
  const previewPhones = whatsapps.map((p) => formatPhoneDisplay(p)).filter(Boolean).join(' / ');
  const previewEmail = email.trim().toLowerCase();
  const previewWebsite = website.trim().replace(/^https?:\/\//i, '').toLowerCase();
  const previewWebEmailLine = [previewWebsite, previewEmail].filter(Boolean).join('  ·  ');
  const previewDate = formatNoteDateDisplay(getLimaDateAndTime().dueDate);
  const optionalFilledCount = [yapePlin, bankAccounts, warrantyText].filter(
    (v) => v.trim().length > 0
  ).length;

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-[#2B2B2B]/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="company-settings-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white text-[#2B2B2B] rounded-t-2xl sm:rounded-2xl border border-[#DDDDDD] shadow-[0_24px_60px_rgba(43,43,43,0.22)] w-full max-w-2xl max-h-[94dvh] sm:max-h-[90vh] flex flex-col overflow-hidden">
        {/* Mobile Sheet Grab Indicator */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-white shrink-0">
          <span aria-hidden="true" className="w-10 h-1 rounded-full bg-[#DDDDDD]" />
        </div>

        {/* Modal Header */}
        <header className="flex items-start justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#DDDDDD] bg-white shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#F3F3F3] border border-[#DDDDDD] text-[#2B2B2B] flex items-center justify-center shrink-0 mt-0.5">
              <Building2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="company-settings-title"
                className="text-base font-display font-bold tracking-tight text-[#2B2B2B] leading-tight"
              >
                Datos de Empresa
              </h2>
              <p className="text-xs text-[#6B6B6B] mt-0.5">
                Un solo lugar para tus datos. Lo que dejes vacío no aparecerá en la nota.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar datos de empresa"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#6B6B6B] hover:text-[#2B2B2B] hover:bg-[#F3F3F3] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Scrollable Mobile-Friendly Form */}
        <form onSubmit={handleSubmit} className="flex flex-col min-h-0 flex-1">
          <div className="overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4 bg-[#F3F3F3]">
            {/* LIVE HEADER PREVIEW OF THE SALES NOTE */}
            <section
              aria-label="Vista previa de cabecera de nota"
              data-testid="company-header-live-preview"
              className="bg-white border border-[#DDDDDD] rounded-xl p-3.5 sm:p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#6B6B6B]">
                  Vista previa en vivo · Cabecera de Nota de Venta
                </span>
                <span className="text-[11px] text-[#6B6B6B]">
                  Vacío = oculto
                </span>
              </div>

              <div className="border border-[#DDDDDD] rounded-lg p-3.5 sm:p-4 bg-white">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3.5">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    {logo ? (
                      <div className="shrink-0 h-12 max-w-[128px] flex items-center justify-start">
                        <img
                          src={logo}
                          alt={`Logotipo ${previewName}`}
                          className="max-h-12 max-w-[128px] w-auto object-contain grayscale brightness-[1.14] contrast-[0.9]"
                        />
                      </div>
                    ) : (
                      <TecrutaMonogram className="w-11 h-11 shrink-0" />
                    )}

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm sm:text-base font-bold tracking-tight text-[#2B2B2B] uppercase leading-tight break-words">
                        {previewName}
                      </p>
                      {previewTagline && (
                        <p className="text-[11px] font-medium text-[#6B6B6B] leading-snug break-words">
                          {previewTagline}
                        </p>
                      )}
                      {previewRuc && (
                        <p className="text-[11px] font-semibold font-mono tabular-nums text-[#2B2B2B]">
                          RUC {previewRuc}
                        </p>
                      )}
                      {previewAddress && (
                        <p className="text-[11px] text-[#6B6B6B] leading-snug break-words">
                          {previewAddress}
                        </p>
                      )}
                      {previewWebEmailLine && (
                        <p className="text-[11px] text-[#6B6B6B] leading-snug break-words">
                          {previewWebEmailLine}
                        </p>
                      )}
                      {previewPhones && (
                        <p className="text-[11px] font-mono tabular-nums text-[#6B6B6B] leading-snug break-words">
                          {previewPhones}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Soft Charcoal Number & Date Box */}
                  <div className="shrink-0 sm:w-[168px] border border-[#DDDDDD] rounded overflow-hidden bg-white">
                    <div className="bg-[#F3F3F3] border-b border-[#DDDDDD] py-1 px-2.5 text-center">
                      <p className="text-[9.5px] font-bold tracking-[0.14em] uppercase text-[#2B2B2B]">
                        NOTA DE VENTA
                      </p>
                    </div>
                    <div className="py-2 px-2.5 text-center space-y-0.5">
                      <p className="text-xs font-bold font-mono tabular-nums text-[#2B2B2B]">
                        NV01-00000001
                      </p>
                      <p className="text-[10px] font-mono tabular-nums text-[#6B6B6B]">
                        Fecha: {previewDate}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* SECTION 1: IDENTIDAD Y LOGO */}
            <section className="bg-white border border-[#DDDDDD] rounded-xl p-4 space-y-4">
              <div className="pb-2.5 border-b border-[#DDDDDD]">
                <h3 className="text-xs font-bold text-[#2B2B2B]">
                  1. Identidad y logotipo
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                <label className="sm:col-span-7 block space-y-1.5">
                  <span className="text-xs font-semibold text-[#6B6B6B]">
                    Nombre comercial / Razón social
                  </span>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="TECRUTA"
                    className="w-full h-11 sm:h-10 px-3 text-sm sm:text-xs font-medium text-[#2B2B2B] bg-[#F3F3F3]/70 border border-[#DDDDDD] rounded-lg placeholder:text-[#6B6B6B]/60 focus:bg-white focus:outline-none focus:border-[#2B2B2B] transition-colors"
                  />
                </label>

                <label className="sm:col-span-5 block space-y-1.5">
                  <span className="text-xs font-semibold text-[#6B6B6B]">
                    RUC <span className="font-normal">(opcional)</span>
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={ruc}
                    onChange={(e) => setRuc(e.target.value)}
                    placeholder="20XXXXXXXXX"
                    className="w-full h-11 sm:h-10 px-3 text-sm sm:text-xs font-mono tabular-nums text-[#2B2B2B] bg-[#F3F3F3]/70 border border-[#DDDDDD] rounded-lg placeholder:text-[#6B6B6B]/60 focus:bg-white focus:outline-none focus:border-[#2B2B2B] transition-colors"
                  />
                </label>

                <label className="sm:col-span-12 block space-y-1.5">
                  <span className="text-xs font-semibold text-[#6B6B6B]">
                    Frase o descripción corta <span className="font-normal">(debajo del nombre · opcional)</span>
                  </span>
                  <input
                    type="text"
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    maxLength={120}
                    placeholder="Ej. Venta de productos tecnológicos"
                    className="w-full h-11 sm:h-10 px-3 text-sm sm:text-xs text-[#2B2B2B] bg-[#F3F3F3]/70 border border-[#DDDDDD] rounded-lg placeholder:text-[#6B6B6B]/60 focus:bg-white focus:outline-none focus:border-[#2B2B2B] transition-colors"
                  />
                </label>
              </div>

              {/* Logo Upload */}
              <div className="pt-3 border-t border-[#DDDDDD]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-16 h-12 rounded-lg bg-[#F3F3F3] border border-[#DDDDDD] flex items-center justify-center p-1.5 shrink-0 overflow-hidden">
                      {logo ? (
                        <img
                          src={logo}
                          alt="Vista previa del logotipo"
                          className="max-h-full max-w-full object-contain grayscale brightness-[1.14] contrast-[0.9]"
                        />
                      ) : (
                        <TecrutaMonogram className="w-8 h-8" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#2B2B2B]">
                        Logotipo
                      </p>
                      <p className="text-[11px] text-[#6B6B6B] mt-0.5">
                        {logo
                          ? 'Logo propio activo en gris carbón.'
                          : 'Emblema TECRUTA en gris carbón por defecto.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      aria-label="Subir logotipo de la empresa"
                      className="hidden"
                      onChange={(e) => void handleLogoFileChange(e)}
                    />
                    <button
                      type="button"
                      disabled={logoProcessing}
                      onClick={() => logoInputRef.current?.click()}
                      className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-3.5 text-xs font-semibold text-[#2B2B2B] bg-white border border-[#DDDDDD] hover:border-[#2B2B2B] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#6B6B6B]" />
                      <span>{logoProcessing ? 'Procesando…' : logo ? 'Cambiar logo' : 'Subir logo'}</span>
                    </button>

                    {logo && (
                      <button
                        type="button"
                        onClick={() => {
                          setLogo('');
                          setLogoError('');
                        }}
                        title="Restaurar emblema TECRUTA predeterminado"
                        className="inline-flex items-center justify-center gap-1 h-10 sm:h-9 px-3 text-xs font-semibold text-[#6B6B6B] bg-[#F3F3F3] border border-[#DDDDDD] hover:border-[#2B2B2B] hover:text-[#2B2B2B] rounded-lg transition-colors whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Quitar</span>
                      </button>
                    )}
                  </div>
                </div>
                {logoError && (
                  <p role="alert" className="text-xs font-medium text-[#2B2B2B] mt-2">
                    {logoError}
                  </p>
                )}
              </div>
            </section>

            {/* SECTION 2: CONTACTO, DIRECCIÓN Y VENDEDOR */}
            <section className="bg-white border border-[#DDDDDD] rounded-xl p-4 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#DDDDDD]">
                <h3 className="text-xs font-bold text-[#2B2B2B]">
                  2. Contacto, ubicación y vendedor
                </h3>
                <span className="text-[11px] font-mono text-[#6B6B6B]">
                  {whatsapps.length} WhatsApp
                </span>
              </div>

              {/* WhatsApp Numbers Manager */}
              <div className="space-y-2.5">
                <label
                  htmlFor="company-whatsapp-add"
                  className="text-xs font-semibold text-[#6B6B6B] inline-flex items-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5 text-[#6B6B6B]" />
                  <span>Números de WhatsApp (el principal genera el QR al pie)</span>
                </label>

                <div className="flex items-center gap-2">
                  <input
                    id="company-whatsapp-add"
                    type="tel"
                    inputMode="tel"
                    value={newWhatsappInput}
                    onChange={(e) => {
                      setNewWhatsappInput(e.target.value);
                      if (whatsappError) setWhatsappError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddWhatsapp();
                      }
                    }}
                    placeholder="Ej. 970855278"
                    className="flex-1 h-11 sm:h-10 px-3 text-sm sm:text-xs font-mono text-[#2B2B2B] bg-[#F3F3F3]/70 border border-[#DDDDDD] rounded-lg placeholder:text-[#6B6B6B]/60 focus:bg-white focus:outline-none focus:border-[#2B2B2B] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={handleAddWhatsapp}
                    className="inline-flex items-center justify-center gap-1.5 h-11 sm:h-10 px-4 text-xs font-semibold text-white bg-[#2B2B2B] hover:bg-[#404040] rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar</span>
                  </button>
                </div>

                {whatsappError && (
                  <p role="alert" className="text-xs font-medium text-[#2B2B2B]">
                    {whatsappError}
                  </p>
                )}

                {whatsapps.length === 0 ? (
                  <p className="px-3.5 py-2.5 bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-xs text-[#6B6B6B]">
                    Sin WhatsApp configurado (no se mostrará teléfono ni QR en la nota).
                  </p>
                ) : (
                  <ul
                    aria-label="Lista de números de WhatsApp configurados"
                    className="divide-y divide-[#DDDDDD] border border-[#DDDDDD] rounded-lg overflow-hidden bg-white"
                  >
                    {whatsapps.map((phone, idx) => {
                      const isPrimary = idx === 0;
                      return (
                        <li
                          key={phone}
                          className={`px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                            isPrimary ? 'bg-[#F3F3F3]/70' : 'bg-white'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono tabular-nums text-sm sm:text-xs font-bold text-[#2B2B2B]">
                              {formatPhoneDisplay(phone)}
                            </span>
                            {isPrimary && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-white border border-[#DDDDDD] text-[#2B2B2B] rounded">
                                <Star className="w-2.5 h-2.5 fill-current" />
                                <span>Principal</span>
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {!isPrimary && (
                              <button
                                type="button"
                                onClick={() => handleSetPrimaryWhatsapp(idx)}
                                className="h-9 sm:h-7 px-2.5 text-[11px] font-semibold text-[#2B2B2B] bg-white border border-[#DDDDDD] hover:border-[#2B2B2B] rounded-md transition-colors whitespace-nowrap"
                              >
                                Principal
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveWhatsapp(idx)}
                              aria-label={`Quitar WhatsApp ${formatPhoneDisplay(phone)}`}
                              className="min-w-[36px] min-h-[36px] sm:min-w-[30px] sm:min-h-[30px] flex items-center justify-center text-[#6B6B6B] hover:text-[#2B2B2B] hover:bg-[#F3F3F3] rounded-md transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-[#DDDDDD]">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#6B6B6B] inline-flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" />
                    <span>Correo electrónico</span>
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ventas@tecruta.com (opcional)"
                    className="w-full h-11 sm:h-10 px-3 text-sm sm:text-xs text-[#2B2B2B] bg-[#F3F3F3]/70 border border-[#DDDDDD] rounded-lg placeholder:text-[#6B6B6B]/60 focus:bg-white focus:outline-none focus:border-[#2B2B2B] transition-colors"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#6B6B6B] inline-flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5" />
                    <span>Página web</span>
                  </span>
                  <input
                    type="text"
                    inputMode="url"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="tecruta.com (opcional)"
                    className="w-full h-11 sm:h-10 px-3 text-sm sm:text-xs font-mono text-[#2B2B2B] bg-[#F3F3F3]/70 border border-[#DDDDDD] rounded-lg placeholder:text-[#6B6B6B]/60 focus:bg-white focus:outline-none focus:border-[#2B2B2B] transition-colors"
                  />
                </label>

                <label className="sm:col-span-2 block space-y-1.5">
                  <span className="text-xs font-semibold text-[#6B6B6B] inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Dirección</span>
                  </span>
                  <input
                    type="text"
                    value={addressLine1}
                    onChange={(e) => setAddressLine1(e.target.value)}
                    placeholder="Ej. Lima, Perú (opcional)"
                    className="w-full h-11 sm:h-10 px-3 text-sm sm:text-xs text-[#2B2B2B] bg-[#F3F3F3]/70 border border-[#DDDDDD] rounded-lg placeholder:text-[#6B6B6B]/60 focus:bg-white focus:outline-none focus:border-[#2B2B2B] transition-colors"
                  />
                </label>

                <label className="sm:col-span-2 block space-y-1.5">
                  <span className="text-xs font-semibold text-[#6B6B6B] inline-flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" />
                    <span>Vendedor por defecto</span>
                  </span>
                  <input
                    type="text"
                    value={defaultSeller}
                    onChange={(e) => setDefaultSeller(e.target.value)}
                    placeholder="Nombre que aparece por defecto en nuevas notas (opcional)"
                    className="w-full h-11 sm:h-10 px-3 text-sm sm:text-xs text-[#2B2B2B] bg-[#F3F3F3]/70 border border-[#DDDDDD] rounded-lg placeholder:text-[#6B6B6B]/60 focus:bg-white focus:outline-none focus:border-[#2B2B2B] transition-colors"
                  />
                </label>
              </div>
            </section>

            {/* SECTION 3 (OPTIONAL COLLAPSIBLE): YAPE/PLIN, CUENTAS BANCARIAS Y GARANTÍA */}
            <section className="bg-white border border-[#DDDDDD] rounded-xl overflow-hidden">
              <button
                type="button"
                aria-expanded={showOptionalPaymentSection}
                onClick={() => setShowOptionalPaymentSection((v) => !v)}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F3F3F3]/60 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#2B2B2B]">
                    3. Yape/Plin, cuentas bancarias y garantía <span className="font-normal text-[#6B6B6B]">(opcional)</span>
                  </p>
                  <p className="text-[11px] text-[#6B6B6B] mt-0.5">
                    {optionalFilledCount > 0
                      ? `${optionalFilledCount} ${optionalFilledCount === 1 ? 'campo configurado' : 'campos configurados'} · Cuentas solo salen si hay saldo pendiente.`
                      : 'Se muestran en "Cómo pagar" (solo con saldo pendiente) y al pie de la nota.'}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2B2B2B] shrink-0">
                  <span>{showOptionalPaymentSection ? 'Ocultar' : 'Editar'}</span>
                  {showOptionalPaymentSection ? (
                    <ChevronUp className="w-4 h-4 text-[#6B6B6B]" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#6B6B6B]" />
                  )}
                </span>
              </button>

              {showOptionalPaymentSection && (
                <div className="px-4 pb-4 pt-3 border-t border-[#DDDDDD] space-y-3.5">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#6B6B6B] inline-flex items-center gap-1.5">
                      <Wallet className="w-3.5 h-3.5" />
                      <span>Yape / Plin</span>
                    </span>
                    <textarea
                      rows={2}
                      value={yapePlin}
                      onChange={(e) => setYapePlin(e.target.value)}
                      placeholder="Ej. Yape / Plin: 970 855 278 (Titular: TecRuta)"
                      className="w-full px-3 py-2.5 text-sm sm:text-xs text-[#2B2B2B] bg-[#F3F3F3]/70 border border-[#DDDDDD] rounded-lg placeholder:text-[#6B6B6B]/60 focus:bg-white focus:outline-none focus:border-[#2B2B2B] transition-colors"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#6B6B6B] inline-flex items-center gap-1.5">
                      <Landmark className="w-3.5 h-3.5" />
                      <span>Cuentas bancarias</span>
                    </span>
                    <textarea
                      rows={3}
                      value={bankAccounts}
                      onChange={(e) => setBankAccounts(e.target.value)}
                      placeholder={'Ej. BCP Soles: 191-XXXXXXXX-0-XX\nCCI: 002191XXXXXXXXXXXXXX'}
                      className="w-full px-3 py-2.5 text-sm sm:text-xs font-mono text-[#2B2B2B] bg-[#F3F3F3]/70 border border-[#DDDDDD] rounded-lg placeholder:text-[#6B6B6B]/60 focus:bg-white focus:outline-none focus:border-[#2B2B2B] transition-colors"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#6B6B6B] inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Garantía o condiciones (pie de la nota)</span>
                    </span>
                    <textarea
                      rows={2}
                      value={warrantyText}
                      onChange={(e) => setWarrantyText(e.target.value)}
                      placeholder="Ej. Garantía por fallas de fábrica. Conservar esta nota para soporte o cambios."
                      className="w-full px-3 py-2.5 text-sm sm:text-xs text-[#2B2B2B] bg-[#F3F3F3]/70 border border-[#DDDDDD] rounded-lg placeholder:text-[#6B6B6B]/60 focus:bg-white focus:outline-none focus:border-[#2B2B2B] transition-colors"
                    />
                  </label>
                </div>
              )}
            </section>

            <p className="text-[11px] text-[#6B6B6B] px-1">
              Los cambios se aplican a nuevas notas. Las notas guardadas anteriormente conservan sus datos originales.
            </p>
          </div>

          {/* Sticky Mobile-Friendly Footer */}
          <footer className="px-4 sm:px-6 py-3.5 border-t border-[#DDDDDD] bg-white flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none h-11 sm:h-9 px-4 text-xs font-semibold text-[#2B2B2B] bg-white border border-[#DDDDDD] hover:border-[#2B2B2B] rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex-[1.5] sm:flex-none inline-flex items-center justify-center gap-1.5 h-11 sm:h-9 px-5 text-xs font-semibold text-white bg-[#2B2B2B] hover:bg-[#404040] rounded-lg transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Guardar datos</span>
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
