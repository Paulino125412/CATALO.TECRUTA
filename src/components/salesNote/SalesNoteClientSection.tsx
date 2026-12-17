import React from 'react';
import { ChevronDown, ChevronUp, UserCheck } from 'lucide-react';
import {
  type RecentClientSuggestion,
  type SaleNoteClient,
  type SaleNoteDocumentData,
} from '../../lib/salesNote';
import { InputField, SelectField } from '../ui/Field';
import { Button } from '../ui/Button';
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
      className="bg-white border border-[#CBD5E1] rounded-2xl p-4 sm:p-6 space-y-4 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-6 h-6 rounded-md bg-[#0752CE] text-white text-xs font-mono font-bold flex items-center justify-center shrink-0">
            2
          </span>
          <h2 className="text-sm font-bold text-[#0F172A]">Cliente</h2>
        </div>

        <button
          type="button"
          onClick={() => onUpdateClient({ name: 'CLIENTES VARIOS' })}
          className="text-xs font-semibold text-[#0752CE] hover:underline"
        >
          Clientes Varios
        </button>
      </div>

      {/* Essential Visible Field: Client Name with recent suggestions */}
      <div ref={clientContainerRef} className="relative">
        <InputField
          id="sales-note-client-name"
          label="Nombre del cliente"
          value={client.name}
          onFocus={() => {
            if (clientSuggestions.length > 0) onClientDropdownOpenChange(true);
          }}
          onChange={(e) => {
            onUpdateClient({ name: e.target.value });
            onClientDropdownOpenChange(true);
          }}
          placeholder="Nombre o razón social (opcional)"
        />

        {clientDropdownOpen && clientSuggestions.length > 0 && (
          <div
            role="listbox"
            aria-label="Clientes frecuentes"
            className="absolute z-20 mt-1 w-full bg-white border border-[#CBD5E1] rounded-xl shadow-[0_10px_24px_rgba(15,23,42,0.12)] max-h-56 overflow-y-auto divide-y divide-slate-100"
          >
            <div className="px-3 py-2 bg-[#F8FAFC] text-[10px] font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-[#0752CE]" />
              <span>Clientes recientes</span>
            </div>
            {clientSuggestions.map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() => onApplyClientSuggestion(s)}
                className="w-full text-left px-3.5 py-2.5 hover:bg-blue-50/50 transition-colors flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0F172A] truncate">{s.name}</p>
                  {(s.docNumber || s.phone) && (
                    <p className="text-[11px] font-mono text-[#64748B] truncate">
                      {[s.docNumber, s.phone].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>
                <span className="shrink-0 text-[10px] font-mono text-[#0752CE] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded font-medium">
                  {s.notesCount} {s.notesCount === 1 ? 'nota' : 'notas'}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Collapsible "Más opciones" for Client & Document details */}
      <div className="pt-1">
        <button
          type="button"
          aria-expanded={clientMoreOpen}
          data-testid="client-more-options-toggle"
          onClick={onToggleClientMore}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0752CE] hover:underline transition-colors"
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
            <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-blue-50 text-[#0752CE] border border-blue-200 rounded-full">
              {extraClientFilledCount}
            </span>
          )}
        </button>

        {clientMoreOpen && (
          <div
            data-testid="client-more-options-panel"
            className="mt-3 pt-3 border-t border-[#E2E8F0] space-y-3.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="sales-note-client-doc"
                  className="block text-xs font-semibold text-[#334155] mb-1.5"
                >
                  DNI / RUC
                </label>
                <div className="flex gap-2">
                  <SelectField
                    aria-label="Tipo de documento"
                    value={client.docLabel}
                    onChange={(e) => onUpdateClient({ docLabel: e.target.value })}
                    className="w-28"
                  >
                    <option value="DNI / RUC">DNI/RUC</option>
                    <option value="DNI">DNI</option>
                    <option value="RUC">RUC</option>
                    <option value="CE">CE</option>
                  </SelectField>
                  <InputField
                    id="sales-note-client-doc"
                    type="text"
                    inputMode="numeric"
                    value={client.docNumber}
                    onChange={(e) => onUpdateClient({ docNumber: e.target.value })}
                    placeholder="Número"
                    className="font-mono"
                  />
                </div>
              </div>

              <InputField
                id="sales-note-client-phone"
                label="Teléfono / WhatsApp"
                type="tel"
                inputMode="tel"
                value={client.phone}
                onChange={(e) => onUpdateClient({ phone: e.target.value })}
                placeholder="Ej. 999 888 777"
                className="font-mono"
              />

              <div className="sm:col-span-2">
                <InputField
                  id="sales-note-client-address"
                  label="Dirección"
                  type="text"
                  value={client.address}
                  onChange={(e) => onUpdateClient({ address: e.target.value })}
                  placeholder="Dirección de entrega o fiscal (opcional)"
                />
              </div>
            </div>

            {/* Document Metadata: Series, Correlative, Dates, Seller */}
            <div className="pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-12 gap-3">
              <div className="col-span-1 sm:col-span-3">
                <InputField
                  id="sales-note-series"
                  label="Serie"
                  maxLength={8}
                  value={series}
                  onChange={(e) =>
                    onUpdateNoteMeta({
                      series: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                    })
                  }
                  className="font-mono font-bold uppercase text-center"
                />
              </div>

              <div className="col-span-1 sm:col-span-3">
                <label
                  htmlFor="sales-note-correlative"
                  className="block text-xs font-semibold text-[#334155] mb-1.5"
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
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono font-bold bg-white border border-[#94A3B8] rounded-lg text-[#0F172A] focus:border-[#0752CE] focus:ring-2 focus:ring-[#0752CE]/25 focus:outline-none"
                />
              </div>

              <div className="col-span-2 sm:col-span-6">
                <InputField
                  id="sales-note-seller"
                  label="Vendedor"
                  type="text"
                  value={seller}
                  onChange={(e) => onUpdateNoteMeta({ seller: e.target.value })}
                  placeholder="Nombre del vendedor"
                />
              </div>

              <div className="col-span-1 sm:col-span-6">
                <InputField
                  id="sales-note-issue-date"
                  label="Fecha de emisión"
                  type="text"
                  value={issueDateTime}
                  onChange={(e) => onUpdateNoteMeta({ issueDateTime: e.target.value })}
                  className="font-mono text-xs"
                />
              </div>

              <div className="col-span-1 sm:col-span-6">
                <InputField
                  id="sales-note-due-date"
                  label="Fecha de vencimiento"
                  type="date"
                  value={dueDate}
                  onChange={(e) => onUpdateNoteMeta({ dueDate: e.target.value })}
                  className="font-mono text-xs"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
