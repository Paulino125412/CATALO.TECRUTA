import React, { useMemo, useRef, useState } from 'react';
import {
  Search,
  Pencil,
  Trash2,
  Download,
  Printer,
  Copy,
  FilePlus2,
  X,
  ReceiptText,
  Upload,
  FileJson,
  FileSpreadsheet,
} from 'lucide-react';
import {
  type SavedSaleNote,
  type SaleNoteStatus,
  SALE_NOTE_STATUSES,
  computeNoteTotals,
  filterSavedNotes,
  formatAmount,
  formatCorrelative,
  resolveEffectivePayments,
  summarizeSavedNotes,
} from '../lib/salesNote';

type Props = {
  notes: SavedSaleNote[];
  loading: boolean;
  importingBackup: boolean;
  activeNoteId: string | null;
  busyNoteId: string | null;
  onEditNote: (note: SavedSaleNote) => void;
  onDuplicateNote: (note: SavedSaleNote) => void;
  onDeleteNote: (note: SavedSaleNote) => Promise<void> | void;
  onQuickStatusChange: (note: SavedSaleNote, nextStatus: SaleNoteStatus) => Promise<void> | void;
  onDownloadNotePdf: (note: SavedSaleNote) => Promise<void> | void;
  onPrintNote: (note: SavedSaleNote) => void;
  onCreateNewNote: () => void;
  onExportBackup: (format: 'json' | 'csv') => void;
  onImportBackupFile: (file: File) => Promise<void> | void;
};

const STATUS_STYLE: Record<SaleNoteStatus, string> = {
  CANCELADO: 'bg-[#111111] text-white border-[#111111]',
  PENDIENTE: 'bg-white text-[#111111] border-[#111111]/45',
  PARCIAL: 'bg-[#F5F5F5] text-[#111111] border-[#111111]/35',
  ANULADO: 'bg-[#F5F5F5] text-[#404040] border-[#E5E5E5] line-through',
};

