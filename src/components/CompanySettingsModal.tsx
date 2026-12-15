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
  FileText,
  Mail,
  MapPin,
  User,
} from 'lucide-react';
import {
  type Settings,
  type SharedCompanyConfig,
  extractSharedCompanyConfig,
  formatPhoneDisplay,
  parseWhatsappListInput,
  setPrimaryWhatsapp,
} from '../lib/catalog';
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
  const [ruc, setRuc] = useState(initial.ruc);
  const [addressLine1, setAddressLine1] = useState(initial.addressLine1);
  const [website, setWebsite] = useState(initial.website);
  const [email, setEmail] = useState(initial.email);
  const [defaultSeller, setDefaultSeller] = useState(initial.defaultSeller);
  const [logo, setLogo] = useState(initial.logo || '');
  const [whatsapps, setWhatsapps] = useState<string[]>(initial.whatsapps);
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
      ruc: ruc.trim(),
      addressLine1: addressLine1.trim(),
      website: website.trim().replace(/^https?:\/\//i, '') || 'tecruta.com',
      email: email.trim(),
      whatsapps: finalWhatsapps,
      defaultSeller: defaultSeller.trim(),
      logo,
    });
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-[#111111]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="company-settings-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white text-[#111111] rounded-2xl border border-[#E5E5E5] shadow-[0_24px_60px_rgba(17,17,17,0.22)] w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <header className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#E5E5E5] bg-white shrink-0">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#111111] text-white flex items-center justify-center shrink-0 mt-0.5">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="company-settings-title"
                className="text-base font-display font-bold tracking-tight text-[#111111]"
              >
                Configuración de empresa y WhatsApp
              </h2>
              <p className="text-xs text-[#404040] mt-0.5">
                Perfil corporativo compartido para Nota de Venta y Estudio PDF / PNG.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar configuración de empresa"
            className="p-1.5 rounded-lg text-[#404040] hover:text-[#111111] hover:bg-[#F5F5F5] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Scrollable Organized Sections */}
        <form onSubmit={handleSubmit} className="flex flex-col min-h-0 flex-1">
          <div className="overflow-y-auto px-6 py-5 space-y-5 bg-[#F5F5F5]">
            {/* SECTION 1: IDENTIDAD EMPRESARIAL */}
            <section className="bg-white border border-[#E5E5E5] rounded-xl p-4 space-y-4">
              <div className="flex items-center gap-2 pb-2.5 border-b border-[#E5E5E5]">
                <span className="w-5 h-5 rounded bg-[#111111] text-white font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                  01
                </span>
                <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[#111111]">
                  Identidad empresarial
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                <label className="sm:col-span-7 block space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#404040]">
                    Razón social / Nombre comercial
                  </span>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="TECRUTA"
                    className="w-full h-9 px-3 text-xs font-medium text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg placeholder:text-[#404040]/50 focus:bg-white focus:outline-none focus:border-[#111111] transition-colors"
                  />
                </label>

                <label className="sm:col-span-5 block space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#404040]">
                    RUC
                  </span>
                  <input
                    type="text"
                    value={ruc}
                    onChange={(e) => setRuc(e.target.value)}
                    placeholder="20XXXXXXXXX (opcional)"
                    className="w-full h-9 px-3 text-xs font-mono tabular-nums text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg placeholder:text-[#404040]/50 focus:bg-white focus:outline-none focus:border-[#111111] transition-colors"
                  />
                </label>
              </div>

              {/* Logo Upload & Monochrome Preview */}
              <div className="pt-3 border-t border-[#E5E5E5]">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-16 h-12 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center p-1.5 shrink-0 overflow-hidden">
                      {logo ? (
                        <img
                          src={logo}
                          alt="Vista previa del logotipo"
                          className="max-h-full max-w-full object-contain grayscale contrast-125"
                        />
                      ) : (
                        <TecrutaMonogram className="w-8 h-8" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#111111]">
                        Logotipo para documentos
                      </p>
                      <p className="text-[11px] text-[#404040] mt-0.5">
                        {logo
                          ? 'Logotipo personalizado activo (se adapta a blanco y negro en la Nota A4).'
                          : 'Usando emblema monocromático TECRUTA predeterminado.'}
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
                      className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-semibold text-[#111111] bg-white border border-[#E5E5E5] hover:border-[#111111] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#404040]" />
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
                        className="inline-flex items-center gap-1 h-8 px-2.5 text-xs font-semibold text-[#404040] bg-[#F5F5F5] border border-[#E5E5E5] hover:border-[#111111] hover:text-[#111111] rounded-lg transition-colors whitespace-nowrap"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Restaurar</span>
                      </button>
                    )}
                  </div>
                </div>
                {logoError && (
                  <p role="alert" className="text-[11px] font-medium text-[#111111] mt-2">
                    {logoError}
                  </p>
                )}
              </div>
            </section>

            {/* SECTION 2: CONTACTO (WhatsApp Numbers + Email) */}
            <section className="bg-white border border-[#E5E5E5] rounded-xl p-4 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E5E5E5]">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded bg-[#111111] text-white font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                    02
                  </span>
                  <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[#111111]">
                    Contacto
                  </h3>
                </div>
                <span className="text-[11px] font-mono text-[#404040]">
                  {whatsapps.length} {whatsapps.length === 1 ? 'número activo' : 'números activos'}
                </span>
              </div>

              {/* Interactive WhatsApp Numbers Manager */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="company-whatsapp-add"
                    className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#404040] inline-flex items-center gap-1.5"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#111111]" />
                    <span>Números de WhatsApp</span>
                  </label>
                  <span className="text-[11px] text-[#404040]">
                    El número principal aparece primero en PDF, QR y Nota de Venta
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    id="company-whatsapp-add"
                    type="text"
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
                    placeholder="Agregar número (ej. 970855278)…"
                    className="flex-1 h-9 px-3 text-xs font-mono text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg placeholder:text-[#404040]/50 focus:bg-white focus:outline-none focus:border-[#111111] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={handleAddWhatsapp}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-white bg-[#111111] hover:bg-[#404040] rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar</span>
                  </button>
                </div>

                {whatsappError && (
                  <p role="alert" className="text-[11px] font-medium text-[#111111]">
                    {whatsappError}
                  </p>
                )}

                {whatsapps.length === 0 ? (
                  <div className="px-3.5 py-3 bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg text-xs text-[#404040]">
                    No hay números de WhatsApp configurados. Agrega al menos uno arriba.
                  </div>
                ) : (
                  <ul
                    aria-label="Lista de números de WhatsApp configurados"
                    className="divide-y divide-[#E5E5E5] border border-[#E5E5E5] rounded-lg overflow-hidden bg-white"
                  >
                    {whatsapps.map((phone, idx) => {
                      const isPrimary = idx === 0;
                      return (
                        <li
                          key={phone}
                          className={`px-3.5 py-2.5 flex items-center justify-between gap-3 ${
                            isPrimary ? 'bg-[#F5F5F5]' : 'bg-white'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Phone className="w-3.5 h-3.5 text-[#404040] shrink-0" />
                            <span className="font-mono tabular-nums text-xs font-bold text-[#111111]">
                              {formatPhoneDisplay(phone)}
                            </span>
                            {isPrimary && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-[#111111] text-white rounded">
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
                                className="px-2.5 py-1 text-[11px] font-semibold text-[#111111] bg-white border border-[#E5E5E5] hover:border-[#111111] rounded-md transition-colors whitespace-nowrap"
                              >
                                Hacer principal
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveWhatsapp(idx)}
                              aria-label={`Quitar WhatsApp ${formatPhoneDisplay(phone)}`}
                              className="p-1.5 text-[#404040] hover:text-[#111111] hover:bg-[#E5E5E5]/60 rounded-md transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}

                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#404040] pt-0.5">
                  <span>Línea de contacto en documentos:</span>
                  <span className="font-mono font-semibold text-[#111111]">
                    {whatsapps.length > 0
                      ? whatsapps.map((p) => formatPhoneDisplay(p)).join(' / ')
                      : 'Sin números'}
                  </span>
                </div>
              </div>

              {/* Email */}
              <label className="block space-y-1 pt-2 border-t border-[#E5E5E5]">
                <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#404040] inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#111111]" />
                  <span>Correo electrónico</span>
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ventas@tecruta.com (opcional)"
                  className="w-full h-9 px-3 text-xs text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg placeholder:text-[#404040]/50 focus:bg-white focus:outline-none focus:border-[#111111] transition-colors"
                />
              </label>
            </section>

            {/* SECTION 3: INFORMACIÓN COMERCIAL */}
            <section className="bg-white border border-[#E5E5E5] rounded-xl p-4 space-y-3.5">
              <div className="flex items-center gap-2 pb-2.5 border-b border-[#E5E5E5]">
                <span className="w-5 h-5 rounded bg-[#111111] text-white font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                  03
                </span>
                <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[#111111]">
                  Información comercial
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                <label className="sm:col-span-7 block space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#404040] inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#111111]" />
                    <span>Dirección fiscal o comercial</span>
                  </span>
                  <input
                    type="text"
                    value={addressLine1}
                    onChange={(e) => setAddressLine1(e.target.value)}
                    placeholder="Ej. Av. Principal 123, Lima (opcional)"
                    className="w-full h-9 px-3 text-xs text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg placeholder:text-[#404040]/50 focus:bg-white focus:outline-none focus:border-[#111111] transition-colors"
                  />
                </label>

                <label className="sm:col-span-5 block space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#404040] inline-flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#111111]" />
                    <span>Página web</span>
                  </span>
                  <input
                    type="text"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="tecruta.com"
                    className="w-full h-9 px-3 text-xs font-mono text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg placeholder:text-[#404040]/50 focus:bg-white focus:outline-none focus:border-[#111111] transition-colors"
                  />
                </label>
              </div>
            </section>

            {/* SECTION 4: PERSONALIZACIÓN DE DOCUMENTOS */}
            <section className="bg-white border border-[#E5E5E5] rounded-xl p-4 space-y-3.5">
              <div className="flex items-center gap-2 pb-2.5 border-b border-[#E5E5E5]">
                <span className="w-5 h-5 rounded bg-[#111111] text-white font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                  04
                </span>
                <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[#111111]">
                  Personalización de documentos
                </h3>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#404040] inline-flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#111111]" />
                  <span>Vendedor predeterminado</span>
                </span>
                <input
                  type="text"
                  value={defaultSeller}
                  onChange={(e) => setDefaultSeller(e.target.value)}
                  placeholder="Se completa automáticamente al crear nuevas notas"
                  className="w-full h-9 px-3 text-xs text-[#111111] bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg placeholder:text-[#404040]/50 focus:bg-white focus:outline-none focus:border-[#111111] transition-colors"
                />
              </label>

              <div className="flex items-start gap-2.5 px-3 py-2.5 bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg text-[11px] text-[#404040]">
                <FileText className="w-3.5 h-3.5 text-[#111111] shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Los cambios se sincronizan en el catálogo PDF / PNG y se aplican a nuevas Notas
                  de Venta. <strong className="text-[#111111]">Las notas guardadas anteriormente conservan intactos sus datos históricos.</strong>
                </p>
              </div>
            </section>
          </div>

          {/* Sticky Monochrome Footer */}
          <footer className="px-6 py-3.5 border-t border-[#E5E5E5] bg-white flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 text-xs font-semibold text-[#111111] bg-white border border-[#E5E5E5] hover:border-[#111111] rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 h-9 px-5 text-xs font-semibold text-white bg-[#111111] hover:bg-[#404040] rounded-lg transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Guardar configuración</span>
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
