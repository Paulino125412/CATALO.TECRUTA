import { Download } from 'lucide-react';
import { formatAmount } from '../../lib/salesNote';

export type SalesNoteBottomBarProps = {
  totalUnits: number;
  grandTotal: number;
  statusDisplayLabel: string;
  exportingPdf: boolean;
  disabled: boolean;
  onDownloadPdf: () => void;
};

export function SalesNoteBottomBar({
  totalUnits,
  grandTotal,
  statusDisplayLabel,
  exportingPdf,
  disabled,
  onDownloadPdf,
}: SalesNoteBottomBarProps) {
  return (
    <div
      data-testid="sales-note-bottom-bar"
      className="no-print fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur border-t border-[#DDDDDD] shadow-[0_-4px_16px_rgba(43,43,43,0.06)]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <div translate="no" className="notranslate min-w-0">
          <p className="text-[11px] font-semibold text-[#6B6B6B] leading-none">
            <span key={`bar-units-${totalUnits}`}>
              {`Total · ${totalUnits} ${totalUnits === 1 ? 'ud.' : 'uds.'} · `}
            </span>
            <span key={`bar-status-${statusDisplayLabel}`} className="font-bold text-[#2B2B2B]">
              {statusDisplayLabel}
            </span>
          </p>
          <p
            key={`bar-total-${grandTotal}`}
            data-testid="bottom-bar-total"
            className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#2B2B2B] leading-tight mt-0.5 truncate"
          >
            {`S/ ${formatAmount(grandTotal)}`}
          </p>
        </div>

        <button
          type="button"
          data-testid="bottom-bar-download-pdf"
          onClick={onDownloadPdf}
          disabled={disabled}
          className="inline-flex items-center justify-center gap-2 h-11 px-5 sm:px-6 text-sm font-semibold text-white bg-[#2B2B2B] hover:bg-[#404040] disabled:opacity-45 rounded-xl transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>{exportingPdf ? 'Generando PDF…' : 'Descargar PDF'}</span>
        </button>
      </div>
    </div>
  );
}
