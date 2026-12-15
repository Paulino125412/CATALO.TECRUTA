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

/**
 * Converts a custom company logo (data URL or same-origin path) into a crisp monochrome
 * PNG data URL with aspect ratio metadata for clean B&W rendering inside jsPDF.
 */
async function loadMonochromeLogo(
  logoSrc: string
): Promise<{ dataUrl: string; width: number; height: number } | null> {
  if (!logoSrc || typeof window === 'undefined' || typeof document === 'undefined') return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const naturalW = img.naturalWidth || img.width;
        const naturalH = img.naturalHeight || img.height;
        if (!naturalW || !naturalH) {
          resolve(null);
          return;
        }
        const maxW = 420;
        const maxH = 160;
        const ratio = Math.min(1, maxW / naturalW, maxH / naturalH);
        const w = Math.max(1, Math.round(naturalW * ratio));
        const h = Math.max(1, Math.round(naturalH * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const pixels = imageData.data;
        for (let i = 0; i < pixels.length; i += 4) {
          const gray = Math.round(0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]);
          // Slight enterprise contrast boost for clean monochrome print
          const boosted = Math.max(17, Math.min(255, Math.round((gray - 128) * 1.15 + 128)));
          pixels[i] = boosted;
          pixels[i + 1] = boosted;
          pixels[i + 2] = boosted;
        }
        ctx.putImageData(imageData, 0, 0);
        resolve({
          dataUrl: canvas.toDataURL('image/png'),
          width: w,
          height: h,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = logoSrc;
  });
}

export async function downloadSalesNotePdf(note: SaleNoteDocumentData): Promise<string> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const [fonts, customLogo] = await Promise.all([
    loadDejaVuFonts(),
    note.company.logo ? loadMonochromeLogo(note.company.logo) : Promise.resolve(null),
  ]);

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

  // Strict Enterprise Minimalist Black & White Palette
  const black: [number, number, number] = [17, 17, 17]; // #111111
  const white: [number, number, number] = [255, 255, 255]; // #FFFFFF
  const darkGray: [number, number, number] = [64, 64, 64]; // #404040
  const mutedGray: [number, number, number] = [130, 130, 130];
  const lightRule: [number, number, number] = [229, 229, 229]; // #E5E5E5
  const softTint: [number, number, number] = [245, 245, 245]; // #F5F5F5

  const setFont = (bold: boolean, size: number, color: [number, number, number] = black) => {
    doc.setFont(fontFamily, bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };

  const drawRule = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: [number, number, number] = lightRule,
    width = 0.25
  ) => {
    doc.setDrawColor(...color);
    doc.setLineWidth(width);
    doc.line(x1, y1, x2, y2);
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

  const companyDisplayName = (note.company.name || 'TECRUTA').trim().toUpperCase();
  const companyRuc = note.company.ruc.trim();
  const companyAddress = note.company.addressLine1.trim();
  const companyWebsite = note.company.addressLine2.trim();
  const companyEmail = note.company.email.trim();
  const companyPhone = note.company.phone.trim();

  // --- 1. ENTERPRISE MONOCHROME HEADER ---
  const headerTopY = 13;
  let logoRightX = marginX;
  let logoBottomY = headerTopY;

  if (customLogo) {
    const maxLogoW = 34;
    const maxLogoH = 11.5;
    const scale = Math.min(maxLogoW / customLogo.width, maxLogoH / customLogo.height);
    const drawW = customLogo.width * scale;
    const drawH = customLogo.height * scale;
    doc.addImage(customLogo.dataUrl, 'PNG', marginX, headerTopY + 0.5, drawW, drawH);
    logoRightX = marginX + drawW + 3.5;
    logoBottomY = headerTopY + drawH + 1;
  } else {
    // Minimalist TECRUTA geometric monogram matching SalesNoteDocument.tsx 1:1
    const emblemSize = 10.2;
    const ex = marginX;
    const ey = headerTopY + 0.6;
    doc.setFillColor(...black);
    doc.roundedRect(ex, ey, emblemSize, emblemSize, 1.5, 1.5, 'F');

    // Crisp geometric white "T" + route node dot
    doc.setFillColor(...white);
    const u = emblemSize / 40;
    doc.rect(ex + 9 * u, ey + 12 * u, 22 * u, 4.2 * u, 'F');
    doc.rect(ex + 17.8 * u, ey + 15.8 * u, 4.4 * u, 14.2 * u, 'F');
    doc.circle(ex + 28.5 * u, ey + 27.2 * u, 2.6 * u, 'F');

    logoRightX = ex + emblemSize + 3.5;
    logoBottomY = ey + emblemSize;
  }

  // Right Document Box (Solid #111111 top band + crisp hairline border, NO dashed lines)
  const boxWidth = 63;
  const boxX = rightEdge - boxWidth;
  const boxY = headerTopY;
  const boxBandH = 7.2;
  const boxBodyH = 11.8;
  const boxTotalH = boxBandH + boxBodyH;

  doc.setFillColor(...black);
  doc.rect(boxX, boxY, boxWidth, boxBandH, 'F');
  setFont(true, 8.2, white);
  doc.text('NOTA DE VENTA', boxX + boxWidth / 2, boxY + 4.9, { align: 'center' });

  doc.setDrawColor(...black);
  doc.setLineWidth(0.35);
  doc.rect(boxX, boxY, boxWidth, boxTotalH, 'S');

  setFont(true, 12.2, black);
  doc.text(docNumber, boxX + boxWidth / 2, boxY + boxBandH + 7.7, { align: 'center' });

  // Left Company Info beside Logo
  const infoMaxW = Math.max(54, boxX - logoRightX - 5);
  let leftY = headerTopY + 4.5;

  setFont(true, 14, black);
  const companyLines = doc.splitTextToSize(companyDisplayName, infoMaxW);
  doc.text(companyLines, logoRightX, leftY);
  leftY += companyLines.length * 5.1;

  if (companyRuc) {
    setFont(true, 8.6, black);
    doc.text(`RUC ${companyRuc}`, logoRightX, leftY);
    leftY += 4.0;
  }

  setFont(false, 8.0, darkGray);
  if (companyAddress) {
    const addrLines = doc.splitTextToSize(companyAddress, infoMaxW);
    doc.text(addrLines, logoRightX, leftY);
    leftY += addrLines.length * 3.6 + 0.4;
  }

  const contactParts = [
    companyPhone ? `Tel: ${companyPhone}` : '',
    companyEmail.toLowerCase(),
    companyWebsite.toLowerCase(),
  ].filter(Boolean);

  if (contactParts.length > 0) {
    const contactLines = doc.splitTextToSize(contactParts.join('  ·  '), infoMaxW);
    doc.text(contactLines, logoRightX, leftY);
    leftY += contactLines.length * 3.6;
  }

  let y = Math.max(leftY, logoBottomY, boxY + boxTotalH) + 3.5;
  drawRule(marginX, y, rightEdge, y, black, 0.35);
  y += 5.2;

  // --- 2. CLIENT & RECEIPT METADATA (Balanced 2-Column Enterprise Grid) ---
  const metaStartY = y - 1.5;
  const dividerX = marginX + 104;
  const leftLabelW = 22;
  const leftValW = dividerX - marginX - leftLabelW - 5;

  const leftMetaRows: [string, string, boolean][] = [
    ['Cliente', note.client.name.trim() || 'Sin especificar', true],
    ...(note.client.docNumber.trim()
      ? ([[note.client.docLabel.trim() || 'DNI / RUC', note.client.docNumber.trim(), true]] as [
          string,
          string,
          boolean,
        ][])
      : []),
    ...(note.client.phone.trim()
      ? ([['Teléfono', note.client.phone.trim(), false]] as [string, string, boolean][])
      : []),
    ...(note.client.address.trim()
      ? ([['Dirección', note.client.address.trim(), false]] as [string, string, boolean][])
      : []),
  ];

  const rightMetaX = dividerX + 5;
  const rightMetaRows: [string, string][] = [
    ['Emisión', note.issueDateTime || ''],
    ['Vencimiento', note.dueDate || ''],
    ['Estado', note.client.status],
    ...(note.seller.trim() ? ([['Vendedor', note.seller.trim()]] as [string, string][]) : []),
  ];

  let leftMetaY = y;
  for (const [lbl, val, isBoldVal] of leftMetaRows) {
    setFont(false, 8.0, darkGray);
    doc.text(lbl, marginX, leftMetaY);
    const isEmptyClient = lbl === 'Cliente' && !note.client.name.trim();
    setFont(isBoldVal && !isEmptyClient, 8.2, isEmptyClient ? mutedGray : black);
    const formattedVal = lbl === 'Cliente' && !isEmptyClient ? val.toUpperCase() : val;
    const valLines = doc.splitTextToSize(formattedVal, leftValW);
    doc.text(valLines, marginX + leftLabelW, leftMetaY);
    leftMetaY += Math.max(1, valLines.length) * 3.8 + 1.2;
  }

  let rightMetaY = y;
  for (const [lbl, val] of rightMetaRows) {
    setFont(false, 8.0, darkGray);
    doc.text(lbl, rightMetaX, rightMetaY);

    if (lbl === 'Estado') {
      setFont(true, 8.0, val === 'ANULADO' ? darkGray : black);
      const statusText = val.toUpperCase();
      const statusW = doc.getTextWidth(statusText);
      const dotX = rightEdge - statusW - 2.6;
      const dotY = rightMetaY - 1.1;

      if (val === 'CANCELADO') {
        doc.setFillColor(...black);
        doc.circle(dotX, dotY, 0.95, 'F');
      } else if (val === 'PARCIAL') {
        doc.setFillColor(120, 120, 120);
        doc.setDrawColor(...black);
        doc.setLineWidth(0.28);
        doc.circle(dotX, dotY, 0.95, 'FD');
      } else if (val === 'PENDIENTE') {
        doc.setFillColor(...white);
        doc.setDrawColor(...black);
        doc.setLineWidth(0.28);
        doc.circle(dotX, dotY, 0.95, 'FD');
      } else {
        drawRule(dotX - 1.1, dotY, dotX + 1.1, dotY, darkGray, 0.35);
      }

      doc.text(statusText, rightEdge, rightMetaY, { align: 'right' });
      if (val === 'ANULADO') {
        drawRule(rightEdge - statusW, rightMetaY - 1.0, rightEdge, rightMetaY - 1.0, darkGray, 0.25);
      }
      rightMetaY += 3.8 + 1.2;
    } else if (lbl === 'Emisión' || lbl === 'Vencimiento') {
      setFont(false, 8.1, black);
      doc.text(val, rightEdge, rightMetaY, { align: 'right' });
      rightMetaY += 3.8 + 1.2;
    } else {
      setFont(false, 8.1, black);
      const valMaxW = rightEdge - rightMetaX - 24;
      const valLines = doc.splitTextToSize(val, valMaxW);
      doc.text(valLines, rightEdge, rightMetaY, { align: 'right' });
      rightMetaY += Math.max(1, valLines.length) * 3.8 + 1.2;
    }
  }

  const metaEndY = Math.max(leftMetaY, rightMetaY) + 0.5;
  drawRule(dividerX, metaStartY, dividerX, metaEndY - 2, lightRule, 0.25);
  drawRule(marginX, metaEndY, rightEdge, metaEndY, lightRule, 0.25);

  y = metaEndY + 5.2;

  // --- 3. PRODUCTS TABLE (8 Columns, Fine Solid Hairlines, Auto Wrapping) ---
  const columns = [
    { key: 'sku', label: 'COD.', width: 27, align: 'left' as const },
    { key: 'qty', label: 'CANT.', width: 12, align: 'center' as const },
    { key: 'unit', label: 'UND.', width: 12, align: 'center' as const },
    { key: 'desc', label: 'DESCRIPCIÓN', width: 64, align: 'left' as const },
    { key: 'brand', label: 'MARCA', width: 18, align: 'left' as const },
    { key: 'price', label: 'P.UNIT', width: 16.5, align: 'right' as const },
    { key: 'dto', label: 'DTO.', width: 14.5, align: 'right' as const },
    { key: 'total', label: 'TOTAL', width: 18, align: 'right' as const },
  ]; // Sum = 182 mm

  const colPositions: number[] = [];
  let cursorX = marginX;
  for (const col of columns) {
    colPositions.push(cursorX);
    cursorX += col.width;
  }

  const drawTableHeader = (startY: number): number => {
    const headerH = 7.6;
    doc.setFillColor(...softTint);
    doc.rect(marginX, startY, usableWidth, headerH, 'F');
    drawRule(marginX, startY, rightEdge, startY, black, 0.35);
    drawRule(marginX, startY + headerH, rightEdge, startY + headerH, black, 0.35);

    const textY = startY + 5.0;
    setFont(true, 7.2, black);
    columns.forEach((col, i) => {
      const x =
        col.align === 'right'
          ? colPositions[i] + col.width - 1.5
          : col.align === 'center'
            ? colPositions[i] + col.width / 2
            : colPositions[i] + 1.5;
      doc.text(col.label, x, textY, { align: col.align });
    });
    return startY + headerH;
  };

  y = drawTableHeader(y);

  const pageBottomLimit = pageHeight - 28;

  if (note.items.length === 0) {
    setFont(false, 8.2, mutedGray);
    doc.text('Sin productos agregados en esta nota de venta.', marginX + usableWidth / 2, y + 8, {
      align: 'center',
    });
    y += 14;
  } else {
    for (let idx = 0; idx < note.items.length; idx++) {
      const item = note.items[idx];
      const computed = computeItemTotals(item);

      setFont(false, 7.3, darkGray);
      const skuLines = doc.splitTextToSize(item.sku || '—', columns[0].width - 3);
      setFont(true, 7.6, black);
      const descLines = doc.splitTextToSize(
        (item.description || 'PRODUCTO').toUpperCase(),
        columns[3].width - 3.5
      );
      setFont(false, 7.2, darkGray);
      const brandLines = doc.splitTextToSize(
        (item.brand || '—').toUpperCase(),
        columns[4].width - 3
      );

      const maxLines = Math.max(1, skuLines.length, descLines.length, brandLines.length);
      const rowHeight = maxLines * 3.7 + 4.0;

      if (y + rowHeight > pageBottomLimit) {
        drawRule(marginX, y, rightEdge, y, black, 0.35);
        doc.addPage();
        y = 14;
        y = drawTableHeader(y);
      }

      const textBaseline = y + 4.6;

      setFont(false, 7.2, darkGray);
      doc.text(skuLines, colPositions[0] + 1.5, textBaseline);

      setFont(true, 7.6, black);
      doc.text(String(item.quantity), colPositions[1] + columns[1].width / 2, textBaseline, {
        align: 'center',
      });

      setFont(false, 7.2, darkGray);
      doc.text((item.unit || 'NIU').toUpperCase(), colPositions[2] + columns[2].width / 2, textBaseline, {
        align: 'center',
      });

      setFont(true, 7.6, black);
      doc.text(descLines, colPositions[3] + 1.5, textBaseline);

      setFont(false, 7.2, darkGray);
      doc.text(brandLines, colPositions[4] + 1.5, textBaseline);

      setFont(false, 7.6, black);
      doc.text(formatAmount(item.unitPrice), colPositions[5] + columns[5].width - 1.5, textBaseline, {
        align: 'right',
      });

      setFont(computed.discountAmount > 0, 7.5, computed.discountAmount > 0 ? black : mutedGray);
      doc.text(
        computed.discountAmount > 0 ? `-${formatAmount(computed.discountAmount)}` : '0.00',
        colPositions[6] + columns[6].width - 1.5,
        textBaseline,
        { align: 'right' }
      );

      setFont(true, 7.8, black);
      doc.text(formatAmount(computed.lineTotal), colPositions[7] + columns[7].width - 1.5, textBaseline, {
        align: 'right',
      });

      if (idx < note.items.length - 1) {
        drawRule(marginX, y + rowHeight, rightEdge, y + rowHeight, lightRule, 0.2);
      }

      y += rowHeight;
    }
  }

  // Closing table bottom rule
  drawRule(marginX, y, rightEdge, y, black, 0.35);
  y += 7;

  if (y + 52 > pageHeight - 16) {
    doc.addPage();
    y = 18;
  }

  // --- 4. BOTTOM SPLIT: Payment Info (Left) & Economic Summary (Right) ---
  const blockStartY = y;
  const leftBlockW = 102;
  const sumW = 72;
  const sumX = rightEdge - sumW;

  // Left: Payment Information
  let payY = blockStartY;
  setFont(true, 7.4, darkGray);
  doc.text('INFORMACIÓN DE PAGO', marginX, payY);
  setFont(false, 7.4, darkGray);
  doc.text(
    `${totals.totalUnits} ${totals.totalUnits === 1 ? 'unidad' : 'unidades'}`,
    marginX + leftBlockW,
    payY,
    { align: 'right' }
  );
  payY += 1.8;
  drawRule(marginX, payY, marginX + leftBlockW, payY, lightRule, 0.25);
  payY += 4.5;

  setFont(false, 8.1, darkGray);
  doc.text('Condición de pago', marginX, payY);
  setFont(true, 8.1, black);
  doc.text(note.paymentCondition, marginX + leftBlockW, payY, { align: 'right' });
  payY += 5.4;

  setFont(true, 7.4, darkGray);
  doc.text('MÉTODOS UTILIZADOS', marginX, payY);
  payY += 4.4;

  for (const payment of effectivePayments) {
    const refText = payment.reference?.trim() ? ` · Ref. ${payment.reference.trim()}` : '';
    const amountText = `S/ ${formatAmount(payment.amount)}`;
    const maxMethodW = leftBlockW - 24;
    setFont(true, 8.1, black);
    const methodW = doc.getTextWidth(payment.method);
    doc.text(payment.method, marginX, payY);
    if (refText) {
      setFont(false, 7.5, darkGray);
      const availRefW = Math.max(20, maxMethodW - methodW);
      const refLines = doc.splitTextToSize(refText, availRefW);
      doc.text(refLines, marginX + methodW, payY);
      setFont(true, 8.1, black);
      doc.text(amountText, marginX + leftBlockW, payY, { align: 'right' });
      payY += Math.max(1, refLines.length) * 3.8 + 1.0;
    } else {
      doc.text(amountText, marginX + leftBlockW, payY, { align: 'right' });
      payY += 4.8;
    }
  }

  payY += 0.8;
  drawRule(marginX, payY, marginX + leftBlockW, payY, lightRule, 0.25);
  payY += 4.6;

  setFont(false, 8.1, darkGray);
  doc.text('Total recibido', marginX, payY);
  setFont(true, 8.3, black);
  doc.text(`S/ ${formatAmount(totals.totalPaid)}`, marginX + leftBlockW, payY, { align: 'right' });
  payY += 4.8;

  if (!note.autoSyncSinglePayment && reconciliation.state === 'due') {
    const boxH = 6.8;
    doc.setFillColor(...softTint);
    doc.setDrawColor(...black);
    doc.setLineWidth(0.25);
    doc.rect(marginX, payY - 0.8, leftBlockW, boxH, 'FD');
    setFont(true, 7.8, black);
    doc.text('SALDO PENDIENTE', marginX + 2.5, payY + 3.7);
    setFont(true, 8.6, black);
    doc.text(`S/ ${formatAmount(reconciliation.balanceDue)}`, marginX + leftBlockW - 2.5, payY + 3.7, {
      align: 'right',
    });
    payY += boxH + 2.0;
  } else if (!note.autoSyncSinglePayment && reconciliation.state === 'change') {
    const boxH = 6.4;
    doc.setFillColor(...softTint);
    doc.setDrawColor(...lightRule);
    doc.setLineWidth(0.25);
    doc.rect(marginX, payY - 0.8, leftBlockW, boxH, 'FD');
    setFont(false, 7.8, darkGray);
    doc.text('Vuelto', marginX + 2.5, payY + 3.5);
    setFont(true, 8.4, black);
    doc.text(`S/ ${formatAmount(reconciliation.changeAmount)}`, marginX + leftBlockW - 2.5, payY + 3.5, {
      align: 'right',
    });
    payY += boxH + 2.0;
  }

  if (note.notes.trim()) {
    payY += 2.5;
    setFont(false, 7.9, darkGray);
    const noteLines = doc.splitTextToSize(note.notes.trim(), leftBlockW - 7);
    const obsH = noteLines.length * 3.7 + 7.2;
    doc.setFillColor(...softTint);
    doc.setDrawColor(...lightRule);
    doc.setLineWidth(0.25);
    doc.rect(marginX, payY - 1.5, leftBlockW, obsH, 'FD');
    // Sleek left black accent bar matching preview
    doc.setFillColor(...black);
    doc.rect(marginX, payY - 1.5, 0.85, obsH, 'F');

    setFont(true, 7.2, black);
    doc.text('OBSERVACIONES', marginX + 3.5, payY + 2.5);
    setFont(false, 7.9, darkGray);
    doc.text(noteLines, marginX + 3.5, payY + 6.4);
    payY += obsH + 2;
  }

  // Right: Economic Summary
  let sumY = blockStartY;
  setFont(true, 7.4, darkGray);
  doc.text('RESUMEN ECONÓMICO', sumX, sumY);
  sumY += 1.8;
  drawRule(sumX, sumY, rightEdge, sumY, lightRule, 0.25);
  sumY += 4.6;

  setFont(false, 8.1, darkGray);
  doc.text('Subtotal', sumX + 0.5, sumY);
  setFont(true, 8.3, black);
  doc.text(`S/ ${formatAmount(totals.subtotalGross)}`, rightEdge - 0.5, sumY, { align: 'right' });
  sumY += 4.6;

  setFont(false, 8.1, darkGray);
  doc.text('Descuentos', sumX + 0.5, sumY);
  setFont(totals.totalDiscount > 0, 8.3, totals.totalDiscount > 0 ? black : mutedGray);
  doc.text(
    totals.totalDiscount > 0 ? `- S/ ${formatAmount(totals.totalDiscount)}` : 'S/ 0.00',
    rightEdge - 0.5,
    sumY,
    { align: 'right' }
  );
  sumY += 4.6;

  if (igv) {
    drawRule(sumX, sumY - 2.3, rightEdge, sumY - 2.3, lightRule, 0.22);
    sumY += 1.4;
    setFont(false, 8.1, darkGray);
    doc.text('Op. Gravada', sumX + 0.5, sumY);
    setFont(true, 8.3, black);
    doc.text(`S/ ${formatAmount(igv.taxableBase)}`, rightEdge - 0.5, sumY, { align: 'right' });
    sumY += 4.6;

    setFont(false, 8.1, darkGray);
    doc.text('IGV (18%)', sumX + 0.5, sumY);
    setFont(true, 8.3, black);
    doc.text(`S/ ${formatAmount(igv.igvAmount)}`, rightEdge - 0.5, sumY, { align: 'right' });
    sumY += 4.6;
  }

  sumY += 0.6;
  // Visually prominent solid #111111 Total Bar
  const totalBarH = 10.2;
  doc.setFillColor(...black);
  doc.roundedRect(sumX, sumY, sumW, totalBarH, 0.9, 0.9, 'F');

  setFont(true, 8.2, white);
  doc.text('TOTAL A PAGAR', sumX + 3.4, sumY + 6.4);
  setFont(true, 11.4, white);
  doc.text(`S/ ${formatAmount(totals.grandTotal)}`, rightEdge - 3.4, sumY + 6.6, {
    align: 'right',
  });

  // --- 5. ENTERPRISE FOOTER ---
  const contentBottom = Math.max(payY + 4, sumY + totalBarH + 6);
  const footerY = Math.max(contentBottom + 6, pageHeight - 14);
  if (footerY <= pageHeight - 8) {
    drawRule(marginX, footerY - 4.2, rightEdge, footerY - 4.2, lightRule, 0.25);
    const footerContactParts = [
      companyPhone ? `WhatsApp: ${companyPhone}` : '',
      companyWebsite.toLowerCase(),
    ].filter(Boolean);

    setFont(true, 7.6, black);
    doc.text(companyDisplayName, marginX, footerY);
    if (footerContactParts.length > 0) {
      const nameW = doc.getTextWidth(companyDisplayName);
      setFont(false, 7.4, darkGray);
      doc.text(`  |  ${footerContactParts.join('  ·  ')}`, marginX + nameW, footerY);
    }

    setFont(false, 7.5, darkGray);
    doc.text('Gracias por su preferencia', rightEdge, footerY, { align: 'right' });
  }

  const fileName = `Nota-de-Venta-${docNumber}.pdf`;
  doc.save(fileName);
  return fileName;
}
