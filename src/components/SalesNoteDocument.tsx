import React from 'react';
import {
  type SaleNoteDocumentData,
  computeIgvBreakdown,
  computeItemTotals,
  computeNoteTotals,
  computePaymentReconciliation,
  formatAmount,
  formatCorrelative,
  resolveEffectivePayments,
} from '../lib/salesNote';

type Props = {
  note: SaleNoteDocumentData;
  id?: string;
};

export function SalesNoteDocument({ note, id }: Props) {
  const docNumber = formatCorrelative(note.series, note.correlative);
  const totals = computeNoteTotals(note.items, note.payments, note.autoSyncSinglePayment);
  const effectivePayments = resolveEffectivePayments(
    note.payments,
    totals.grandTotal,
    note.autoSyncSinglePayment
  );
  const reconciliation = computePaymentReconciliation(totals.grandTotal, totals.totalPaid);
  const igv = note.showIgvBreakdown ? computeIgvBreakdown(totals.grandTotal) : null;

  const contactBits = [
    note.company.email.trim().toUpperCase(),
    note.company.phone.trim() ? `TEL: ${note.company.phone.trim()}` : '',
  ].filter(Boolean);

  const clientDisplayName = note.client.name.trim() || 'CLIENTES VARIOS';
  const companyDisplayName = note.company.name.trim() || 'TECRUTA';

  return (
    <article
      id={id}
      aria-label={`Vista previa de Nota de Venta ${docNumber}`}
      className="sales-note-sheet bg-white text-black border border-neutral-300 rounded-xl shadow-xs overflow-hidden text-[11px] leading-snug font-sans select-text"
    >
      <div className="p-5 sm:p-6 space-y-4">
        {/* 1. CLASSIC IMPROVED HEADER (100% Black & White) */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-3.5 border-b border-neutral-300">
          <div className="min-w-0 flex-1 space-y-0.5">
            <h2 className="text-[19px] font-extrabold tracking-tight text-black uppercase leading-tight">
              {companyDisplayName}
            </h2>
            {note.company.ruc.trim() && (
              <p className="text-[11px] font-bold text-black font-mono tabular-nums">
                RUC {note.company.ruc.trim()}
              </p>
            )}
            {note.company.addressLine1.trim() && (
              <p className="text-[10px] text-neutral-700 uppercase pt-0.5">
                {note.company.addressLine1.trim()}
              </p>
            )}
            {note.company.addressLine2.trim() && (
              <p className="text-[10px] text-neutral-700 uppercase">
                {note.company.addressLine2.trim()}
              </p>
            )}
            {contactBits.length > 0 && (
              <p className="text-[10px] text-neutral-700 font-medium uppercase">
                {contactBits.join(' · ')}
              </p>
            )}
          </div>

          {/* Classic Refined Dashed Comprobante Frame */}
          <div className="shrink-0 border-[1.5px] border-dashed border-black rounded-sm px-5 py-3 text-center min-w-[205px] bg-white">
            <p className="text-[10.5px] font-extrabold tracking-[0.12em] text-black uppercase">
              NOTA DE VENTA
            </p>
            <div className="my-1.5 border-t border-neutral-300" />
            <p className="text-[15px] font-extrabold tracking-tight text-black font-mono tabular-nums">
              {docNumber}
            </p>
          </div>
        </div>

        {/* 2. CLASSIC 2-COLUMN CLIENT & RECEIPT METADATA */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-x-5 gap-y-1.5 text-[10.5px]">
          <div className="sm:col-span-6 space-y-1">
            <div className="grid grid-cols-12 gap-2">
              <span className="col-span-4 text-neutral-600 font-medium">Cliente:</span>
              <span
                className={`col-span-8 font-bold uppercase break-words ${
                  note.client.name.trim() ? 'text-black' : 'text-neutral-400'
                }`}
              >
                {note.client.name.trim() ? clientDisplayName : 'Sin especificar'}
              </span>
            </div>

            {note.client.docNumber.trim() && (
              <div className="grid grid-cols-12 gap-2">
                <span className="col-span-4 text-neutral-600 font-medium">
                  {(note.client.docLabel.trim() || 'DNI / RUC') + ':'}
                </span>
                <span className="col-span-8 text-black font-mono tabular-nums font-semibold">
                  {note.client.docNumber.trim()}
                </span>
              </div>
            )}

            {note.client.address.trim() && (
              <div className="grid grid-cols-12 gap-2">
                <span className="col-span-4 text-neutral-600 font-medium">Dirección:</span>
                <span className="col-span-8 text-neutral-900 break-words">
                  {note.client.address.trim()}
                </span>
              </div>
            )}

            {note.client.phone.trim() && (
              <div className="grid grid-cols-12 gap-2">
                <span className="col-span-4 text-neutral-600 font-medium">Teléfono:</span>
                <span className="col-span-8 text-black font-mono tabular-nums">
                  {note.client.phone.trim()}
                </span>
              </div>
            )}

            <div className="grid grid-cols-12 gap-2">
              <span className="col-span-4 text-neutral-600 font-medium">Estado:</span>
              <span
                className={`col-span-8 font-extrabold uppercase tracking-wide text-black ${
                  note.client.status === 'ANULADO' ? 'line-through' : ''
                }`}
              >
                {note.client.status}
              </span>
            </div>
          </div>

          <div className="sm:col-span-6 space-y-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-neutral-600 font-medium whitespace-nowrap shrink-0">
                Fecha de emisión:
              </span>
              <span
                data-testid="sales-note-issue-datetime"
                className="text-black font-mono tabular-nums whitespace-nowrap text-right"
              >
                {note.issueDateTime}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-neutral-600 font-medium whitespace-nowrap shrink-0">
                Fecha Vencimiento:
              </span>
              <span className="text-black font-mono tabular-nums whitespace-nowrap text-right">
                {note.dueDate}
              </span>
            </div>
            {note.seller.trim() && (
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-neutral-600 font-medium whitespace-nowrap shrink-0">
                  Vendedor:
                </span>
                <span className="text-black font-medium break-words text-right">
                  {note.seller.trim()}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* 3. IMPROVED CLASSIC 8-COLUMN TABLE (Pure Black & White, Fixed Grid without redundant MODELO) */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] table-fixed border-collapse text-[9.5px]">
            <colgroup>
              <col className="w-[17%]" />
              <col className="w-[6%]" />
              <col className="w-[6%]" />
              <col className="w-[34%]" />
              <col className="w-[10%]" />
              <col className="w-[9%]" />
              <col className="w-[8%]" />
              <col className="w-[10%]" />
            </colgroup>
            <thead>
              <tr className="border-y-[1.5px] border-black bg-neutral-100/70 text-black text-[9px]">
                <th className="py-2 pl-1.5 pr-1 text-left font-extrabold uppercase">COD.</th>
                <th className="py-2 px-0.5 text-center font-extrabold uppercase">CANT.</th>
                <th className="py-2 px-0.5 text-center font-extrabold uppercase">UND.</th>
                <th className="py-2 px-1 text-left font-extrabold uppercase">DESCRIPCIÓN</th>
                <th className="py-2 px-1 text-left font-extrabold uppercase">MARCA</th>
                <th className="py-2 px-1 text-right font-extrabold uppercase">P.UNIT</th>
                <th className="py-2 px-1 text-right font-extrabold uppercase">DTO.</th>
                <th className="py-2 pl-1 pr-1.5 text-right font-extrabold uppercase">TOTAL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dashed divide-neutral-300 border-b-[1.5px] border-black">
              {note.items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-9 px-4 text-center text-neutral-400 text-[10.5px]">
                    Agrega productos desde el buscador izquierdo para generar tu Nota de Venta.
                  </td>
                </tr>
              ) : (
                note.items.map((item) => {
                  const computed = computeItemTotals(item);
                  return (
                    <tr key={item.id} className="bg-white align-top">
                      <td className="py-2 pl-1.5 pr-1 font-mono text-[8.5px] font-semibold text-neutral-800 break-all leading-tight">
                        {item.sku || '-'}
                      </td>
                      <td className="py-2 px-0.5 text-center font-mono tabular-nums font-bold text-black">
                        {item.quantity}
                      </td>
                      <td className="py-2 px-0.5 text-center uppercase text-neutral-700">
                        {item.unit || 'NIU'}
                      </td>
                      <td className="py-2 px-1 uppercase text-black font-semibold leading-tight break-words">
                        {item.description || 'PRODUCTO'}
                      </td>
                      <td className="py-2 px-1 uppercase text-neutral-800 break-words leading-tight">
                        {item.brand || '-'}
                      </td>
                      <td className="py-2 px-1 text-right font-mono tabular-nums text-neutral-900 whitespace-nowrap">
                        {formatAmount(item.unitPrice)}
                      </td>
                      <td
                        className={`py-2 px-1 text-right font-mono tabular-nums whitespace-nowrap ${
                          computed.discountAmount > 0
                            ? 'text-black font-bold'
                            : 'text-neutral-500'
                        }`}
                      >
                        {computed.discountAmount > 0
                          ? `-${formatAmount(computed.discountAmount)}`
                          : '0.00'}
                      </td>
                      <td className="py-2 pl-1 pr-1.5 text-right font-mono tabular-nums font-extrabold text-black whitespace-nowrap">
                        {formatAmount(computed.lineTotal)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* 4. CLASSIC BOTTOM SPLIT: Payment Details (Left) + Monochrome Totals (Right) */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start pt-0.5">
          <div className="sm:col-span-7 space-y-2.5 text-[10.5px]">
            <p className="font-extrabold text-black font-mono tabular-nums">
              Productos: {totals.totalUnits}
            </p>

            <div className="space-y-1">
              <p className="text-black">
                <span className="font-extrabold uppercase">CONDICIÓN DE PAGO:</span>{' '}
                <span className="font-medium">{note.paymentCondition}</span>
              </p>
              <p className="font-extrabold uppercase text-black">PAGOS:</p>
              <ul className="space-y-0.5 pl-1 text-neutral-900">
                {effectivePayments.map((payment) => (
                  <li key={payment.id} className="font-mono tabular-nums">
                    • <span className="font-sans font-semibold">{payment.method}</span> - S/{' '}
                    {formatAmount(payment.amount)}
                    {payment.reference?.trim() ? (
                      <span className="font-sans text-neutral-600">
                        {' '}
                        ({payment.reference.trim()})
                      </span>
                    ) : null}
                  </li>
                ))}
                {!note.autoSyncSinglePayment && reconciliation.state === 'due' && (
                  <li className="font-mono tabular-nums font-bold text-black">
                    • Saldo pendiente - S/ {formatAmount(reconciliation.balanceDue)}
                  </li>
                )}
                {!note.autoSyncSinglePayment && reconciliation.state === 'change' && (
                  <li className="font-mono tabular-nums font-bold text-black">
                    • Vuelto - S/ {formatAmount(reconciliation.changeAmount)}
                  </li>
                )}
              </ul>
            </div>

            {note.notes.trim() && (
              <div className="border border-neutral-300 rounded-sm px-3 py-2 space-y-0.5 bg-neutral-50/70">
                <p className="text-[9.5px] font-extrabold uppercase tracking-wide text-black">
                  Observaciones:
                </p>
                <p className="text-neutral-800 whitespace-pre-wrap">{note.notes.trim()}</p>
              </div>
            )}
          </div>

          <div className="sm:col-span-5 space-y-1.5 text-[10.5px]">
            {(totals.totalDiscount > 0 || igv) && (
              <div className="space-y-1 px-1 pb-1">
                {totals.totalDiscount > 0 && (
                  <>
                    <div className="flex items-center justify-between text-neutral-700">
                      <span>Subtotal:</span>
                      <span className="font-mono tabular-nums font-semibold text-black">
                        S/ {formatAmount(totals.subtotalGross)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-neutral-900 font-semibold">
                      <span>Descuento total:</span>
                      <span className="font-mono tabular-nums font-bold text-black">
                        - S/ {formatAmount(totals.totalDiscount)}
                      </span>
                    </div>
                  </>
                )}
                {igv && (
                  <>
                    <div
                      className={`flex items-center justify-between text-neutral-700 ${
                        totals.totalDiscount > 0 ? 'pt-1 border-t border-dashed border-neutral-300' : ''
                      }`}
                    >
                      <span>Op. Gravada:</span>
                      <span className="font-mono tabular-nums font-semibold text-black">
                        S/ {formatAmount(igv.taxableBase)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-neutral-700">
                      <span>IGV (18%):</span>
                      <span className="font-mono tabular-nums font-semibold text-black">
                        S/ {formatAmount(igv.igvAmount)}
                      </span>
                    </div>
                  </>
                )}
              </div>
            )}
            <div className="border-[1.5px] border-black rounded-sm px-3 py-2 bg-neutral-100/80 flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-extrabold uppercase tracking-wide text-black">
                TOTAL A PAGAR:
              </span>
              <span className="text-[13.5px] font-extrabold font-mono tabular-nums text-black">
                S/ {formatAmount(totals.grandTotal)}
              </span>
            </div>
          </div>
        </div>

        {/* 5. MONOCHROME FOOTER */}
        <div className="pt-2.5 border-t border-neutral-300 flex flex-wrap items-center justify-between gap-2 text-[9.5px] text-neutral-600">
          <span>
            {companyDisplayName} · Nota de venta interna · Gracias por su preferencia
          </span>
          {note.company.addressLine2.trim() && (
            <span className="font-mono uppercase text-neutral-700">
              {note.company.addressLine2.trim()}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
