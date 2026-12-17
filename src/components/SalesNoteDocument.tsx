import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { formatPhoneDisplay } from '../lib/catalog';
import {
  type SaleNoteDocumentData,
  type SaleNoteItem,
  buildSalesNoteWhatsappUrl,
  computeIgvBreakdown,
  computeItemTotals,
  computeNoteTotals,
  computePaymentReconciliation,
  extractPrimaryWhatsappDigits,
  formatAmount,
  formatCorrelative,
  formatItemBrandForDisplay,
  formatNoteDateDisplay,
  formatSaleNoteStatusLabel,
  formatUnitForDisplay,
  getVisibleTableColumns,
  paginateSalesNoteItems,
  resolveEffectivePayments,
  shouldShowDueDate,
  shouldShowHowToPayBlock,
} from '../lib/salesNote';

type Props = {
  note: SaleNoteDocumentData;
  id?: string;
};

/**
 * Minimalist geometric charcoal TECRUTA emblem rendered when no custom logo is uploaded.
 * Matches the vector emblem drawn in salesNotePdf.ts 1:1 (#2B2B2B).
 */
export function TecrutaMonogram({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect width="40" height="40" rx="6" fill="#2B2B2B" />
      <path d="M9 12H31V16.2H22.2V30H17.8V16.2H9V12Z" fill="#FFFFFF" />
      <circle cx="28.5" cy="27.2" r="2.6" fill="#FFFFFF" />
    </svg>
  );
}

type TableColSpec = {
  key: 'sku' | 'qty' | 'unit' | 'desc' | 'brand' | 'price' | 'dto' | 'total';
  label: string;
  widthPct: number;
  align: 'left' | 'center' | 'right';
};

function buildTableColumnSpecs(items: SaleNoteItem[], companyName: string): TableColSpec[] {
  const { showSku, showDiscount, showBrand } = getVisibleTableColumns(items, companyName);

  // Exact mm widths totaling 182mm (matching salesNotePdf.ts 1:1)
  const skuMm = showSku ? 24 : 0;
  const qtyMm = 12;
  const unitMm = 12.5;
  const brandMm = showBrand ? 19 : 0;
  const priceMm = 19;
  const dtoMm = showDiscount ? 16 : 0;
  const totalMm = 21;
  const descMm = 182 - (skuMm + qtyMm + unitMm + brandMm + priceMm + dtoMm + totalMm);

  const toPct = (mm: number) => Number(((mm / 182) * 100).toFixed(2));

  const cols: TableColSpec[] = [];
  if (showSku) cols.push({ key: 'sku', label: 'COD.', widthPct: toPct(skuMm), align: 'left' });
  cols.push({ key: 'qty', label: 'CANT.', widthPct: toPct(qtyMm), align: 'center' });
  cols.push({ key: 'unit', label: 'UND.', widthPct: toPct(unitMm), align: 'center' });
  cols.push({ key: 'desc', label: 'DESCRIPCIÓN', widthPct: toPct(descMm), align: 'left' });
  if (showBrand) cols.push({ key: 'brand', label: 'MARCA', widthPct: toPct(brandMm), align: 'left' });
  cols.push({ key: 'price', label: 'P.UNIT', widthPct: toPct(priceMm), align: 'right' });
  if (showDiscount) cols.push({ key: 'dto', label: 'DTO.', widthPct: toPct(dtoMm), align: 'right' });
  cols.push({ key: 'total', label: 'TOTAL', widthPct: toPct(totalMm), align: 'right' });
  return cols;
}

