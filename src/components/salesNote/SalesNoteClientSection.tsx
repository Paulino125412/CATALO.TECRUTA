import React from 'react';
import { ChevronDown, ChevronUp, UserCheck } from 'lucide-react';
import {
  type RecentClientSuggestion,
  type SaleNoteClient,
  type SaleNoteDocumentData,
} from '../../lib/salesNote';
import { SmartNumberInput } from './SmartNumberInput';

export type SalesNoteClientSectionProps = {
  series: string;
  correlative: number;
  client: SaleNoteClient;
  seller: string;
  issueDateTime: string;
  dueDate: string;
  clientSuggestions: RecentClientSuggestion[];
  clientDropdownOpen: boolean;
  clientMoreOpen: boolean;
  extraClientFilledCount: number;
  clientContainerRef: React.RefObject<HTMLDivElement | null>;
  onClientDropdownOpenChange: (open: boolean) => void;
  onToggleClientMore: () => void;
  onApplyClientSuggestion: (suggestion: RecentClientSuggestion) => void;
  onUpdateClient: (patch: Partial<SaleNoteClient>) => void;
  onUpdateNoteMeta: (
    patch: Partial<
      Pick<SaleNoteDocumentData, 'series' | 'correlative' | 'seller' | 'issueDateTime' | 'dueDate'>
    >
  ) => void;
};

