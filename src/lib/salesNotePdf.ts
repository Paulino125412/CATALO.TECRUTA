import {
  type SaleNoteDocumentData,
  computeIgvBreakdown,
  computeItemTotals,
  computeNoteTotals,
  computePaymentReconciliation,
  formatAmount,
  formatCorrelative,
  resolveEffectivePayments,
} from './salesNote.ts';

let cachedFonts: { regular: string; bold: string } | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function loadDejaVuFonts(): Promise<{ regular: string; bold: string } | null> {
  if (cachedFonts) return cachedFonts;
  try {
    const [regRes, boldRes] = await Promise.all([
      fetch('/fonts/DejaVuSans.ttf'),
      fetch('/fonts/DejaVuSans-Bold.ttf'),
    ]);
    if (!regRes.ok || !boldRes.ok) return null;
    const [regBuf, boldBuf] = await Promise.all([regRes.arrayBuffer(), boldRes.arrayBuffer()]);
    cachedFonts = {
      regular: arrayBufferToBase64(regBuf),
      bold: arrayBufferToBase64(boldBuf),
    };
    return cachedFonts;
  } catch {
    return null;
  }
}

export async function downloadSalesNotePdf(note: SaleNoteDocumentData): Promise<string> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const fonts = await loadDejaVuFonts();
  const fontFamily = fonts ? 'SaleNoteSans' : 'helvetica';

  if (fonts) {
    doc.addFileToVFS('DejaVuSans.ttf', fonts.regular);
    doc.addFont('DejaVuSans.ttf', 'SaleNoteSans', 'normal');
    doc.addFileToVFS('DejaVuSans-Bold.ttf', fonts.bold);
    doc.addFont('DejaVuSans-Bold.ttf', 'SaleNoteSans', 'bold');
  }

  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 14;
  const usableWidth = pageWidth - marginX * 2; // 182 mm
  const rightEdge = pageWidth - marginX;

  // 100% Monochrome Black & White Palette (laser/thermal print ready)
  const black: [number, number, number] = [0, 0, 0];
  const darkGray: [number, number, number] = [55, 55, 55];
  const midGray: [number, number, number] = [105, 105, 105];
  const lightRule: [number, number, number] = [205, 205, 205];
  const softTint: [number, number, number] = [245, 245, 245];

  const setFont = (bold: boolean, size: number, color: [number, number, number] = black) => {
    doc.setFont(fontFamily, bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };

  const drawDashedLine = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: [number, number, number] = lightRule,
    width = 0.25,
    pattern: number[] = [1.4, 1.2]
  ) => {
    doc.setDrawColor(...color);
    doc.setLineWidth(width);
    doc.setLineDashPattern(pattern, 0);
    doc.line(x1, y1, x2, y2);
    doc.setLineDashPattern([], 0);
  };

  const docNumber = formatCorrelative(note.series, note.correlative);
  const totals = computeNoteTotals(note.items, note.payments, note.autoSyncSinglePayment);
  const effectivePayments = resolveEffectivePayments(
    note.payments,
    totals.grandTotal,
    note.autoSyncSinglePayment
  );
  const reconciliation = computePaymentReconciliation(totals.grandTotal, totals.totalPaid);
  const igv = note.showIgvBreakdown ? computeIgvBreakdown(totals.grandTotal) : null;

  // --- 1. CLASSIC IMPROVED HEADER (Pure Black & White) ---
  let leftY = 16;
  const leftMaxWidth = 108;
  const companyDisplayName = (note.company.name || 'TECRUTA').trim().toUpperCase();

  setFont(true, 15, black);
  const companyNameLines = doc.splitTextToSize(companyDisplayName, leftMaxWidth);
  doc.text(companyNameLines, marginX, leftY);
  leftY += companyNameLines.length * 5.6 + 0.6;

  if (note.company.ruc.trim()) {
    setFont(true, 9, black);
    doc.text(`RUC ${note.company.ruc.trim()}`, marginX, leftY);
    leftY += 4.2;
  }

  setFont(false, 8.2, darkGray);
  if (note.company.addressLine1.trim()) {
    const addr1 = doc.splitTextToSize(note.company.addressLine1.trim().toUpperCase(), leftMaxWidth);
    doc.text(addr1, marginX, leftY);
    leftY += addr1.length * 3.8;
  }
  if (note.company.addressLine2.trim()) {
    const addr2 = doc.splitTextToSize(note.company.addressLine2.trim().toUpperCase(), leftMaxWidth);
    doc.text(addr2, marginX, leftY);
    leftY += addr2.length * 3.8;
  }

  const contactBits = [
    note.company.email.trim().toUpperCase(),
    note.company.phone.trim() ? `TEL: ${note.company.phone.trim()}` : '',
  ].filter(Boolean);
  if (contactBits.length > 0) {
    const contactLines = doc.splitTextToSize(contactBits.join('  ·  '), leftMaxWidth);
    doc.text(contactLines, marginX, leftY);
    leftY += contactLines.length * 3.8;
  }

  // Right Classic Dashed Comprobante Box
  const boxWidth = 66;
  const boxHeight = 22.5;
  const boxX = rightEdge - boxWidth;
  const boxY = 11.5;

  doc.setDrawColor(...black);
  doc.setLineWidth(0.45);
  doc.setLineDashPattern([2.2, 1.5], 0);
  doc.rect(boxX, boxY, boxWidth, boxHeight, 'S');
  doc.setLineDashPattern([], 0);

  setFont(true, 9.2, black);
  doc.text('NOTA DE VENTA', boxX + boxWidth / 2, boxY + 7.2, { align: 'center' });

  doc.setDrawColor(...lightRule);
  doc.setLineWidth(0.25);
  doc.line(boxX + 6, boxY + 10, boxX + boxWidth - 6, boxY + 10);

  setFont(true, 12.6, black);
  doc.text(docNumber, boxX + boxWidth / 2, boxY + 17.6, { align: 'center' });

  // Clean divider below header
  let y = Math.max(leftY, boxY + boxHeight) + 3.5;
  doc.setDrawColor(...lightRule);
  doc.setLineWidth(0.3);
  doc.line(marginX, y, rightEdge, y);
  y += 5.5;

  // --- 2. CLASSIC 2-COLUMN CLIENT & METADATA ---
  const leftMetaRows: [string, string, boolean][] = [
    ['Cliente:', note.client.name.trim() || 'Sin especificar', true],
    ...(note.client.docNumber.trim()
      ? ([[`${note.client.docLabel.trim() || 'DNI / RUC'}:`, note.client.docNumber.trim(), true]] as [
          string,
          string,
          boolean,
        ][])
      : []),
    ...(note.client.address.trim()
      ? ([['Dirección:', note.client.address.trim(), false]] as [string, string, boolean][])
      : []),
    ...(note.client.phone.trim()
      ? ([['Teléfono:', note.client.phone.trim(), false]] as [string, string, boolean][])
      : []),
    ['Estado:', note.client.status, true],
  ];

  const rightMetaRows: [string, string][] = [
    ['Fecha de emisión:', note.issueDateTime || ''],
    ['Fecha Vencimiento:', note.dueDate || ''],
    ...(note.seller.trim() ? ([['Vendedor:', note.seller.trim()]] as [string, string][]) : []),
  ];

  const leftLabelW = 24;
  const leftValW = 72;
  const rightMetaX = marginX + 102;
  const rightLabelW = 31;
  const rightValW = rightEdge - (rightMetaX + rightLabelW);

  let leftMetaY = y;
  for (const [lbl, val, isBoldVal] of leftMetaRows) {
    setFont(false, 8.2, darkGray);
    doc.text(lbl, marginX, leftMetaY);
    const isEmptyClient = lbl === 'Cliente:' && !note.client.name.trim();
    setFont(isBoldVal, 8.3, isEmptyClient ? midGray : black);
    const formattedVal = lbl === 'Cliente:' || lbl === 'Estado:' ? val.toUpperCase() : val;
    const valLines = doc.splitTextToSize(formattedVal, leftValW);
    doc.text(valLines, marginX + leftLabelW, leftMetaY);
    leftMetaY += Math.max(1, valLines.length) * 3.9 + 1.1;
  }

  let rightMetaY = y;
  for (const [lbl, val] of rightMetaRows) {
    setFont(false, 8.2, darkGray);
    doc.text(lbl, rightMetaX, rightMetaY);
    setFont(false, 8.3, black);
    const isSingleLineDate = lbl === 'Fecha de emisión:' || lbl === 'Fecha Vencimiento:';
    if (isSingleLineDate) {
      doc.text(val, rightEdge, rightMetaY, { align: 'right' });
      rightMetaY += 3.9 + 1.1;
    } else {
      const valLines = doc.splitTextToSize(val, rightValW);
      doc.text(valLines, rightMetaX + rightLabelW, rightMetaY);
      rightMetaY += Math.max(1, valLines.length) * 3.9 + 1.1;
    }
  }

  y = Math.max(leftMetaY, rightMetaY) + 3.5;

  // --- 3. IMPROVED CLASSIC 8-COLUMN TABLE (Monochrome, without redundant MODELO) ---
  const columns = [
    { key: 'sku', label: 'COD.', width: 30, align: 'left' as const },
    { key: 'qty', label: 'CANT.', width: 11, align: 'center' as const },
    { key: 'unit', label: 'UND.', width: 11, align: 'center' as const },
    { key: 'desc', label: 'DESCRIPCIÓN', width: 67, align: 'left' as const },
    { key: 'brand', label: 'MARCA', width: 18, align: 'left' as const },
    { key: 'price', label: 'P.UNIT', width: 16, align: 'right' as const },
    { key: 'dto', label: 'DTO.', width: 13, align: 'right' as const },
    { key: 'total', label: 'TOTAL', width: 16, align: 'right' as const },
  ];

  const colPositions: number[] = [];
  let cursorX = marginX;
  for (const col of columns) {
    colPositions.push(cursorX);
    cursorX += col.width;
  }

  const drawTableHeader = (startY: number): number => {
    const headerH = 7.4;
    doc.setFillColor(...softTint);
    doc.rect(marginX, startY, usableWidth, headerH, 'F');

    doc.setDrawColor(...black);
    doc.setLineWidth(0.45);
    doc.line(marginX, startY, rightEdge, startY);
    doc.line(marginX, startY + headerH, rightEdge, startY + headerH);

    const textY = startY + 4.9;
    setFont(true, 7.3, black);
    columns.forEach((col, i) => {
      const x =
        col.align === 'right'
          ? colPositions[i] + col.width - 1.2
          : col.align === 'center'
            ? colPositions[i] + col.width / 2
            : colPositions[i] + 1.2;
      doc.text(col.label, x, textY, { align: col.align });
    });
    return startY + headerH;
  };

  y = drawTableHeader(y);

  const pageBottomLimit = pageHeight - 30;

  if (note.items.length === 0) {
    setFont(false, 8.2, midGray);
    doc.text('Sin productos agregados en esta nota de venta.', marginX + usableWidth / 2, y + 7.2, {
      align: 'center',
    });
    y += 12;
  } else {
    for (let idx = 0; idx < note.items.length; idx++) {
      const item = note.items[idx];
      const computed = computeItemTotals(item);

      setFont(false, 7.4, black);
      const skuLines = doc.splitTextToSize(item.sku || '-', columns[0].width - 2.2);
      const descLines = doc.splitTextToSize(
        (item.description || 'PRODUCTO').toUpperCase(),
        columns[3].width - 2.2
      );
      const brandLines = doc.splitTextToSize(
        (item.brand || '-').toUpperCase(),
        columns[4].width - 2.2
      );

      const maxLines = Math.max(1, skuLines.length, descLines.length, brandLines.length);
      const rowHeight = maxLines * 3.6 + 3.4;

      if (y + rowHeight > pageBottomLimit) {
        doc.setDrawColor(...black);
        doc.setLineWidth(0.45);
        doc.line(marginX, y, rightEdge, y);
        doc.addPage();
        y = 14;
        y = drawTableHeader(y);
      }

      const textBaseline = y + 4.2;

      setFont(true, 7.1, darkGray);
      doc.text(skuLines, colPositions[0] + 1.2, textBaseline);

      setFont(true, 7.5, black);
      doc.text(String(item.quantity), colPositions[1] + columns[1].width / 2, textBaseline, {
        align: 'center',
      });

      setFont(false, 7.2, darkGray);
      doc.text((item.unit || 'NIU').toUpperCase(), colPositions[2] + columns[2].width / 2, textBaseline, {
        align: 'center',
      });

      setFont(true, 7.4, black);
      doc.text(descLines, colPositions[3] + 1.2, textBaseline);

      setFont(false, 7.1, darkGray);
      doc.text(brandLines, colPositions[4] + 1.2, textBaseline);

      setFont(false, 7.5, black);
      doc.text(formatAmount(item.unitPrice), colPositions[5] + columns[5].width - 1.2, textBaseline, {
        align: 'right',
      });

      setFont(computed.discountAmount > 0, 7.4, computed.discountAmount > 0 ? black : midGray);
      doc.text(
        computed.discountAmount > 0 ? `-${formatAmount(computed.discountAmount)}` : '0.00',
        colPositions[6] + columns[6].width - 1.2,
        textBaseline,
        { align: 'right' }
      );

      setFont(true, 7.6, black);
      doc.text(formatAmount(computed.lineTotal), colPositions[7] + columns[7].width - 1.2, textBaseline, {
        align: 'right',
      });

      if (idx < note.items.length - 1) {
        drawDashedLine(marginX, y + rowHeight, rightEdge, y + rowHeight, lightRule, 0.22);
      }

      y += rowHeight;
    }
  }

  // Crisp solid black bottom rule closing the table
  doc.setDrawColor(...black);
  doc.setLineWidth(0.45);
  doc.line(marginX, y, rightEdge, y);

  y += 6;

  if (y + 42 > pageHeight - 16) {
    doc.addPage();
    y = 18;
  }

  // --- 4. CLASSIC BOTTOM SPLIT: Products & Payments (Left) + Monochrome Totals (Right) ---
  const blockStartY = y;

  // Left: Products count, Payment condition, Payments & Observations
  let payY = blockStartY + 3.2;
  const leftBlockW = 104;

  setFont(true, 8.6, black);
  doc.text(`Productos: ${totals.totalUnits}`, marginX, payY);
  payY += 6;

  setFont(true, 8.2, black);
  const condLabel = 'CONDICIÓN DE PAGO: ';
  doc.text(condLabel, marginX, payY);
  const condLabelW = doc.getTextWidth(condLabel);
  setFont(false, 8.2, black);
  doc.text(note.paymentCondition, marginX + condLabelW, payY);
  payY += 4.8;

  setFont(true, 8.2, black);
  doc.text('PAGOS:', marginX, payY);
  payY += 4.4;

  setFont(false, 8.3, black);
  for (const payment of effectivePayments) {
    const refPart = payment.reference?.trim() ? ` (${payment.reference.trim()})` : '';
    doc.text(
      `• ${payment.method} - S/ ${formatAmount(payment.amount)}${refPart}`,
      marginX + 1.8,
      payY
    );
    payY += 4.3;
  }

  if (!note.autoSyncSinglePayment && reconciliation.state === 'due') {
    setFont(true, 8.3, black);
    doc.text(`• Saldo pendiente - S/ ${formatAmount(reconciliation.balanceDue)}`, marginX + 1.8, payY);
    payY += 4.5;
  } else if (!note.autoSyncSinglePayment && reconciliation.state === 'change') {
    setFont(true, 8.3, black);
    doc.text(`• Vuelto - S/ ${formatAmount(reconciliation.changeAmount)}`, marginX + 1.8, payY);
    payY += 4.5;
  }

  if (note.notes.trim()) {
    payY += 2.5;
    setFont(false, 8, darkGray);
    const noteLines = doc.splitTextToSize(note.notes.trim(), leftBlockW - 6);
    const obsH = noteLines.length * 3.8 + 7.2;
    doc.setFillColor(...softTint);
    doc.setDrawColor(...lightRule);
    doc.setLineWidth(0.28);
    doc.rect(marginX, payY - 2, leftBlockW, obsH, 'FD');

    setFont(true, 7.3, black);
    doc.text('OBSERVACIONES:', marginX + 3, payY + 2.2);
    setFont(false, 8, darkGray);
    doc.text(noteLines, marginX + 3, payY + 6.2);
    payY += obsH + 2;
  }

  // Right: Classic Monochrome Totals Box
  const sumW = 70;
  const sumX = rightEdge - sumW;
  let sumCursorY = blockStartY + 3.2;
  const hasLinesAboveTotal = totals.totalDiscount > 0 || Boolean(igv);

  if (totals.totalDiscount > 0) {
    setFont(false, 8.2, darkGray);
    doc.text('Subtotal:', sumX + 2, sumCursorY);
    setFont(true, 8.3, black);
    doc.text(`S/ ${formatAmount(totals.subtotalGross)}`, rightEdge - 2, sumCursorY, {
      align: 'right',
    });
    sumCursorY += 4.6;

    setFont(false, 8.2, black);
    doc.text('Descuento total:', sumX + 2, sumCursorY);
    setFont(true, 8.3, black);
    doc.text(`- S/ ${formatAmount(totals.totalDiscount)}`, rightEdge - 2, sumCursorY, {
      align: 'right',
    });
    sumCursorY += 4.6;
  }

  if (igv) {
    if (totals.totalDiscount > 0) {
      drawDashedLine(sumX + 2, sumCursorY - 2.6, rightEdge - 2, sumCursorY - 2.6, lightRule, 0.22);
      sumCursorY += 1.2;
    }
    setFont(false, 8.2, darkGray);
    doc.text('Op. Gravada:', sumX + 2, sumCursorY);
    setFont(true, 8.3, black);
    doc.text(`S/ ${formatAmount(igv.taxableBase)}`, rightEdge - 2, sumCursorY, {
      align: 'right',
    });
    sumCursorY += 4.6;

    setFont(false, 8.2, darkGray);
    doc.text('IGV (18%):', sumX + 2, sumCursorY);
    setFont(true, 8.3, black);
    doc.text(`S/ ${formatAmount(igv.igvAmount)}`, rightEdge - 2, sumCursorY, {
      align: 'right',
    });
    sumCursorY += 4.2;
  }

  if (!hasLinesAboveTotal) {
    sumCursorY = blockStartY;
  } else {
    sumCursorY -= 1;
  }

  const totalBarH = 9.5;
  doc.setFillColor(...softTint);
  doc.setDrawColor(...black);
  doc.setLineWidth(0.45);
  doc.rect(sumX, sumCursorY, sumW, totalBarH, 'FD');

  setFont(true, 8.5, black);
  doc.text('TOTAL A PAGAR:', sumX + 3.2, sumCursorY + 6.1);
  setFont(true, 10.6, black);
  doc.text(`S/ ${formatAmount(totals.grandTotal)}`, rightEdge - 3.2, sumCursorY + 6.3, {
    align: 'right',
  });

  // --- 5. MONOCHROME FOOTER ---
  const footerY = Math.max(payY + 8, sumCursorY + totalBarH + 10, pageHeight - 16);
  if (footerY <= pageHeight - 8) {
    doc.setDrawColor(...lightRule);
    doc.setLineWidth(0.25);
    doc.line(marginX, footerY - 4, rightEdge, footerY - 4);
    setFont(false, 7.4, midGray);
    doc.text(
      `${companyDisplayName}  ·  Nota de venta interna  ·  Gracias por su preferencia`,
      marginX,
      footerY
    );
    if (note.company.addressLine2.trim()) {
      doc.text(note.company.addressLine2.trim().toUpperCase(), rightEdge, footerY, {
        align: 'right',
      });
    }
  }

  const fileName = `Nota-de-Venta-${docNumber}.pdf`;
  doc.save(fileName);
  return fileName;
}