export function SalesNoteDocument({ note, id }: Props) {
  const [logoFailed, setLogoFailed] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  // Reset logo failure state when logo changes
  useEffect(() => {
    setLogoFailed(false);
  }, [note.company.logo]);

  const docNumber = formatCorrelative(note.series, note.correlative);
  const totals = computeNoteTotals(note.items, note.payments, note.autoSyncSinglePayment);
  const effectivePayments = resolveEffectivePayments(
    note.payments,
    totals.grandTotal,
    note.autoSyncSinglePayment
  );
  const reconciliation = computePaymentReconciliation(totals.grandTotal, totals.totalPaid);
  const igv = note.showIgvBreakdown ? computeIgvBreakdown(totals.grandTotal) : null;
  const showHowToPay = shouldShowHowToPayBlock(note, totals, reconciliation);

  const companyDisplayName = note.company.name.trim() || 'TECRUTA';
  const companyTagline = (note.company.tagline || '').trim();
  const companyRuc = note.company.ruc.trim();
  const companyAddress = note.company.addressLine1.trim();
  const companyWebsite = note.company.addressLine2.trim().toLowerCase();
  const companyEmail = note.company.email.trim().toLowerCase();
  const companyPhone = note.company.phone.trim();
  const companyYapePlin = (note.company.yapePlin || '').trim();
  const companyBankAccounts = (note.company.bankAccounts || '').trim();
  const companyWarranty = (note.company.warrantyText || '').trim();
  const customLogo = !logoFailed && note.company.logo ? note.company.logo : '';

  const issueDateDisplay = formatNoteDateDisplay(note.issueDateTime);
  const dueDateDisplay = formatNoteDateDisplay(note.dueDate);
  const showDueDate = shouldShowDueDate(note);
  const statusLabel = formatSaleNoteStatusLabel(note.client.status);
  const isAnnulled = note.client.status === 'ANULADO';

  const whatsappUrl = useMemo(
    () => buildSalesNoteWhatsappUrl(companyPhone, docNumber, companyDisplayName),
    [companyPhone, docNumber, companyDisplayName]
  );

  const primaryWhatsappDisplay = useMemo(() => {
    const digits = extractPrimaryWhatsappDigits(companyPhone);
    if (!digits) return '';
    return formatPhoneDisplay(digits.startsWith('51') && digits.length === 11 ? digits.slice(2) : digits);
  }, [companyPhone]);

  useEffect(() => {
    let active = true;
    if (!whatsappUrl) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(whatsappUrl, {
      width: 180,
      margin: 1,
      color: {
        dark: '#2B2B2B',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [whatsappUrl]);

  const webEmailLine = [companyWebsite, companyEmail].filter(Boolean).join('  ·  ');

  const footerContactParts = [companyWebsite, companyPhone].filter(Boolean);

  const clientDisplayName = note.client.name.trim();
  const columns = useMemo(
    () => buildTableColumnSpecs(note.items, companyDisplayName),
    [note.items, companyDisplayName]
  );
  const descCol = columns.find((c) => c.key === 'desc');
  const approxDescChars = Math.max(28, Math.round(((descCol?.widthPct || 40) / 100) * 96));

  const itemPages = useMemo(
    () => paginateSalesNoteItems(note.items, approxDescChars),
    [note.items, approxDescChars]
  );
  const totalPages = itemPages.length;

  const pendingAmountToPay =
    !note.autoSyncSinglePayment && reconciliation.state === 'due'
      ? reconciliation.balanceDue
      : note.client.status === 'PENDIENTE'
        ? totals.grandTotal
        : 0;

  const renderTable = (pageItems: SaleNoteItem[], isFirstPage: boolean) => (
    <table className="w-full table-fixed border-collapse text-[10.5px]">
      <colgroup>
        {columns.map((col) => (
          <col key={col.key} style={{ width: `${col.widthPct}%` }} />
        ))}
      </colgroup>
      <thead>
        <tr className="bg-[#F3F3F3] border-y border-[#DDDDDD] text-[#2B2B2B] text-[9.5px] tracking-[0.05em]">
          {columns.map((col, idx) => (
            <th
              key={col.key}
              className={`py-2.5 font-bold uppercase ${
                col.align === 'right'
                  ? 'text-right'
                  : col.align === 'center'
                    ? 'text-center'
                    : 'text-left'
              } ${idx === 0 ? 'pl-2.5 pr-1.5' : idx === columns.length - 1 ? 'pl-1.5 pr-2.5' : 'px-1.5'}`}
            >
              {col.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-[#DDDDDD] border-b border-[#DDDDDD]">
        {pageItems.length === 0 && isFirstPage ? (
          <tr>
            <td
              colSpan={columns.length}
              className="py-12 px-4 text-center text-[#6B6B6B] text-[11px]"
            >
              Agrega productos para visualizar el detalle de tu Nota de Venta.
            </td>
          </tr>
        ) : (
          pageItems.map((item) => {
            const computed = computeItemTotals(item);
            return (
              <tr key={item.id} className="bg-white align-top">
                {columns.map((col, idx) => {
                  const padClass =
                    idx === 0
                      ? 'pl-2.5 pr-1.5'
                      : idx === columns.length - 1
                        ? 'pl-1.5 pr-2.5'
                        : 'px-1.5';

                  if (col.key === 'sku') {
                    return (
                      <td
                        key={col.key}
                        className={`py-2.5 ${padClass} font-mono text-[9.5px] text-[#6B6B6B] break-all leading-snug`}
                      >
                        {item.sku || '—'}
                      </td>
                    );
                  }
                  if (col.key === 'qty') {
                    return (
                      <td
                        key={col.key}
                        className={`py-2.5 ${padClass} text-center font-mono tabular-nums font-bold text-[#2B2B2B]`}
                      >
                        {item.quantity}
                      </td>
                    );
                  }
                  if (col.key === 'unit') {
                    return (
                      <td
                        key={col.key}
                        className={`py-2.5 ${padClass} text-center uppercase text-[9.5px] text-[#6B6B6B]`}
                      >
                        {formatUnitForDisplay(item.unit)}
                      </td>
                    );
                  }
                  if (col.key === 'desc') {
                    return (
                      <td
                        key={col.key}
                        className={`py-2.5 ${padClass} text-[#2B2B2B] font-semibold leading-snug break-words overflow-hidden`}
                      >
                        {(item.description || '').trim()}
                      </td>
                    );
                  }
                  if (col.key === 'brand') {
                    const visibleBrand = formatItemBrandForDisplay(item.brand, companyDisplayName);
                    return (
                      <td
                        key={col.key}
                        className={`py-2.5 ${padClass} uppercase text-[9.5px] text-[#6B6B6B] break-words leading-snug`}
                      >
                        {visibleBrand}
                      </td>
                    );
                  }
                  if (col.key === 'price') {
                    return (
                      <td
                        key={col.key}
                        className={`py-2.5 ${padClass} text-right font-mono tabular-nums text-[#2B2B2B] whitespace-nowrap`}
                      >
                        {formatAmount(item.unitPrice)}
                      </td>
                    );
                  }
                  if (col.key === 'dto') {
                    return (
                      <td
                        key={col.key}
                        className={`py-2.5 ${padClass} text-right font-mono tabular-nums whitespace-nowrap ${
                          computed.discountAmount > 0 ? 'text-[#2B2B2B] font-semibold' : 'text-[#6B6B6B]/60'
                        }`}
                      >
                        {computed.discountAmount > 0
                          ? `-${formatAmount(computed.discountAmount)}`
                          : '0.00'}
                      </td>
                    );
                  }
                  return (
                    <td
                      key={col.key}
                      className={`py-2.5 ${padClass} text-right font-mono tabular-nums font-bold text-[#2B2B2B] whitespace-nowrap`}
                    >
                      {formatAmount(computed.lineTotal)}
                    </td>
                  );
                })}
              </tr>
            );
          })
        )}
      </tbody>
    </table>
  );

  return (
    <div id={id} translate="no" className="notranslate space-y-4 print:space-y-0">
      {itemPages.map((pageItems, pageIdx) => {
        const isFirstPage = pageIdx === 0;
        const isLastPage = pageIdx === totalPages - 1;
        const pageNumber = pageIdx + 1;

        return (
          <article
            key={`page-${pageNumber}`}
            aria-label={`Vista previa de Nota de Venta ${docNumber}${totalPages > 1 ? ` — Página ${pageNumber} de ${totalPages}` : ''}`}
            data-testid={`sales-note-page-${pageNumber}`}
            className={`sales-note-sheet w-[794px] min-h-[1123px] bg-white text-[#2B2B2B] flex flex-col font-sans select-text box-border px-[52px] py-[44px] ${
              pageIdx > 0 ? 'border-t border-[#DDDDDD] print:border-0' : ''
            }`}
          >
            {/* 1. HEADER (Full on Page 1, Compact Continuation on Page 2+) */}
            {isFirstPage ? (
              <header className="flex items-start justify-between gap-6 pb-5 border-b border-[#DDDDDD]">
                <div className="flex items-start gap-4 min-w-0 flex-1">
                  {customLogo ? (
                    <div className="shrink-0 h-14 max-w-[164px] flex items-center justify-start">
                      <img
                        src={customLogo}
                        alt={`Logotipo ${companyDisplayName}`}
                        onError={() => setLogoFailed(true)}
                        className="max-h-14 max-w-[164px] w-auto object-contain grayscale brightness-[1.14] contrast-[0.9]"
                      />
                    </div>
                  ) : (
                    <TecrutaMonogram className="w-[52px] h-[52px] shrink-0 mt-0.5" />
                  )}

                  <div className="min-w-0 flex-1 space-y-0.5 pt-0.5">
                    <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[#2B2B2B] uppercase leading-tight break-words">
                      {companyDisplayName}
                    </h2>
                    {companyTagline && (
                      <p className="text-[11px] font-medium text-[#6B6B6B] leading-snug break-words">
                        {companyTagline}
                      </p>
                    )}
                    {companyRuc && (
                      <p className="text-[11px] font-semibold text-[#2B2B2B] font-mono tabular-nums">
                        RUC {companyRuc}
                      </p>
                    )}
                    {companyAddress && (
                      <p className="text-[10.5px] text-[#6B6B6B] leading-snug pt-0.5 break-words">
                        {companyAddress}
                      </p>
                    )}
                    {webEmailLine && (
                      <p className="text-[10.5px] text-[#6B6B6B] leading-snug break-words">
                        {webEmailLine}
                      </p>
                    )}
                    {companyPhone && (
                      <p className="text-[10.5px] font-mono tabular-nums text-[#6B6B6B] leading-snug break-words">
                        {companyPhone}
                      </p>
                    )}
                  </div>
                </div>

                {/* Soft Charcoal Comprobante Box (No dark black fill) */}
                <div className="shrink-0 w-[230px] border border-[#DDDDDD] rounded-[4px] overflow-hidden bg-white">
                  <div className="bg-[#F3F3F3] border-b border-[#DDDDDD] text-[#2B2B2B] text-center py-1.5 px-3">
                    <p className="text-[10px] font-bold tracking-[0.16em] uppercase">
                      NOTA DE VENTA
                    </p>
                  </div>
                  <div className="py-2.5 px-3 text-center bg-white space-y-1">
                    <p className="text-[16px] font-bold tracking-tight text-[#2B2B2B] font-mono tabular-nums">
                      {docNumber}
                    </p>
                    {issueDateDisplay && (
                      <p
                        data-testid="sales-note-issue-date"
                        className="text-[10.5px] font-mono tabular-nums text-[#6B6B6B]"
                      >
                        Fecha: {issueDateDisplay}
                      </p>
                    )}
                  </div>
                </div>
              </header>
            ) : (
              <header className="flex items-center justify-between gap-4 pb-3 border-b border-[#DDDDDD] text-[10.5px] text-[#6B6B6B]">
                <span className="font-bold uppercase text-[#2B2B2B] tracking-tight">
                  {companyDisplayName}
                </span>
                <span className="font-mono tabular-nums">
                  NOTA DE VENTA {docNumber}
                  {issueDateDisplay ? `  ·  ${issueDateDisplay}` : ''}
                </span>
              </header>
            )}

            {/* 2. CLIENT & DISCRETE STATUS STAMP (Page 1 only) */}
            {isFirstPage && (
              <section className="grid grid-cols-12 gap-0 py-4 border-b border-[#DDDDDD] text-[11px] leading-snug">
                {/* Left: Client Information */}
                <div className="col-span-7 pr-6 border-r border-[#DDDDDD] space-y-1.5">
                  <div className="grid grid-cols-12 gap-2 items-baseline">
                    <span className="col-span-3 text-[#6B6B6B] font-medium">Cliente</span>
                    <span
                      className={`col-span-9 break-words ${
                        clientDisplayName
                          ? 'font-bold uppercase text-[#2B2B2B]'
                          : 'text-[#6B6B6B] font-normal'
                      }`}
                    >
                      {clientDisplayName || 'Sin especificar'}
                    </span>
                  </div>

                  {note.client.docNumber.trim() && (
                    <div className="grid grid-cols-12 gap-2 items-baseline">
                      <span className="col-span-3 text-[#6B6B6B] font-medium">
                        {note.client.docLabel.trim() || 'DNI / RUC'}
                      </span>
                      <span className="col-span-9 text-[#2B2B2B] font-mono tabular-nums font-semibold">
                        {note.client.docNumber.trim()}
                      </span>
                    </div>
                  )}

                  {note.client.phone.trim() && (
                    <div className="grid grid-cols-12 gap-2 items-baseline">
                      <span className="col-span-3 text-[#6B6B6B] font-medium">Teléfono</span>
                      <span className="col-span-9 text-[#2B2B2B] font-mono tabular-nums">
                        {note.client.phone.trim()}
                      </span>
                    </div>
                  )}

                  {note.client.address.trim() && (
                    <div className="grid grid-cols-12 gap-2 items-baseline">
                      <span className="col-span-3 text-[#6B6B6B] font-medium">Dirección</span>
                      <span className="col-span-9 text-[#6B6B6B] break-words">
                        {note.client.address.trim()}
                      </span>
                    </div>
                  )}
                </div>

                {/* Right: Discrete Status Stamp, Due Date & Seller */}
                <div className="col-span-5 pl-6 space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[#6B6B6B] font-medium whitespace-nowrap shrink-0">
                      Estado
                    </span>
                    <span
                      data-testid="sales-note-status-stamp"
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-[3px] border border-[#BFBFBF] bg-[#F3F3F3] text-[10px] font-bold uppercase tracking-[0.12em] ${
                        isAnnulled ? 'text-[#6B6B6B] line-through' : 'text-[#2B2B2B]'
                      }`}
                    >
                      {statusLabel}
                    </span>
                  </div>

                  {showDueDate && dueDateDisplay && (
                    <div
                      data-testid="sales-note-due-date-row"
                      className="flex items-baseline justify-between gap-3"
                    >
                      <span className="text-[#6B6B6B] font-medium whitespace-nowrap shrink-0">
                        Vencimiento
                      </span>
                      <span className="text-[#2B2B2B] font-mono tabular-nums whitespace-nowrap text-right">
                        {dueDateDisplay}
                      </span>
                    </div>
                  )}

                  {note.seller.trim() && (
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-[#6B6B6B] font-medium whitespace-nowrap shrink-0">
                        Vendedor
                      </span>
                      <span className="text-[#2B2B2B] font-medium text-right break-words">
                        {note.seller.trim()}
                      </span>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* 3. DYNAMIC PRODUCTS TABLE (Wide Description, Empty Columns Hidden, Repeated Header) */}
            <section className={isFirstPage ? 'mt-5' : 'mt-4'}>
              {renderTable(pageItems, isFirstPage)}
            </section>

            {/* 4. PAYMENT INFO, ECONOMIC SUMMARY & CONDITIONAL "CÓMO PAGAR" (Last Page Only) */}
            {isLastPage && (
              <>
                <section className="grid grid-cols-12 gap-7 items-start mt-6 text-[11px]">
                  {/* Left: Payment Info & Observations */}
                  <div className="col-span-7 space-y-3.5">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between pb-1.5 border-b border-[#DDDDDD]">
                        <h3 className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-[#6B6B6B]">
                          INFORMACIÓN DE PAGO
                        </h3>
                        <span
                          key={`units-${totals.totalUnits}`}
                          className="text-[10px] font-mono tabular-nums text-[#6B6B6B]"
                        >
                          {`${totals.totalUnits} ${totals.totalUnits === 1 ? 'unidad' : 'unidades'}`}
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between gap-2 text-[11px]">
                        <span className="text-[#6B6B6B]">Condición de pago</span>
                        <span className="font-semibold text-[#2B2B2B]">{note.paymentCondition}</span>
                      </div>

                      <div className="space-y-1 pt-0.5">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#6B6B6B]">
                          {effectivePayments.length > 1 ? 'Métodos utilizados' : 'Método de pago'}
                        </p>
                        <ul className="space-y-1">
                          {effectivePayments.map((payment) => (
                            <li
                              key={payment.id}
                              className="flex items-baseline justify-between gap-3 text-[11px]"
                            >
                              <span className="text-[#2B2B2B] min-w-0 break-words">
                                <span className="font-semibold">{payment.method}</span>
                                {payment.reference?.trim() ? (
                                  <span className="text-[#6B6B6B] text-[10px]">
                                    {` · Ref. ${payment.reference.trim()}`}
                                  </span>
                                ) : null}
                              </span>
                              <span
                                key={`pay-amt-${payment.id}-${payment.amount}`}
                                className="font-mono tabular-nums font-semibold text-[#2B2B2B] whitespace-nowrap shrink-0"
                              >
                                {`S/ ${formatAmount(payment.amount)}`}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="pt-1.5 border-t border-[#DDDDDD] space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[#6B6B6B]">Total recibido</span>
                          <span
                            key={`paid-${totals.totalPaid}`}
                            className="font-mono tabular-nums font-bold text-[#2B2B2B]"
                          >
                            {`S/ ${formatAmount(totals.totalPaid)}`}
                          </span>
                        </div>

                        {!note.autoSyncSinglePayment && reconciliation.state === 'due' && (
                          <div className="flex items-baseline justify-between gap-2 px-2.5 py-1.5 bg-[#F3F3F3] border border-[#DDDDDD] rounded-[3px]">
                            <span className="font-bold text-[#2B2B2B] text-[10.5px] uppercase tracking-[0.04em]">
                              Saldo pendiente
                            </span>
                            <span
                              key={`due-${reconciliation.balanceDue}`}
                              className="font-mono tabular-nums font-bold text-[#2B2B2B]"
                            >
                              {`S/ ${formatAmount(reconciliation.balanceDue)}`}
                            </span>
                          </div>
                        )}

                        {!note.autoSyncSinglePayment && reconciliation.state === 'change' && (
                          <div className="flex items-baseline justify-between gap-2 px-2.5 py-1.5 bg-[#F3F3F3] border border-[#DDDDDD] rounded-[3px]">
                            <span className="font-semibold text-[#6B6B6B] text-[10.5px]">Vuelto</span>
                            <span
                              key={`change-${reconciliation.changeAmount}`}
                              className="font-mono tabular-nums font-bold text-[#2B2B2B]"
                            >
                              {`S/ ${formatAmount(reconciliation.changeAmount)}`}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {note.notes.trim() && (
                      <div className="bg-[#F3F3F3] border border-[#DDDDDD] rounded-[4px] px-3.5 py-2.5 space-y-1">
                        <p className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-[#2B2B2B]">
                          Observaciones
                        </p>
                        <p className="text-[10.5px] text-[#6B6B6B] whitespace-pre-wrap leading-relaxed break-words">
                          {note.notes.trim()}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Right: Economic Summary (Soft #F3F3F3 Total Box — Size & Bold, NO Dark Fill) */}
                  <div className="col-span-5 space-y-2">
                    <div className="pb-1.5 border-b border-[#DDDDDD]">
                      <h3 className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-[#6B6B6B]">
                        RESUMEN ECONÓMICO
                      </h3>
                    </div>

                    <div className="space-y-1.5 px-0.5">
                      <div className="flex items-baseline justify-between gap-2 text-[#6B6B6B]">
                        <span>Subtotal</span>
                        <span
                          key={`subtotal-${totals.subtotalGross}`}
                          className="font-mono tabular-nums font-semibold text-[#2B2B2B]"
                        >
                          {`S/ ${formatAmount(totals.subtotalGross)}`}
                        </span>
                      </div>

                      {totals.totalDiscount > 0 && (
                        <div className="flex items-baseline justify-between gap-2 text-[#6B6B6B]">
                          <span>Descuentos</span>
                          <span
                            key={`discount-${totals.totalDiscount}`}
                            className="font-mono tabular-nums font-semibold text-[#2B2B2B]"
                          >
                            {`- S/ ${formatAmount(totals.totalDiscount)}`}
                          </span>
                        </div>
                      )}

                      {igv && (
                        <div className="pt-1.5 mt-1.5 border-t border-[#DDDDDD] space-y-1.5">
                          <div className="flex items-baseline justify-between gap-2 text-[#6B6B6B]">
                            <span>Op. Gravada</span>
                            <span
                              key={`igv-base-${igv.taxableBase}`}
                              className="font-mono tabular-nums font-semibold text-[#2B2B2B]"
                            >
                              {`S/ ${formatAmount(igv.taxableBase)}`}
                            </span>
                          </div>
                          <div className="flex items-baseline justify-between gap-2 text-[#6B6B6B]">
                            <span>IGV (18%)</span>
                            <span
                              key={`igv-amt-${igv.igvAmount}`}
                              className="font-mono tabular-nums font-semibold text-[#2B2B2B]"
                            >
                              {`S/ ${formatAmount(igv.igvAmount)}`}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Soft Charcoal Total Box — Emphasized by Size & Weight, NOT Dark Background */}
                    <div
                      data-testid="sales-note-total-box"
                      className="mt-2.5 bg-[#F3F3F3] border border-[#DDDDDD] rounded-[4px] px-3.5 py-3 flex items-baseline justify-between gap-2"
                    >
                      <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#2B2B2B]">
                        TOTAL
                      </span>
                      <span
                        key={`total-${totals.grandTotal}`}
                        className="text-[20px] font-bold font-mono tabular-nums tracking-tight text-[#2B2B2B] whitespace-nowrap"
                      >
                        {`S/ ${formatAmount(totals.grandTotal)}`}
                      </span>
                    </div>
                  </div>
                </section>

                {/* Conditional "CÓMO PAGAR" Block — Shown ONLY when there is a pending balance */}
                {showHowToPay && (
                  <section
                    data-testid="sales-note-how-to-pay"
                    className="mt-5 bg-[#F3F3F3] border border-[#DDDDDD] rounded-[4px] px-4 py-3 space-y-2 text-[10.5px]"
                  >
                    <div className="flex items-baseline justify-between gap-3 pb-1.5 border-b border-[#DDDDDD]">
                      <h3 className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#2B2B2B]">
                        CÓMO PAGAR
                      </h3>
                      {pendingAmountToPay > 0 && (
                        <span
                          key={`pending-${pendingAmountToPay}`}
                          className="font-mono tabular-nums text-[11px] font-bold text-[#2B2B2B]"
                        >
                          {`Saldo por cancelar: S/ ${formatAmount(pendingAmountToPay)}`}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-12 gap-4">
                      {companyYapePlin && (
                        <div className={companyBankAccounts ? 'col-span-5 space-y-0.5' : 'col-span-12 space-y-0.5'}>
                          <p className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#6B6B6B]">
                            Yape / Plin
                          </p>
                          <p className="text-[#2B2B2B] whitespace-pre-wrap leading-snug break-words">
                            {companyYapePlin}
                          </p>
                        </div>
                      )}

                      {companyBankAccounts && (
                        <div className={companyYapePlin ? 'col-span-7 space-y-0.5' : 'col-span-12 space-y-0.5'}>
                          <p className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#6B6B6B]">
                            Cuentas bancarias
                          </p>
                          <p className="text-[#2B2B2B] font-mono text-[10px] whitespace-pre-wrap leading-snug break-words">
                            {companyBankAccounts}
                          </p>
                        </div>
                      )}

                      {!companyYapePlin && !companyBankAccounts && (
                        <div className="col-span-12 text-[#6B6B6B]">
                          {companyPhone
                            ? `Coordina tu pago y envía tu constancia por WhatsApp al ${companyPhone}.`
                            : 'Coordina el pago del saldo pendiente directamente con el vendedor.'}
                        </div>
                      )}
                    </div>

                    {(companyYapePlin || companyBankAccounts) && companyPhone && (
                      <p className="text-[10px] text-[#6B6B6B] pt-1 border-t border-[#DDDDDD]">
                        Envía tu constancia de pago al WhatsApp <strong className="text-[#2B2B2B] font-mono">{companyPhone}</strong> indicando el número <span className="font-mono text-[#2B2B2B]">{docNumber}</span>.
                      </p>
                    )}
                  </section>
                )}
              </>
            )}

            {/* 5. FOOTER: WARRANTY + WHATSAPP QR (Last Page) & PAGE COUNTER */}
            <footer className="mt-auto pt-6">
              {isLastPage && (companyWarranty || qrDataUrl) && (
                <div className="pb-3.5 mb-3 border-t border-[#DDDDDD] pt-3.5 flex items-center justify-between gap-6">
                  <div className="min-w-0 flex-1 space-y-1">
                    {companyWarranty ? (
                      <>
                        <p className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-[#2B2B2B]">
                          GARANTÍA Y CONDICIONES
                        </p>
                        <p className="text-[10px] text-[#6B6B6B] whitespace-pre-wrap leading-relaxed break-words">
                          {companyWarranty}
                        </p>
                      </>
                    ) : (
                      <p className="text-[10px] text-[#6B6B6B] leading-relaxed">
                        Escanea el código QR para escribirnos directamente por WhatsApp sobre esta nota de venta.
                      </p>
                    )}
                  </div>

                  {qrDataUrl && (
                    <div
                      data-testid="sales-note-whatsapp-qr"
                      className="shrink-0 flex items-center gap-2.5 pl-4 border-l border-[#DDDDDD]"
                    >
                      <div className="text-right space-y-0.5">
                        <p className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#2B2B2B]">
                          WhatsApp
                        </p>
                        {primaryWhatsappDisplay && (
                          <p className="text-[9.5px] font-mono tabular-nums text-[#6B6B6B] whitespace-nowrap">
                            {primaryWhatsappDisplay}
                          </p>
                        )}
                        <p className="text-[8.5px] text-[#6B6B6B] whitespace-nowrap">
                          Escanea para consultar
                        </p>
                      </div>
                      <img
                        src={qrDataUrl}
                        alt={`Código QR WhatsApp ${companyDisplayName}`}
                        className="w-[62px] h-[62px] border border-[#DDDDDD] rounded-[3px] p-0.5 bg-white shrink-0"
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="pt-2.5 border-t border-[#DDDDDD] flex items-center justify-between gap-4 text-[10px] text-[#6B6B6B]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-bold uppercase tracking-[0.06em] text-[#2B2B2B] shrink-0">
                    {companyDisplayName}
                  </span>
                  {footerContactParts.length > 0 && (
                    <>
                      <span aria-hidden="true" className="text-[#DDDDDD]">|</span>
                      <span className="truncate font-mono text-[9.5px]">
                        {footerContactParts.join('  ·  ')}
                      </span>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {isLastPage && <span>Gracias por su preferencia</span>}
                  {totalPages > 1 && (
                    <span className="font-mono tabular-nums text-[9.5px]">
                      Página {pageNumber} de {totalPages}
                    </span>
                  )}
                </div>
              </div>
            </footer>
          </article>
        );
      })}
    </div>
  );
}