export function SalesNoteClientSection({
  series,
  correlative,
  client,
  seller,
  issueDateTime,
  dueDate,
  clientSuggestions,
  clientDropdownOpen,
  clientMoreOpen,
  extraClientFilledCount,
  clientContainerRef,
  onClientDropdownOpenChange,
  onToggleClientMore,
  onApplyClientSuggestion,
  onUpdateClient,
  onUpdateNoteMeta,
}: SalesNoteClientSectionProps) {
  return (
    <section
      aria-label="2. Cliente"
      className="bg-white border border-[#DDDDDD] rounded-xl p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-6 h-6 rounded-md bg-[#2B2B2B] text-white text-xs font-mono font-bold flex items-center justify-center shrink-0">
            2
          </span>
          <h2 className="text-sm font-bold text-[#2B2B2B]">Cliente</h2>
        </div>

        <button
          type="button"
          onClick={() => onUpdateClient({ name: 'CLIENTES VARIOS' })}
          className="text-xs font-semibold text-[#6B6B6B] hover:text-[#2B2B2B] underline"
        >
          Clientes Varios
        </button>
      </div>

      {/* Essential Visible Field: Client Name with recent suggestions */}
      <div ref={clientContainerRef} className="relative">
        <label
          htmlFor="sales-note-client-name"
          className="block text-xs font-semibold text-[#6B6B6B] mb-1.5"
        >
          Nombre del cliente
        </label>
        <input
          id="sales-note-client-name"
          type="text"
          value={client.name}
          onFocus={() => {
            if (clientSuggestions.length > 0) onClientDropdownOpenChange(true);
          }}
          onChange={(e) => {
            onUpdateClient({ name: e.target.value });
            onClientDropdownOpenChange(true);
          }}
          placeholder="Nombre o razón social (opcional)"
          className="w-full h-11 px-3.5 text-sm bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] placeholder:text-[#6B6B6B]/70 focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
        />

        {clientDropdownOpen && clientSuggestions.length > 0 && (
          <div
            role="listbox"
            aria-label="Clientes frecuentes"
            className="absolute z-20 mt-1 w-full bg-white border border-[#DDDDDD] rounded-xl shadow-[0_10px_24px_rgba(43,43,43,0.12)] max-h-56 overflow-y-auto divide-y divide-[#F3F3F3]"
          >
            <div className="px-3 py-1.5 bg-[#F3F3F3] text-[10px] font-bold uppercase tracking-wider text-[#6B6B6B] flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5" />
              <span>Clientes recientes</span>
            </div>
            {clientSuggestions.map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() => onApplyClientSuggestion(s)}
                className="w-full text-left px-3.5 py-2.5 hover:bg-[#F3F3F3] transition-colors flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#2B2B2B] truncate">{s.name}</p>
                  {(s.docNumber || s.phone) && (
                    <p className="text-[11px] font-mono text-[#6B6B6B] truncate">
                      {[s.docNumber, s.phone].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>
                <span className="shrink-0 text-[10px] font-mono text-[#6B6B6B] bg-[#F3F3F3] border border-[#DDDDDD] px-1.5 py-0.5 rounded">
                  {s.notesCount} {s.notesCount === 1 ? 'nota' : 'notas'}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Collapsible "Más opciones" for Client & Document details (collapsed by default) */}
      <div className="pt-1">
        <button
          type="button"
          aria-expanded={clientMoreOpen}
          data-testid="client-more-options-toggle"
          onClick={onToggleClientMore}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B6B6B] hover:text-[#2B2B2B] transition-colors"
        >
          {clientMoreOpen ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
          <span>
            {clientMoreOpen
              ? 'Ocultar opciones de cliente y documento'
              : 'Más opciones (DNI/RUC, teléfono, dirección, fechas, serie, vendedor)'}
          </span>
          {!clientMoreOpen && extraClientFilledCount > 0 && (
            <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-[#F3F3F3] text-[#2B2B2B] border border-[#DDDDDD] rounded">
              {extraClientFilledCount}
            </span>
          )}
        </button>

        {clientMoreOpen && (
          <div
            data-testid="client-more-options-panel"
            className="mt-3 pt-3 border-t border-[#DDDDDD] space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="sales-note-client-doc"
                  className="block text-[11px] font-semibold text-[#6B6B6B] mb-1"
                >
                  DNI / RUC
                </label>
                <div className="flex gap-1.5">
                  <select
                    aria-label="Tipo de documento"
                    value={client.docLabel}
                    onChange={(e) => onUpdateClient({ docLabel: e.target.value })}
                    className="w-24 h-10 px-2 text-xs font-semibold bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                  >
                    <option value="DNI / RUC">DNI/RUC</option>
                    <option value="DNI">DNI</option>
                    <option value="RUC">RUC</option>
                    <option value="CE">CE</option>
                  </select>
                  <input
                    id="sales-note-client-doc"
                    type="text"
                    inputMode="numeric"
                    value={client.docNumber}
                    onChange={(e) => onUpdateClient({ docNumber: e.target.value })}
                    placeholder="Número"
                    className="flex-1 min-w-0 h-10 px-3 text-sm font-mono bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="sales-note-client-phone"
                  className="block text-[11px] font-semibold text-[#6B6B6B] mb-1"
                >
                  Teléfono / WhatsApp
                </label>
                <input
                  id="sales-note-client-phone"
                  type="tel"
                  inputMode="tel"
                  value={client.phone}
                  onChange={(e) => onUpdateClient({ phone: e.target.value })}
                  placeholder="Ej. 999 888 777"
                  className="w-full h-10 px-3 text-sm font-mono bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="sales-note-client-address"
                  className="block text-[11px] font-semibold text-[#6B6B6B] mb-1"
                >
                  Dirección
                </label>
                <input
                  id="sales-note-client-address"
                  type="text"
                  value={client.address}
                  onChange={(e) => onUpdateClient({ address: e.target.value })}
                  placeholder="Dirección de entrega o fiscal (opcional)"
                  className="w-full h-10 px-3 text-sm bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                />
              </div>
            </div>

            {/* Document Metadata: Series, Correlative, Dates, Seller */}
            <div className="pt-2.5 border-t border-[#F3F3F3] grid grid-cols-2 sm:grid-cols-12 gap-2.5">
              <div className="col-span-1 sm:col-span-3">
                <label
                  htmlFor="sales-note-series"
                  className="block text-[11px] font-semibold text-[#6B6B6B] mb-1"
                >
                  Serie
                </label>
                <input
                  id="sales-note-series"
                  type="text"
                  maxLength={8}
                  value={series}
                  onChange={(e) =>
                    onUpdateNoteMeta({
                      series: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                    })
                  }
                  className="w-full h-10 px-2.5 text-sm font-mono font-bold uppercase bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                />
              </div>

              <div className="col-span-1 sm:col-span-3">
                <label
                  htmlFor="sales-note-correlative"
                  className="block text-[11px] font-semibold text-[#6B6B6B] mb-1"
                >
                  Correlativo
                </label>
                <SmartNumberInput
                  id="sales-note-correlative"
                  value={correlative}
                  min={1}
                  max={99_999_999}
                  integer
                  ariaLabel="Número correlativo"
                  onValueChange={(next) => onUpdateNoteMeta({ correlative: next })}
                  className="w-full h-10 px-2.5 text-sm font-mono font-bold bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                />
              </div>

              <div className="col-span-2 sm:col-span-6">
                <label
                  htmlFor="sales-note-seller"
                  className="block text-[11px] font-semibold text-[#6B6B6B] mb-1"
                >
                  Vendedor
                </label>
                <input
                  id="sales-note-seller"
                  type="text"
                  value={seller}
                  onChange={(e) => onUpdateNoteMeta({ seller: e.target.value })}
                  placeholder="Nombre del vendedor"
                  className="w-full h-10 px-3 text-sm bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                />
              </div>

              <div className="col-span-1 sm:col-span-6">
                <label
                  htmlFor="sales-note-issue-date"
                  className="block text-[11px] font-semibold text-[#6B6B6B] mb-1"
                >
                  Fecha de emisión
                </label>
                <input
                  id="sales-note-issue-date"
                  type="text"
                  value={issueDateTime}
                  onChange={(e) => onUpdateNoteMeta({ issueDateTime: e.target.value })}
                  className="w-full h-10 px-3 text-xs font-mono bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                />
              </div>

              <div className="col-span-1 sm:col-span-6">
                <label
                  htmlFor="sales-note-due-date"
                  className="block text-[11px] font-semibold text-[#6B6B6B] mb-1"
                >
                  Fecha de vencimiento
                </label>
                <input
                  id="sales-note-due-date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => onUpdateNoteMeta({ dueDate: e.target.value })}
                  className="w-full h-10 px-3 text-xs font-mono bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:bg-white focus:outline-none focus:border-[#2B2B2B]"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