export function SavedSalesNotesPanel({
  notes,
  loading,
  importingBackup,
  activeNoteId,
  busyNoteId,
  onEditNote,
  onDuplicateNote,
  onDeleteNote,
  onQuickStatusChange,
  onDownloadNotePdf,
  onPrintNote,
  onCreateNewNote,
  onExportBackup,
  onImportBackupFile,
}: Props) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<SaleNoteStatus | 'ALL'>('ALL');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const summary = useMemo(() => summarizeSavedNotes(notes), [notes]);
  const filteredNotes = useMemo(
    () => filterSavedNotes(notes, searchQuery, statusFilter),
    [notes, searchQuery, statusFilter]
  );

  return (
    <div className="no-print space-y-5">
      {/* KPI Summary Strip */}
      <section
        aria-label="Resumen de notas de venta guardadas"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
      >
        <div className="bg-white border border-[#E5E5E5] rounded-xl px-4 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#404040]">
            Notas almacenadas
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#111111] mt-1">
            {summary.totalCount}
          </p>
        </div>

        <div className="bg-white border border-[#E5E5E5] rounded-xl px-4 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#404040]">
            Total acumulado vigente
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#111111] mt-1">
            S/ {formatAmount(summary.activeTotalAmount)}
          </p>
        </div>

        <div className="bg-white border border-[#E5E5E5] rounded-xl px-4 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#404040]">
            Canceladas
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#111111] mt-1">
            {summary.paidCount}
          </p>
        </div>

        <div className="bg-white border border-[#E5E5E5] rounded-xl px-4 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#404040]">
            Pendientes / Parciales
          </p>
          <div className="flex items-baseline gap-2 mt-1">
            <p className="text-2xl font-bold font-mono tabular-nums text-[#111111]">
              {summary.pendingCount}
            </p>
            {summary.annulledCount > 0 && (
              <span className="text-[11px] font-mono text-[#404040]">
                · {summary.annulledCount} anulada{summary.annulledCount === 1 ? '' : 's'}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Filter & Search Bar */}
      <section className="bg-white border border-[#E5E5E5] rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
          <div className="relative flex-1 max-w-xl">
            <Search
              aria-hidden="true"
              className="w-4 h-4 text-[#404040] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="text"
              aria-label="Buscar notas guardadas por número, cliente, DNI, SKU o producto"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por N° de nota (NV01-...), cliente, DNI/RUC, SKU o producto…"
              className="w-full h-9 pl-10 pr-9 text-xs sm:text-[13px] bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg text-[#111111] placeholder:text-[#404040]/55 focus:bg-white focus:outline-none focus:border-[#111111]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Limpiar búsqueda de notas"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#404040] hover:text-[#111111] rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', ...SALE_NOTE_STATUSES] as const).map((st) => {
              const active = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-white text-[#404040] border-[#E5E5E5] hover:border-[#111111] hover:text-[#111111]'
                  }`}
                >
                  {st === 'ALL' ? 'Todas' : st}
                </button>
              );
            })}
          </div>
        </div>

        {/* Backup Export / Import Controls (JSON & CSV) */}
        <div className="pt-3 border-t border-[#E5E5E5] flex flex-wrap items-center justify-between gap-2.5">
          <span className="text-xs font-semibold text-[#404040]">
            Respaldo de notas guardadas
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={notes.length === 0}
              onClick={() => onExportBackup('json')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#111111] bg-white border border-[#E5E5E5] hover:border-[#111111] disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap"
            >
              <FileJson className="w-3.5 h-3.5 text-[#404040]" />
              <span>Exportar JSON</span>
            </button>

            <button
              type="button"
              disabled={notes.length === 0}
              onClick={() => onExportBackup('csv')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#111111] bg-white border border-[#E5E5E5] hover:border-[#111111] disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#404040]" />
              <span>Exportar CSV</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.csv,application/json,text/csv"
              aria-label="Seleccionar archivo de respaldo JSON o CSV"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void onImportBackupFile(file);
              }}
            />
            <button
              type="button"
              disabled={importingBackup}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#111111] hover:bg-[#404040] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{importingBackup ? 'Importando…' : 'Importar JSON / CSV'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Saved Notes List */}
      <section
        aria-label="Lista de notas de venta guardadas"
        className="bg-white border border-[#E5E5E5] rounded-xl overflow-hidden"
      >
        {loading && notes.length === 0 ? (
          <div className="py-12 px-4 text-center text-xs text-[#404040]">
            Cargando historial de notas almacenadas…
          </div>
        ) : notes.length === 0 ? (
          <div className="py-12 px-6 text-center space-y-3">
            <div className="w-11 h-11 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] text-[#111111] flex items-center justify-center mx-auto">
              <ReceiptText className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-[#111111]">
                Todavía no hay notas de venta guardadas
              </h2>
              <p className="text-xs text-[#404040] max-w-md mx-auto">
                Cuando guardes, imprimas o descargues una Nota de Venta, quedará almacenada aquí
                automáticamente con su snapshot histórico intacto.
              </p>
            </div>
            <button
              type="button"
              onClick={onCreateNewNote}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#111111] hover:bg-[#404040] rounded-lg transition-colors"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>Crear primera nota</span>
            </button>
          </div>
        ) : filteredNotes.length === 0 ? (
          <div className="py-10 px-6 text-center space-y-2">
            <p className="text-sm font-bold text-[#111111]">
              No se encontraron notas con ese filtro
            </p>
            <p className="text-xs text-[#404040]">
              Prueba limpiando el texto de búsqueda o cambiando el filtro de estado.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('ALL');
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#111111] underline"
            >
              Mostrar todas ({notes.length})
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#E5E5E5]">
            {filteredNotes.map((entry) => {
              const docNumber = formatCorrelative(entry.data.series, entry.data.correlative);
              const totals = computeNoteTotals(
                entry.data.items,
                entry.data.payments,
                entry.data.autoSyncSinglePayment
              );
              const payments = resolveEffectivePayments(
                entry.data.payments,
                totals.grandTotal,
                entry.data.autoSyncSinglePayment
              );
              const isCurrent = activeNoteId === entry.id;
              const isConfirmingDelete = pendingDeleteId === entry.id;
              const isBusy = busyNoteId === entry.id;
              const previewItems = entry.data.items.slice(0, 2);
              const remainingItemsCount = Math.max(0, entry.data.items.length - 2);

              return (
                <article
                  key={entry.id}
                  data-testid={`saved-note-${entry.id}`}
                  className={`p-4 sm:px-5 transition-colors ${
                    isCurrent ? 'bg-[#F5F5F5]' : 'hover:bg-[#F5F5F5]/60'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    {/* Left: Doc Number, Client & Items Summary */}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="font-mono tabular-nums text-sm font-extrabold text-[#111111]">
                          {docNumber}
                        </span>

                        {isCurrent && (
                          <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded bg-[#111111] text-white">
                            Abierta en editor
                          </span>
                        )}

                        <select
                          aria-label={`Estado de ${docNumber}`}
                          value={entry.data.client.status}
                          disabled={isBusy}
                          onChange={(e) =>
                            onQuickStatusChange(entry, e.target.value as SaleNoteStatus)
                          }
                          className={`px-2 py-0.5 text-[11px] font-bold rounded border focus:outline-none cursor-pointer ${
                            STATUS_STYLE[entry.data.client.status]
                          }`}
                        >
                          {SALE_NOTE_STATUSES.map((st) => (
                            <option key={st} value={st} className="bg-white text-[#111111]">
                              {st}
                            </option>
                          ))}
                        </select>

                        <span className="text-xs font-mono tabular-nums text-[#404040]">
                          {entry.data.issueDateTime}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                        <span className="font-bold text-[#111111]">
                          {entry.data.client.name.trim() || 'Sin nombre de cliente'}
                        </span>
                        {entry.data.client.docNumber.trim() && (
                          <span className="font-mono tabular-nums text-[#404040]">
                            {entry.data.client.docLabel || 'DNI/RUC'}:{' '}
                            {entry.data.client.docNumber.trim()}
                          </span>
                        )}
                        {entry.data.client.phone.trim() && (
                          <span className="font-mono tabular-nums text-[#404040]">
                            Tel: {entry.data.client.phone.trim()}
                          </span>
                        )}
                        {entry.data.seller.trim() && (
                          <span className="text-[#404040]">
                            Vendedor: <strong className="text-[#111111]">{entry.data.seller}</strong>
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-[#404040] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono tabular-nums font-semibold text-[#111111]">
                          {totals.totalUnits} {totals.totalUnits === 1 ? 'ud.' : 'uds.'}
                        </span>
                        <span aria-hidden="true">·</span>
                        {previewItems.length > 0 ? (
                          <span className="truncate max-w-2xl">
                            {previewItems
                              .map(
                                (it) =>
                                  `${it.sku ? `${it.sku} ` : ''}${it.description || 'Ítem'} (×${it.quantity})`
                              )
                              .join(' · ')}
                            {remainingItemsCount > 0 ? ` · +${remainingItemsCount} más` : ''}
                          </span>
                        ) : (
                          <span className="italic text-[#404040]/60">Sin productos</span>
                        )}
                      </div>
                    </div>

                    {/* Right: Amount + Payment + Action Controls */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between lg:justify-end gap-3 shrink-0">
                      <div className="sm:text-right">
                        <p className="text-base font-extrabold font-mono tabular-nums text-[#111111]">
                          S/ {formatAmount(totals.grandTotal)}
                        </p>
                        <p className="text-[11px] text-[#404040]">
                          {entry.data.paymentCondition} ·{' '}
                          {payments.map((p) => p.method).join(' + ')}
                        </p>
                        {totals.totalDiscount > 0 && (
                          <p className="text-[11px] font-mono tabular-nums font-semibold text-[#404040]">
                            Dto. -S/ {formatAmount(totals.totalDiscount)}
                          </p>
                        )}
                      </div>

                      {isConfirmingDelete ? (
                        <div className="flex items-center gap-1.5 bg-[#F5F5F5] border border-[#111111] rounded-lg px-2.5 py-1.5">
                          <span className="text-xs font-bold text-[#111111] mr-1">¿Eliminar?</span>
                          <button
                            type="button"
                            disabled={isBusy}
                            aria-label={`Confirmar eliminación de ${docNumber}`}
                            onClick={async () => {
                              await onDeleteNote(entry);
                              setPendingDeleteId(null);
                            }}
                            className="px-2.5 py-1 text-xs font-semibold text-white bg-[#111111] hover:bg-[#404040] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            aria-label={`Cancelar eliminación de ${docNumber}`}
                            onClick={() => setPendingDeleteId(null)}
                            className="px-2 py-1 text-xs font-semibold text-[#111111] bg-white border border-[#E5E5E5] hover:border-[#111111] rounded-md transition-colors whitespace-nowrap"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onEditNote(entry)}
                            aria-label={`Editar ${docNumber}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#111111] hover:bg-[#404040] rounded-lg transition-colors whitespace-nowrap"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Editar</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onDownloadNotePdf(entry)}
                            aria-label={`Descargar PDF ${docNumber}`}
                            title="Descargar PDF de esta nota"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#111111] bg-white border border-[#E5E5E5] hover:border-[#111111] rounded-lg transition-colors whitespace-nowrap"
                          >
                            <Download className="w-3.5 h-3.5 text-[#404040]" />
                            <span>PDF</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onPrintNote(entry)}
                            aria-label={`Imprimir ${docNumber}`}
                            title="Abrir e imprimir esta nota"
                            className="p-1.5 text-[#404040] bg-white border border-[#E5E5E5] hover:border-[#111111] hover:text-[#111111] rounded-lg transition-colors"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onDuplicateNote(entry)}
                            aria-label={`Duplicar ${docNumber}`}
                            title="Duplicar como nueva nota con el siguiente correlativo"
                            className="p-1.5 text-[#404040] bg-white border border-[#E5E5E5] hover:border-[#111111] hover:text-[#111111] rounded-lg transition-colors"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setPendingDeleteId(entry.id)}
                            aria-label={`Eliminar ${docNumber}`}
                            title="Eliminar esta nota guardada"
                            className="p-1.5 text-[#404040] bg-white border border-[#E5E5E5] hover:border-[#111111] hover:text-[#111111] rounded-lg transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
