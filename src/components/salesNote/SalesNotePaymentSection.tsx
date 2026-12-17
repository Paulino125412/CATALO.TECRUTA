import { Ban, ChevronDown, ChevronUp, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  formatAmount,
  PAYMENT_CONDITIONS,
  PAYMENT_METHODS,
  type ComputedNoteTotals,
  type IgvBreakdown,
  type PaymentCondition,
  type PaymentMethod,
  type PaymentReconciliation,
  type SaleNotePayment,
} from '../../lib/salesNote';
import { SmartNumberInput } from './SmartNumberInput';

export type SalesNotePaymentSectionProps = {
  paymentCondition: PaymentCondition;
  showIgvBreakdown: boolean;
  notes: string;
  totals: ComputedNoteTotals;
  reconciliation: PaymentReconciliation;
  effectivePayments: SaleNotePayment[];
  activePaymentMethod: PaymentMethod;
  isSingleAutoPaid: boolean;
  isSplitPayment: boolean;
  isAnnulled: boolean;
  statusDisplayLabel: string;
  paymentMoreOpen: boolean;
  extraPaymentFilledCount: number;
  confirmingAnnul: boolean;
  igvPreview: IgvBreakdown | null;
  onTogglePaymentMore: () => void;
  onSelectPaymentMethod: (method: PaymentMethod) => void;
  onSetFullPaid: () => void;
  onSetCustomPaidAmount: (amount: number) => void;
  onSetPaymentCondition: (condition: PaymentCondition) => void;
  onSyncPaymentToTotal: () => void;
  onAddPaymentLine: () => void;
  onUpdatePayment: (id: string, patch: Partial<SaleNotePayment>) => void;
  onRemovePaymentLine: (id: string) => void;
  onToggleIgv: (checked: boolean) => void;
  onNotesChange: (nextNotes: string) => void;
  onSetConfirmingAnnul: (confirming: boolean) => void;
  onToggleAnnul: (annul: boolean) => void;
};

