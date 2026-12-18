import React from 'react';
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
import { InputField, SelectField, TextareaField } from '../ui/Field';
import { Button } from '../ui/Button';
import { CheckboxField } from '../ui/Checkbox';
import { Badge } from '../ui/Badge';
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
  const totalReceived = effectivePayments.reduce((acc, p) => acc + (p.amount || 0), 0);

  return (
    <section
      aria-label="3. Pago"
      className="bg-white border border-[#CBD5E1] rounded-2xl p-4 sm:p-6 space-y-4 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-6 h-6 rounded-md bg-[#0752CE] text-white text-xs font-mono font-bold flex items-center justify-center shrink-0">
            3
          </span>
          <h2 className="text-sm font-bold text-[#0F172A]">Pago</h2>
        </div>

        {/* Auto-calculated Status Indicator (flat readonly badge) */}
        <div data-testid="auto-status-indicator">
          {isAnnulled ? (
            <Badge variant="danger" flat={true} className="line-through">
              Estado: {statusDisplayLabel}
            </Badge>
          ) : (
            <Badge variant="primary" flat={true}>
              Estado: {statusDisplayLabel}
            </Badge>
          )}
        </div>
      </div>

      {/* Essential Visible Field: Payment Method grid */}
      <div>
        <p className="text-xs font-semibold text-[#334155] mb-2">Método de pago</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {PAYMENT_METHODS.map((method) => {
            const active = activePaymentMethod === method;
            return (
              <button
                key={method}
                type="button"
                onClick={() => onSelectPaymentMethod(method)}
                className={`h-11 px-3 text-xs font-semibold rounded-xl border transition-all flex items-center justify-center ${
                  active
                    ? 'bg-blue-50/60 border-2 border-[#0752CE] text-[#0752CE] shadow-sm'
                    : 'bg-white border-[#CBD5E1] text-[#334155] hover:border-[#0752CE]'
                }`}
              >
                {method}
              </button>
            );
          })}
        </div>
      </div>

      {/* Fast Payment Received Mode */}
      {!isSplitPayment && (
        <div className="space-y-3 pt-1">
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={isSingleAutoPaid ? 'primary' : 'secondary'}
              onClick={onSetFullPaid}
              className="text-xs h-11"
            >
              Pagado completo
            </Button>
            <Button
              type="button"
              variant={!isSingleAutoPaid ? 'primary' : 'secondary'}
              onClick={() => onSetCustomPaidAmount(0)}
              className="text-xs h-11"
            >
              Parcial o pendiente
            </Button>
          </div>

          {!isSingleAutoPaid && (
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#334155]">Monto efectivamente recibido</span>
                <button
                  type="button"
                  onClick={onSyncPaymentToTotal}
                  className="text-[11px] font-semibold text-[#0752CE] hover:underline flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Sincronizar total (S/ {formatAmount(totals.grandTotal)})</span>
                </button>
              </div>
              <div className="flex items-center gap-2">
                <SmartNumberInput
                  value={effectivePayments[0]?.amount ?? 0}
                  min={0}
                  max={999_999}
                  ariaLabel="Monto recibido"
                  onValueChange={(next) => onSetCustomPaidAmount(next)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono font-bold bg-white border border-[#94A3B8] rounded-lg text-[#0F172A] focus:border-[#0752CE] focus:ring-2 focus:ring-[#0752CE]/25 focus:outline-none"
                />
                <span className="text-xs font-semibold text-[#64748B]">SOLES</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Reconciliation strip */}
      <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs space-y-0.5">
          <p className="text-[#64748B]">
            Total nota:{' '}
            <strong className="font-mono text-[#0F172A]">S/ {formatAmount(totals.grandTotal)}</strong>
          </p>
          <p className="text-[#64748B]">
            Recibido:{' '}
            <strong className="font-mono text-[#0F172A]">
              S/ {formatAmount(totalReceived)}
            </strong>
          </p>
        </div>
        <div className="text-right">
          {reconciliation.state === 'exact' && (
            <Badge variant="success" flat={true}>
              Cubierto al 100%
            </Badge>
          )}
          {reconciliation.state === 'due' && (
            <Badge variant="warning" flat={true}>
              Saldo pendiente: S/ {formatAmount(reconciliation.balanceDue)}
            </Badge>
          )}
          {reconciliation.state === 'change' && (
            <Badge variant="primary" flat={true}>
              Vuelto / Exceso: S/ {formatAmount(reconciliation.changeAmount)}
            </Badge>
          )}
        </div>
      </div>

      {/* Collapsible "Más opciones de pago" */}
      <div className="pt-1">
        <button
          type="button"
          aria-expanded={paymentMoreOpen}
          data-testid="payment-more-options-toggle"
          onClick={onTogglePaymentMore}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0752CE] hover:underline transition-colors"
        >
          {paymentMoreOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          <span>
            {paymentMoreOpen
              ? 'Ocultar opciones de pago'
              : 'Más opciones (Condición, pagos divididos, IGV, observaciones)'}
          </span>
          {!paymentMoreOpen && extraPaymentFilledCount > 0 && (
            <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-blue-50 text-[#0752CE] border border-blue-200 rounded-full">
              {extraPaymentFilledCount}
            </span>
          )}
        </button>

        {paymentMoreOpen && (
          <div
            data-testid="payment-more-options-panel"
            className="mt-3 pt-3 border-t border-[#E2E8F0] space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-2">
                Condición de pago
              </label>
              <div className="grid grid-cols-3 gap-2">
                {PAYMENT_CONDITIONS.map((cond) => {
                  const active = paymentCondition === cond;
                  return (
                    <Button
                      key={cond}
                      type="button"
                      variant={active ? 'primary' : 'secondary'}
                      onClick={() => onSetPaymentCondition(cond)}
                      className="text-xs h-10"
                    >
                      {cond}
                    </Button>
                  );
                })}
              </div>
            </div>

            {/* Split Payments List */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#334155]">Pagos y referencias</span>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={onAddPaymentLine}
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                  className="text-xs h-9 px-3"
                >
                  Dividir pago
                </Button>
              </div>

              {effectivePayments.map((p, idx) => (
                <div key={p.id} className="bg-slate-50 border border-[#E2E8F0] rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#64748B] uppercase">
                      Pago #{idx + 1}
                    </span>
                    {effectivePayments.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onRemovePaymentLine(p.id)}
                        className="text-rose-600 hover:text-rose-700 p-1"
                        title="Eliminar línea de pago"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <div className="sm:col-span-4">
                      <SelectField
                        aria-label={`Método pago #${idx + 1}`}
                        value={p.method}
                        onChange={(e) => onUpdatePayment(p.id, { method: e.target.value as PaymentMethod })}
                      >
                        {PAYMENT_METHODS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </SelectField>
                    </div>
                    <div className="sm:col-span-4">
                      <SmartNumberInput
                        value={p.amount}
                        min={0}
                        max={999_999}
                        ariaLabel={`Monto pago #${idx + 1}`}
                        onValueChange={(next) => onUpdatePayment(p.id, { amount: next })}
                        className="w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono font-bold bg-white border border-[#94A3B8] rounded-lg text-[#0F172A] focus:border-[#0752CE] focus:ring-2 focus:ring-[#0752CE]/25 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <InputField
                        type="text"
                        value={p.reference || ''}
                        onChange={(e) => onUpdatePayment(p.id, { reference: e.target.value })}
                        placeholder="N° operación / referencia"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* IGV Breakdown Toggle */}
            <div className="pt-2 border-t border-slate-100">
              <CheckboxField
                checked={showIgvBreakdown}
                onChange={onToggleIgv}
                label="Mostrar desglose de IGV (18%) en nota e impresiones"
                description="Calcula automáticamente la operación gravada y el impuesto"
              />
              {showIgvBreakdown && igvPreview && (
                <div className="mt-2 p-3 bg-blue-50/50 border border-blue-200 rounded-xl text-xs space-y-1 text-[#334155]">
                  <p className="flex justify-between">
                    <span>Op. Gravada:</span>
                    <strong className="font-mono">S/ {formatAmount(igvPreview.taxableBase)}</strong>
                  </p>
                  <p className="flex justify-between">
                    <span>IGV (18%):</span>
                    <strong className="font-mono">S/ {formatAmount(igvPreview.igvAmount)}</strong>
                  </p>
                </div>
              )}
            </div>

            {/* Observations / Notes */}
            <div className="pt-2 border-t border-slate-100">
              <TextareaField
                label="Observaciones o notas adicionales"
                value={notes}
                onChange={(e) => onNotesChange(e.target.value)}
                placeholder="Instrucciones de entrega, garantía, garantías, etc."
                hint="Aparecerá en la sección inferior de la nota"
              />
            </div>

            {/* Annul Note Action */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              {confirmingAnnul ? (
                <div className="flex items-center gap-2 w-full justify-between bg-rose-50 border border-rose-200 p-3 rounded-xl">
                  <span className="text-xs font-semibold text-rose-800">
                    ¿Seguro que deseas {isAnnulled ? 'reactivar' : 'anular'} esta nota?
                  </span>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="danger"
                      onClick={() => {
                        onToggleAnnul(!isAnnulled);
                        onSetConfirmingAnnul(false);
                      }}
                      className="text-xs h-9 px-3"
                    >
                      Sí, {isAnnulled ? 'reactivar' : 'anular'}
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => onSetConfirmingAnnul(false)}
                      className="text-xs h-9 px-3 bg-white"
                    >
                      Cancelar
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => onSetConfirmingAnnul(true)}
                  leftIcon={<Ban className="w-4 h-4" />}
                  className="text-xs h-10"
                >
                  {isAnnulled ? 'Reactivar Nota' : 'Anular Nota'}
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
