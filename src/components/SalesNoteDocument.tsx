import React, { useState } from 'react';
import {
  type SaleNoteDocumentData,
  type SaleNoteStatus,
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

/**
 * Minimalist geometric monochrome TECRUTA emblem rendered when no custom logo is uploaded.
 * Matches the vector emblem drawn in salesNotePdf.ts 1:1.
 */
export function TecrutaMonogram({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect width="40" height="40" rx="6" fill="#111111" />
      <path d="M9 12H31V16.2H22.2V30H17.8V16.2H9V12Z" fill="#FFFFFF" />
      <circle cx="28.5" cy="27.2" r="2.6" fill="#FFFFFF" />
    </svg>
  );
}

function StatusDot({ status }: { status: SaleNoteStatus }) {
  if (status === 'CANCELADO') {
    return <span aria-hidden="true" className="inline-block w-2 h-2 rounded-full bg-[#111111]" />;
  }
  if (status === 'PARCIAL') {
    return (
      <span
        aria-hidden="true"
        className="inline-block w-2 h-2 rounded-full border-[1.5px] border-[#111111] bg-[#404040]/45"
      />
    );
  }
  if (status === 'PENDIENTE') {
    return (
      <span
        aria-hidden="true"
        className="inline-block w-2 h-2 rounded-full border-[1.5px] border-[#111111] bg-white"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="inline-block w-2 h-0.5 bg-[#404040] rounded-full"
    />
  );
}

export function SalesNoteDocument({ note, id }: Props) {
  const [logoFailed, setLogoFailed] = useState(false);

  const docNumber = formatCorrelative(note.series, note.correlative);
  const totals = computeNoteTotals(note.items, note.payments, note.autoSyncSinglePayment);
  const effectivePayments = resolveEffectivePayments(
    note.payments,
    totals.grandTotal,
    note.autoSyncSinglePayment
  );
  const reconciliation = computePaymentReconciliation(totals.grandTotal, totals.totalPaid);
  const igv = note.showIgvBreakdown ? computeIgvBreakdown(totals.grandTotal) : null;

  const companyDisplayName = note.company.name.trim() || 'TECRUTA';
  const companyRuc = note.company.ruc.trim();
  const companyAddress = note.company.addressLine1.trim();
  const companyWebsite = note.company.addressLine2.trim();
  const companyEmail = note.company.email.trim();
  const companyPhone = note.company.phone.trim();
  const customLogo = !logoFailed && note.company.logo ? note.company.logo : '';

  const contactParts = [
    companyPhone ? `Tel: ${companyPhone}` : '',
    companyEmail.toLowerCase(),
    companyWebsite.toLowerCase(),
  ].filter(Boolean);

  const footerContactParts = [
    companyPhone ? `WhatsApp: ${companyPhone}` : '',
    companyWebsite.toLowerCase(),
  ].filter(Boolean);

  const clientDisplayName = note.client.name.trim() || 'CLIENTES VARIOS';

  return (
    <article
      id={id}
      aria-label={`Vista previa de Nota de Venta ${docNumber}`}
      className="sales-note-sheet w-[794px] min-h-[1123px] bg-white text-[#111111] flex flex-col font-sans select-text box-border px-[52px] py-[44px]"
    >
      {/* 1. ENTERPRISE MONOCHROME HEADER */}
      <header className="flex items-start justify-between gap-6 pb-5 border-b border-[#111111]">
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          {customLogo ? (
            <div className="shrink-0 h-11 max-w-[132px] flex items-center justify-start">
              <img
                src={customLogo}
                alt={`Logotipo ${companyDisplayName}`}
                onError={() => setLogoFailed(true)}
                className="max-h-11 max-w-[132px] w-auto object-contain grayscale contrast-125"
              />
            </div>
          ) : (
            <TecrutaMonogram className="w-10 h-10 shrink-0 mt-0.5" />
          )}

          <div className="min-w-0 flex-1 space-y-0.5">
            <h2 className="text-[20px] font-extrabold tracking-[-0.02em] text-[#111111] uppercase leading-tight">
              {companyDisplayName}
            </h2>
            {companyRuc && (
              <p className="text-[11px] font-bold text-[#111111] font-mono tabular-nums tracking-tight">
                RUC {companyRuc}
              </p>
            )}
            {companyAddress && (
              <p className="text-[10.5px] text-[#404040] leading-snug pt-0.5 break-words">
                {companyAddress}
              </p>
            )}
            {contactParts.length > 0 && (
              <p className="text-[10.5px] text-[#404040] leading-snug break-words">
                {contactParts.join('  ·  ')}
              </p>
            )}
          </div>
        </div>

        {/* Refined Crisp Solid Comprobante Frame (No dashed lines, no thick heavy borders) */}
        <div className="shrink-0 w-[238px] border border-[#111111] rounded-[3px] overflow-hidden bg-white">
          <div className="bg-[#111111] text-white text-center py-1.5 px-3">
            <p className="text-[10px] font-bold tracking-[0.18em] uppercase">NOTA DE VENTA</p>
          </div>
          <div className="py-2.5 px-3 text-center bg-white">
            <p className="text-[16px] font-extrabold tracking-tight text-[#111111] font-mono tabular-nums">
              {docNumber}
            </p>
          </div>
        </div>
      </header>

      {/* 2. CLIENT & RECEIPT METADATA (Balanced 2-Column Enterprise Grid) */}
      <section className="grid grid-cols-12 gap-0 py-4 border-b border-[#E5E5E5] text-[11px] leading-snug">
        {/* Left: Client Information */}
        <div className="col-span-7 pr-6 border-r border-[#E5E5E5] space-y-1.5">
          <div className="grid grid-cols-12 gap-2 items-baseline">
            <span className="col-span-3 text-[#404040] font-medium">Cliente</span>
            <span
              className={`col-span-9 font-bold uppercase break-words ${
                note.client.name.trim() ? 'text-[#111111]' : 'text-[#404040]/55 font-medium normal-case'
              }`}
            >
              {note.client.name.trim() ? clientDisplayName : 'Sin especificar'}
            </span>
          </div>

          {note.client.docNumber.trim() && (
            <div className="grid grid-cols-12 gap-2 items-baseline">
              <span className="col-span-3 text-[#404040] font-medium">
                {note.client.docLabel.trim() || 'DNI / RUC'}
              </span>
              <span className="col-span-9 text-[#111111] font-mono tabular-nums font-semibold">
                {note.client.docNumber.trim()}
              </span>
            </div>
          )}

          {note.client.phone.trim() && (
            <div className="grid grid-cols-12 gap-2 items-baseline">
              <span className="col-span-3 text-[#404040] font-medium">Teléfono</span>
              <span className="col-span-9 text-[#111111] font-mono tabular-nums">
                {note.client.phone.trim()}
              </span>
            </div>
          )}

          {note.client.address.trim() && (
            <div className="grid grid-cols-12 gap-2 items-baseline">
              <span className="col-span-3 text-[#404040] font-medium">Dirección</span>
              <span className="col-span-9 text-[#404040] break-words">
                {note.client.address.trim()}
              </span>
            </div>
          )}
        </div>

        {/* Right: Dates, Status & Seller */}
        <div className="col-span-5 pl-6 space-y-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[#404040] font-medium whitespace-nowrap shrink-0">
              Emisión
            </span>
            <span
              data-testid="sales-note-issue-datetime"
              className="text-[#111111] font-mono tabular-nums whitespace-nowrap text-right"
            >
              {note.issueDateTime}
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[#404040] font-medium whitespace-nowrap shrink-0">
              Vencimiento
            </span>
            <span className="text-[#111111] font-mono tabular-nums whitespace-nowrap text-right">
              {note.dueDate}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-[#404040] font-medium whitespace-nowrap shrink-0">
              Estado
            </span>
            <span
              className={`inline-flex items-center gap-1.5 font-bold uppercase tracking-[0.06em] text-[10.5px] text-[#111111] ${
                note.client.status === 'ANULADO' ? 'line-through text-[#404040]' : ''
              }`}
            >
              <StatusDot status={note.client.status} />
              <span>{note.client.status}</span>
            </span>
          </div>

          {note.seller.trim() && (
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[#404040] font-medium whitespace-nowrap shrink-0">
                Vendedor
              </span>
              <span className="text-[#111111] font-medium text-right break-words">
                {note.seller.trim()}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* 3. PRODUCTS TABLE (8 Columns, Fine Solid Hairlines, Zero Overlap) */}
      <section className="mt-5">
        <table className="w-full table-fixed border-collapse text-[10.5px]">
          <colgroup>
            <col className="w-[14.8%]" />
            <col className="w-[6.6%]" />
            <col className="w-[6.6%]" />
            <col className="w-[35.2%]" />
            <col className="w-[9.9%]" />
            <col className="w-[9.1%]" />
            <col className="w-[7.9%]" />
            <col className="w-[9.9%]" />
          </colgroup>
          <thead>
            <tr className="bg-[#F5F5F5] border-y border-[#111111] text-[#111111] text-[9.5px] tracking-[0.05em]">
              <th className="py-2.5 pl-2 pr-1.5 text-left font-bold uppercase">COD.</th>
              <th className="py-2.5 px-1 text-center font-bold uppercase">CANT.</th>
              <th className="py-2.5 px-1 text-center font-bold uppercase">UND.</th>
              <th className="py-2.5 px-2 text-left font-bold uppercase">DESCRIPCIÓN</th>
              <th className="py-2.5 px-1.5 text-left font-bold uppercase">MARCA</th>
              <th className="py-2.5 px-1.5 text-right font-bold uppercase">P.UNIT</th>
              <th className="py-2.5 px-1.5 text-right font-bold uppercase">DTO.</th>
              <th className="py-2.5 pl-1.5 pr-2 text-right font-bold uppercase">TOTAL</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5E5] border-b border-[#111111]">
            {note.items.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 px-4 text-center text-[#404040]/60 text-[11px]">
                  Agrega productos desde el panel izquierdo para visualizar el detalle de tu Nota de Venta.
                </td>
              </tr>
            ) : (
              note.items.map((item) => {
                const computed = computeItemTotals(item);
                return (
                  <tr key={item.id} className="bg-white align-top">
                    <td className="py-2.5 pl-2 pr-1.5 font-mono text-[9.5px] font-medium text-[#404040] break-all leading-snug">
                      {item.sku || '—'}
                    </td>
                    <td className="py-2.5 px-1 text-center font-mono tabular-nums font-bold text-[#111111]">
                      {item.quantity}
                    </td>
                    <td className="py-2.5 px-1 text-center uppercase text-[9.5px] text-[#404040]">
                      {item.unit || 'NIU'}
                    </td>
                    <td className="py-2.5 px-2 text-[#111111] font-semibold uppercase leading-snug break-words overflow-hidden">
                      {item.description || 'PRODUCTO'}
                    </td>
                    <td className="py-2.5 px-1.5 uppercase text-[9.5px] text-[#404040] break-words leading-snug">
                      {item.brand || '—'}
                    </td>
                    <td className="py-2.5 px-1.5 text-right font-mono tabular-nums text-[#111111] whitespace-nowrap">
                      {formatAmount(item.unitPrice)}
                    </td>
                    <td
                      className={`py-2.5 px-1.5 text-right font-mono tabular-nums whitespace-nowrap ${
                        computed.discountAmount > 0
                          ? 'text-[#111111] font-semibold'
                          : 'text-[#404040]/50'
                      }`}
                    >
                      {computed.discountAmount > 0
                        ? `-${formatAmount(computed.discountAmount)}`
                        : '0.00'}
                    </td>
                    <td className="py-2.5 pl-1.5 pr-2 text-right font-mono tabular-nums font-bold text-[#111111] whitespace-nowrap">
                      {formatAmount(computed.lineTotal)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </section>

      {/* 4. PAYMENT INFORMATION (Left) & ECONOMIC SUMMARY (Right) */}
      <section className="grid grid-cols-12 gap-7 items-start mt-6 text-[11px]">
        {/* Left: Payment Info & Observations */}
        <div className="col-span-7 space-y-3.5">
          <div className="space-y-2">
            <div className="flex items-center justify-between pb-1.5 border-b border-[#E5E5E5]">
              <h3 className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-[#404040]">
                INFORMACIÓN DE PAGO
              </h3>
              <span className="text-[10px] font-mono tabular-nums text-[#404040]">
                {totals.totalUnits} {totals.totalUnits === 1 ? 'unidad' : 'unidades'}
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-2 text-[11px]">
              <span className="text-[#404040]">Condición de pago</span>
              <span className="font-semibold text-[#111111]">{note.paymentCondition}</span>
            </div>

            <div className="space-y-1 pt-0.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#404040]">
                Métodos utilizados
              </p>
              <ul className="space-y-1">
                {effectivePayments.map((payment) => (
                  <li
                    key={payment.id}
                    className="flex items-baseline justify-between gap-3 text-[11px]"
                  >
                    <span className="text-[#111111] min-w-0 break-words">
                      <span className="font-semibold">{payment.method}</span>
                      {payment.reference?.trim() ? (
                        <span className="text-[#404040] text-[10px]">
                          {' '}
                          · Ref. {payment.reference.trim()}
                        </span>
                      ) : null}
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-[#111111] whitespace-nowrap shrink-0">
                      S/ {formatAmount(payment.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-1.5 border-t border-[#E5E5E5] space-y-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[#404040]">Total recibido</span>
                <span className="font-mono tabular-nums font-bold text-[#111111]">
                  S/ {formatAmount(totals.totalPaid)}
                </span>
              </div>

              {!note.autoSyncSinglePayment && reconciliation.state === 'due' && (
                <div className="flex items-baseline justify-between gap-2 px-2.5 py-1.5 bg-[#F5F5F5] border border-[#111111]/25 rounded-[3px]">
                  <span className="font-bold text-[#111111] text-[10.5px] uppercase tracking-[0.04em]">
                    Saldo pendiente
                  </span>
                  <span className="font-mono tabular-nums font-extrabold text-[#111111]">
                    S/ {formatAmount(reconciliation.balanceDue)}
                  </span>
                </div>
              )}

              {!note.autoSyncSinglePayment && reconciliation.state === 'change' && (
                <div className="flex items-baseline justify-between gap-2 px-2.5 py-1.5 bg-[#F5F5F5] border border-[#E5E5E5] rounded-[3px]">
                  <span className="font-semibold text-[#404040] text-[10.5px]">Vuelto</span>
                  <span className="font-mono tabular-nums font-bold text-[#111111]">
                    S/ {formatAmount(reconciliation.changeAmount)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {note.notes.trim() && (
            <div className="bg-[#F5F5F5] border border-[#E5E5E5] border-l-2 border-l-[#111111] rounded-[3px] px-3.5 py-2.5 space-y-1">
              <p className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-[#111111]">
                Observaciones
              </p>
              <p className="text-[10.5px] text-[#404040] whitespace-pre-wrap leading-relaxed break-words">
                {note.notes.trim()}
              </p>
            </div>
          )}
        </div>

        {/* Right: Economic Summary */}
        <div className="col-span-5 space-y-2">
          <div className="pb-1.5 border-b border-[#E5E5E5]">
            <h3 className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-[#404040]">
              RESUMEN ECONÓMICO
            </h3>
          </div>

          <div className="space-y-1.5 px-0.5">
            <div className="flex items-baseline justify-between gap-2 text-[#404040]">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums font-semibold text-[#111111]">
                S/ {formatAmount(totals.subtotalGross)}
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-2 text-[#404040]">
              <span>Descuentos</span>
              <span
                className={`font-mono tabular-nums ${
                  totals.totalDiscount > 0
                    ? 'font-semibold text-[#111111]'
                    : 'text-[#404040]/60'
                }`}
              >
                {totals.totalDiscount > 0
                  ? `- S/ ${formatAmount(totals.totalDiscount)}`
                  : 'S/ 0.00'}
              </span>
            </div>

            {igv && (
              <div className="pt-1.5 mt-1.5 border-t border-[#E5E5E5] space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-[#404040]">
                  <span>Op. Gravada</span>
                  <span className="font-mono tabular-nums font-semibold text-[#111111]">
                    S/ {formatAmount(igv.taxableBase)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2 text-[#404040]">
                  <span>IGV (18%)</span>
                  <span className="font-mono tabular-nums font-semibold text-[#111111]">
                    S/ {formatAmount(igv.igvAmount)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Highlighted Total Bar */}
          <div className="mt-2.5 bg-[#111111] text-white rounded-[3px] px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-bold uppercase tracking-[0.1em]">
              TOTAL A PAGAR
            </span>
            <span className="text-[16px] font-extrabold font-mono tabular-nums tracking-tight whitespace-nowrap">
              S/ {formatAmount(totals.grandTotal)}
            </span>
          </div>
        </div>
      </section>

      {/* 5. ENTERPRISE FOOTER (Pinned cleanly to bottom of A4 sheet) */}
      <footer className="mt-auto pt-6">
        <div className="pt-3 border-t border-[#E5E5E5] flex items-center justify-between gap-4 text-[10px] text-[#404040]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-bold uppercase tracking-[0.06em] text-[#111111] shrink-0">
              {companyDisplayName}
            </span>
            {footerContactParts.length > 0 && (
              <>
                <span aria-hidden="true" className="text-[#E5E5E5]">|</span>
                <span className="truncate font-mono text-[9.5px]">
                  {footerContactParts.join('  ·  ')}
                </span>
              </>
            )}
          </div>
          <span className="shrink-0 text-[#404040]">
            Gracias por su preferencia
          </span>
        </div>
      </footer>
    </article>
  );
}