export function SalesNotePaymentSection({
  paymentCondition,
  showIgvBreakdown,
  notes,
  totals,
  reconciliation,
  effectivePayments,
  activePaymentMethod,
  isSingleAutoPaid,
  isSplitPayment,
  isAnnulled,
  statusDisplayLabel,
  paymentMoreOpen,
  extraPaymentFilledCount,
  confirmingAnnul,
  igvPreview,
  onTogglePaymentMore,
  onSelectPaymentMethod,
  onSetFullPaid,
  onSetCustomPaidAmount,
  onSetPaymentCondition,
  onSyncPaymentToTotal,
  onAddPaymentLine,
  onUpdatePayment,
  onRemovePaymentLine,
  onToggleIgv,
  onNotesChange,
  onSetConfirmingAnnul,
  onToggleAnnul,
}: SalesNotePaymentSectionProps) {
  return (
    <section
      aria-label="3. Pago"
      className="bg-white border border-[#DDDDDD] rounded-xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-6 h-6 rounded-md bg-[#2B2B2B] text-white text-xs font-mono font-bold flex items-center justify-center shrink-0">
            3
          </span>
          <h2 className="text-sm font-bold text-[#2B2B2B]">Pago</h2>
        </div>

        {/* Auto-calculated Status Indicator (read-only) */}
        <div
          data-testid="auto-status-indicator"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider rounded border ${
            isAnnulled
              ? 'bg-[#F3F3F3] text-[#6B6B6B] border-[#DDDDDD] line-through'
              : 'bg-[#F3F3F3] text-[#2B2B2B] border-[#9E9E9E]'
          }`}
        >
          <span>Estado: {statusDisplayLabel}</span>
        </div>
      </div>

      {/* Essential Visible Field: Payment Method 1-tap grid */}
      <div>
        <p className="text-xs font-semibold text-[#6B6B6B] mb-2">Método de pago</p>
        <div className="grid grid-cols-3 gap-2">
          {PAYMENT_METHODS.map((method) => {
            const active = activePaymentMethod === method;
            return (
              <button
                key={method}
                type="button"
                onClick={() => onSelectPaymentMethod(method)}
                className={`h-11 px-2 text-xs font-semibold rounded-lg border transition-colors ${
                  active
                    ? 'bg-[#2B2B2B] text-white border-[#2B2B2B]'
                    : 'bg-white text-[#2B2B2B] border-[#DDDDDD] hover:border-[#2B2B2B]'
                }`}
              >
                {method}
              </button>
            );
          })}
        </div>
      </div>

      {/* Fast Payment Received Mode (Pagado completo vs Monto distinto / Pendiente) */}
      {!isSplitPayment && (
        <div className="space-y-2.5 pt-1">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onSetFullPaid}
              className={`h-10 px-3 text-xs font-semibold rounded-lg border transition-colors ${
                isSingleAutoPaid
                  ? 'bg-[#F3F3F3] text-[#2B2B2B] border-[#2B2B2B]'
                  : 'bg-white text-[#6B6B6B] border-[#DDDDDD] hover:border-[#2B2B2B]'
              }`}
            >
              Pagado completo
            </button>
            <button
              type="button"
              onClick={() => {
                if (isSingleAutoPaid) {
                  onSetCustomPaidAmount(0);
                }
              }}
              className={`h-10 px-3 text-xs font-semibold rounded-lg border transition-colors ${
                !isSingleAutoPaid
                  ? 'bg-[#F3F3F3] text-[#2B2B2B] border-[#2B2B2B]'
                  : 'bg-white text-[#6B6B6B] border-[#DDDDDD] hover:border-[#2B2B2B]'
              }`}
            >
              Parcial o pendiente
            </button>
          </div>

          {!isSingleAutoPaid && (
            <div className="p-3 rounded-xl bg-[#F3F3F3] border border-[#DDDDDD] flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex-1 min-w-[150px]">
                <label
                  htmlFor="sales-note-paid-amount"
                  className="block text-[11px] font-semibold text-[#6B6B6B] mb-1"
                >
                  Monto recibido (S/)
                </label>
                <SmartNumberInput
                  id="sales-note-paid-amount"
                  value={effectivePayments[0]?.amount ?? 0}
                  min={0}
                  max={9999999}
                  ariaLabel="Monto recibido"
                  onValueChange={(next) => onSetCustomPaidAmount(next)}
                  className="w-full h-10 px-3 text-sm font-mono font-bold bg-white border border-[#DDDDDD] rounded-lg text-[#2B2B2B] focus:outline-none focus:border-[#2B2B2B]"
                />
              </div>

              <div className="flex items-center gap-1.5 self-end">
                <button
                  type="button"
                  onClick={() => onSetCustomPaidAmount(0)}
                  className="h-10 px-3 text-xs font-semibold text-[#2B2B2B] bg-white border border-[#DDDDDD] hover:border-[#2B2B2B] rounded-lg whitespace-nowrap"
                >
                  S/ 0 (Pendiente)
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Live Payment Reconciliation Strip (only when partial/pending/change/split) */}
      {(!isSingleAutoPaid || isSplitPayment) && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#F3F3F3] border border-[#DDDDDD] rounded-xl text-xs">
          <span className="text-[#6B6B6B]">
            Recibido:{' '}
            <strong className="font-mono text-[#2B2B2B]">
              S/ {formatAmount(totals.totalPaid)}
            </strong>
          </span>
          {reconciliation.state === 'due' ? (
            <span className="font-mono font-bold text-[#2B2B2B]">
              Saldo pendiente: S/ {formatAmount(reconciliation.balanceDue)}
            </span>
          ) : reconciliation.state === 'change' ? (
            <span className="font-mono font-bold text-[#2B2B2B]">
              Vuelto: S/ {formatAmount(reconciliation.changeAmount)}
            </span>
          ) : (
            <span className="font-semibold text-[#2B2B2B]">Cubierto completo</span>
          )}
        </div>
      )}

      {/* Collapsible "Más opciones" for Payment (IGV, Split Payment, Condition, Notes, Annul) */}
      <div className="pt-1">
        <button
          type="button"
          aria-expanded={paymentMoreOpen}
          data-testid="payment-more-options-toggle"
          onClick={onTogglePaymentMore}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B6B6B] hover:text-[#2B2B2B] transition-colors"
        >
          {paymentMoreOpen ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
          <span>
            {paymentMoreOpen
              ? 'Ocultar opciones de pago'
              : 'Más opciones (dividir pago, IGV, condición, observaciones, anular)'}
          </span>
          {!paymentMoreOpen && extraPaymentFilledCount > 0 && (
            <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-[#F3F3F3] text-[#2B2B2B] border border-[#DDDDDD] rounded">
              {extraPaymentFilledCount}
            </span>
          )}
        </button>

        {paymentMoreOpen && (
          <div
            data-testid="payment-more-options-panel"
            className="mt-3 pt-3 border-t border-[#DDDDDD] space-y-4"
          >
            {/* Condición de pago */}
            <div>
              <p className="text-[11px] font-semibold text-[#6B6B6B] mb-1.5">Condición de pago</p>
              <div className="grid grid-cols-3 gap-2">
                {PAYMENT_CONDITIONS.map((cond: PaymentCondition) => {
                  const active = paymentCondition === cond;
                  return (
                    <button
                      key={cond}
                      type="button"
                      onClick={() => onSetPaymentCondition(cond)}
                      className={`h-9 text-xs font-semibold rounded-lg border transition-colors ${
                        active
                          ? 'bg-[#2B2B2B] text-white border-[#2B2B2B]'
                          : 'bg-white text-[#6B6B6B] border-[#DDDDDD] hover:border-[#2B2B2B]'
                      }`}
                    >
                      {cond}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dividir pago y referencias */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-[#6B6B6B]">Pagos y referencias</p>
                <div className="flex items-center gap-2">
                  {reconciliation.state === 'due' && (
                    <button
                      type="button"
                      onClick={onSyncPaymentToTotal}
                      className="text-[11px] font-semibold text-[#2B2B2B] underline"
                    >
                      Completar saldo
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onAddPaymentLine}
                    className="inline-flex items-center gap-1 h-8 px-2.5 text-[11px] font-semibold text-[#2B2B2B] bg-[#F3F3F3] border border-[#DDDDDD] hover:border-[#2B2B2B] rounded-lg"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Dividir pago</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {effectivePayments.map((payment) => (
                  <div
                    key={payment.id}
                    className="grid grid-cols-12 gap-2 items-center bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg p-2"
                  >
                    <select
                      aria-label="Método de pago de la línea"
                      value={payment.method}
                      onChange={(e) =>
                        onUpdatePayment(payment.id, {
                          method: e.target.value as PaymentMethod,
                        })
                      }
                      className="col-span-5 sm:col-span-4 h-9 px-2 text-xs font-semibold bg-white border border-[#DDDDDD] rounded-md text-[#2B2B2B]"
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>

                    <SmartNumberInput
                      value={payment.amount}
                      min={0}
                      max={9999999}
                      ariaLabel="Monto de esta línea de pago"
                      onValueChange={(next) => onUpdatePayment(payment.id, { amount: next })}
                      className="col-span-5 sm:col-span-3 h-9 px-2 text-right text-xs font-mono font-bold bg-white border border-[#DDDDDD] rounded-md text-[#2B2B2B]"
                    />

                    <input
                      type="text"
                      value={payment.reference || ''}
                      onChange={(e) => onUpdatePayment(payment.id, { reference: e.target.value })}
                      placeholder="N° operación"
                      aria-label="Referencia u operación"
                      className="col-span-10 sm:col-span-4 h-9 px-2 text-xs bg-white border border-[#DDDDDD] rounded-md text-[#2B2B2B]"
                    />

                    {effectivePayments.length > 1 ? (
                      <button
                        type="button"
                        aria-label="Eliminar línea de pago"
                        onClick={() => onRemovePaymentLine(payment.id)}
                        className="col-span-2 sm:col-span-1 h-9 flex items-center justify-center text-[#6B6B6B] hover:text-[#2B2B2B]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <div className="hidden sm:block sm:col-span-1" />
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* IGV 18% Toggle */}
            <div className="flex items-center justify-between gap-3 px-3 py-2.5 bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg">
              <div>
                <p className="text-xs font-semibold text-[#2B2B2B]">
                  Mostrar desglose de IGV (18%)
                </p>
                {igvPreview ? (
                  <p className="text-[11px] font-mono text-[#6B6B6B] mt-0.5">
                    Op. Gravada: S/ {formatAmount(igvPreview.taxableBase)} · IGV: S/{' '}
                    {formatAmount(igvPreview.igvAmount)}
                  </p>
                ) : (
                  <p className="text-[11px] text-[#6B6B6B]">
                    Incluye Op. Gravada e IGV en el resumen del PDF
                  </p>
                )}
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={Boolean(showIgvBreakdown)}
                  onChange={(e) => onToggleIgv(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-10 h-6 bg-[#DDDDDD] peer-checked:bg-[#2B2B2B] rounded-full transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-4" />
              </label>
            </div>

            {/* Observaciones */}
            <div>
              <label
                htmlFor="sales-note-observations"
                className="block text-[11px] font-semibold text-[#6B6B6B] mb-1"
              >
                Observaciones
              </label>
              <textarea
                id="sales-note-observations"
                rows={2}
                value={notes}
                onChange={(e) => onNotesChange(e.target.value)}
                placeholder="Notas de entrega, horario, comentarios (opcional)…"
                className="w-full px-3 py-2 text-sm bg-[#F3F3F3] border border-[#DDDDDD] rounded-lg text-[#2B2B2B] placeholder:text-[#6B6B6B]/70 focus:bg-white focus:outline-none focus:border-[#2B2B2B] resize-y"
              />
            </div>

            {/* Separate "Anular nota" Action */}
            <div className="pt-3 border-t border-[#DDDDDD] flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#2B2B2B]">
                  {isAnnulled ? 'Esta nota está marcada como ANULADA' : 'Anular nota de venta'}
                </p>
                <p className="text-[11px] text-[#6B6B6B]">
                  {isAnnulled
                    ? 'Puedes reactivarla y volverá al estado calculado según lo pagado.'
                    : 'Acción aparte para anular el comprobante sin borrarlo del historial.'}
                </p>
              </div>

              {isAnnulled ? (
                <button
                  type="button"
                  data-testid="reactivate-note-btn"
                  onClick={() => onToggleAnnul(false)}
                  className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-[#2B2B2B] bg-white border border-[#2B2B2B] hover:bg-[#F3F3F3] rounded-lg transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Quitar anulación</span>
                </button>
              ) : confirmingAnnul ? (
                <div className="inline-flex items-center gap-1.5 bg-[#F3F3F3] border border-[#2B2B2B] rounded-lg px-2.5 py-1.5">
                  <span className="text-xs font-semibold text-[#2B2B2B]">¿Anular?</span>
                  <button
                    type="button"
                    data-testid="confirm-annul-btn"
                    onClick={() => onToggleAnnul(true)}
                    className="h-7 px-2.5 text-[11px] font-semibold text-white bg-[#2B2B2B] hover:bg-[#404040] rounded-md"
                  >
                    Sí, anular
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetConfirmingAnnul(false)}
                    className="h-7 px-2 text-[11px] font-semibold text-[#6B6B6B] bg-white border border-[#DDDDDD] rounded-md"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  data-testid="annul-note-btn"
                  onClick={() => onSetConfirmingAnnul(true)}
                  className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-[#6B6B6B] bg-white border border-[#DDDDDD] hover:border-[#2B2B2B] hover:text-[#2B2B2B] rounded-lg transition-colors whitespace-nowrap"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Anular nota</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
