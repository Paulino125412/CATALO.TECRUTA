import QRCode from 'qrcode';
import { formatPhoneDisplay } from './catalog.ts';
import {
  type SaleNoteDocumentData,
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
  resolveEffectivePayments,
  shouldShowDueDate,
  shouldShowHowToPayBlock,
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
 * Converts a custom company logo (data URL or same-origin path) into a soft charcoal (#2B2B2B floor)
 * monochrome PNG data URL so even pure-black logos match the gentle charcoal aesthetic 1:1.
 */
async function loadCharcoalLogo(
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
        const maxW = 460;
        const maxH = 180;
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
        // Remap luminance [0..255] -> [43..255] so black pixels render as soft charcoal #2B2B2B
        const charcoalFloor = 43;
        for (let i = 0; i < pixels.length; i += 4) {
          const gray = Math.round(0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]);
          const mapped = Math.min(255, Math.round(charcoalFloor + (gray / 255) * (255 - charcoalFloor)));
          pixels[i] = mapped;
          pixels[i + 1] = mapped;
          pixels[i + 2] = mapped;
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

async function generateCharcoalQrDataUrl(url: string): Promise<string | null> {
  if (!url) return null;
  try {
    return await QRCode.toDataURL(url, {
      width: 220,
      margin: 1,
      color: {
        dark: '#2B2B2B',
        light: '#FFFFFF',
      },
    });
  } catch {
    return null;
  }
}

type PdfColumn = {
  key: 'sku' | 'qty' | 'unit' | 'desc' | 'brand' | 'price' | 'dto' | 'total';
  label: string;
  width: number;
  align: 'left' | 'center' | 'right';
};

function buildPdfColumns(note: SaleNoteDocumentData, usableWidth: number): PdfColumn[] {
  const { showSku, showDiscount, showBrand } = getVisibleTableColumns(
    note.items,
    note.company.name
  );

  const skuW = showSku ? 24 : 0;
  const qtyW = 12;
  const unitW = 12.5;
  const brandW = showBrand ? 19 : 0;
  const priceW = 19;
  const dtoW = showDiscount ? 16 : 0;
  const totalW = 21;
  const descW = usableWidth - (skuW + qtyW + unitW + brandW + priceW + dtoW + totalW);

  const cols: PdfColumn[] = [];
  if (showSku) cols.push({ key: 'sku', label: 'COD.', width: skuW, align: 'left' });
  cols.push({ key: 'qty', label: 'CANT.', width: qtyW, align: 'center' });
  cols.push({ key: 'unit', label: 'UND.', width: unitW, align: 'center' });
  cols.push({ key: 'desc', label: 'DESCRIPCIÓN', width: descW, align: 'left' });
  if (showBrand) cols.push({ key: 'brand', label: 'MARCA', width: brandW, align: 'left' });
  cols.push({ key: 'price', label: 'P.UNIT', width: priceW, align: 'right' });
  if (showDiscount) cols.push({ key: 'dto', label: 'DTO.', width: dtoW, align: 'right' });
  cols.push({ key: 'total', label: 'TOTAL', width: totalW, align: 'right' });
  return cols;
}

export async function downloadSalesNotePdf(note: SaleNoteDocumentData): Promise<string> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const docNumber = formatCorrelative(note.series, note.correlative);
  const companyDisplayName = (note.company.name || 'TECRUTA').trim().toUpperCase();
  const companyPhone = note.company.phone.trim();
  const whatsappUrl = buildSalesNoteWhatsappUrl(companyPhone, docNumber, companyDisplayName);

  const [fonts, customLogo, qrDataUrl] = await Promise.all([
    loadDejaVuFonts(),
    note.company.logo ? loadCharcoalLogo(note.company.logo) : Promise.resolve(null),
    generateCharcoalQrDataUrl(whatsappUrl),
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

  // Soft Charcoal Monochrome Palette (ZERO blue, ZERO pure black fills)
  const charcoal: [number, number, number] = [43, 43, 43]; // #2B2B2B
  const white: [number, number, number] = [255, 255, 255]; // #FFFFFF
  const midGray: [number, number, number] = [107, 107, 107]; // #6B6B6B
  const stampBorder: [number, number, number] = [191, 191, 191]; // #BFBFBF
  const lightRule: [number, number, number] = [221, 221, 221]; // #DDDDDD
  const softFill: [number, number, number] = [243, 243, 243]; // #F3F3F3

  const setFont = (bold: boolean, size: number, color: [number, number, number] = charcoal) => {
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

  const totals = computeNoteTotals(note.items, note.payments, note.autoSyncSinglePayment);
  const effectivePayments = resolveEffectivePayments(
    note.payments,
    totals.grandTotal,
    note.autoSyncSinglePayment
  );
  const reconciliation = computePaymentReconciliation(totals.grandTotal, totals.totalPaid);
  const igv = note.showIgvBreakdown ? computeIgvBreakdown(totals.grandTotal) : null;
  const showHowToPay = shouldShowHowToPayBlock(note, totals, reconciliation);

  const companyTagline = (note.company.tagline || '').trim();
  const companyRuc = note.company.ruc.trim();
  const companyAddress = note.company.addressLine1.trim();
  const companyWebsite = note.company.addressLine2.trim().toLowerCase();
  const companyEmail = note.company.email.trim().toLowerCase();
  const companyYapePlin = (note.company.yapePlin || '').trim();
  const companyBankAccounts = (note.company.bankAccounts || '').trim();
  const companyWarranty = (note.company.warrantyText || '').trim();

  const issueDateDisplay = formatNoteDateDisplay(note.issueDateTime);
  const dueDateDisplay = formatNoteDateDisplay(note.dueDate);
  const showDueDate = shouldShowDueDate(note);
  const statusLabel = formatSaleNoteStatusLabel(note.client.status);
  const isAnnulled = note.client.status === 'ANULADO';

  const primaryDigits = extractPrimaryWhatsappDigits(companyPhone);
  const primaryWhatsappDisplay = primaryDigits
    ? formatPhoneDisplay(
        primaryDigits.startsWith('51') && primaryDigits.length === 11
          ? primaryDigits.slice(2)
          : primaryDigits
      )
    : '';

  const drawContinuationHeader = (): number => {
    const topY = 12;
    setFont(true, 8.2, charcoal);
    doc.text(companyDisplayName, marginX, topY);
    setFont(false, 8.0, midGray);
    doc.text(
      `NOTA DE VENTA ${docNumber}${issueDateDisplay ? `  ·  ${issueDateDisplay}` : ''}`,
      rightEdge,
      topY,
      { align: 'right' }
    );
    drawRule(marginX, topY + 2.6, rightEdge, topY + 2.6, lightRule, 0.28);
    return topY + 6.4;
  };

  // --- 1. SOFT CHARCOAL HEADER (Large Logo + Company Info + Soft Comprobante Box with Date) ---
  const headerTopY = 13;
  let logoRightX = marginX;
  let logoBottomY = headerTopY;

  if (customLogo) {
    const maxLogoW = 42;
    const maxLogoH = 14.5;
    const scale = Math.min(maxLogoW / customLogo.width, maxLogoH / customLogo.height);
    const drawW = customLogo.width * scale;
    const drawH = customLogo.height * scale;
    doc.addImage(customLogo.dataUrl, 'PNG', marginX, headerTopY + 0.4, drawW, drawH);
    logoRightX = marginX + drawW + 4;
    logoBottomY = headerTopY + drawH + 1;
  } else {
    const emblemSize = 13.5;
    const ex = marginX;
    const ey = headerTopY + 0.5;
    doc.setFillColor(...charcoal);
    doc.roundedRect(ex, ey, emblemSize, emblemSize, 2, 2, 'F');

    doc.setFillColor(...white);
    const u = emblemSize / 40;
    doc.rect(ex + 9 * u, ey + 12 * u, 22 * u, 4.2 * u, 'F');
    doc.rect(ex + 17.8 * u, ey + 15.8 * u, 4.4 * u, 14.2 * u, 'F');
    doc.circle(ex + 28.5 * u, ey + 27.2 * u, 2.6 * u, 'F');

    logoRightX = ex + emblemSize + 4;
    logoBottomY = ey + emblemSize;
  }

  // Right Comprobante Box (Soft #F3F3F3 header band + fine #DDDDDD border + Number + dd/mm/aaaa Date)
  const boxWidth = 61;
  const boxX = rightEdge - boxWidth;
  const boxY = headerTopY;
  const boxBandH = 7.0;
  const boxBodyH = issueDateDisplay ? 15.6 : 11.5;
  const boxTotalH = boxBandH + boxBodyH;

  doc.setFillColor(...softFill);
  doc.rect(boxX, boxY, boxWidth, boxBandH, 'F');
  doc.setDrawColor(...lightRule);
  doc.setLineWidth(0.3);
  doc.roundedRect(boxX, boxY, boxWidth, boxTotalH, 1, 1, 'S');
  drawRule(boxX, boxY + boxBandH, boxX + boxWidth, boxY + boxBandH, lightRule, 0.25);

  setFont(true, 8.0, charcoal);
  doc.text('NOTA DE VENTA', boxX + boxWidth / 2, boxY + 4.8, { align: 'center' });

  setFont(true, 12.0, charcoal);
  doc.text(docNumber, boxX + boxWidth / 2, boxY + boxBandH + 6.8, { align: 'center' });

  if (issueDateDisplay) {
    setFont(false, 8.0, midGray);
    doc.text(`Fecha: ${issueDateDisplay}`, boxX + boxWidth / 2, boxY + boxBandH + 12.2, {
      align: 'center',
    });
  }

  // Company info beside logo (only non-empty fields)
  const infoMaxW = Math.max(52, boxX - logoRightX - 5);
  let leftY = headerTopY + 4.6;

  setFont(true, 14.2, charcoal);
  const companyLines = doc.splitTextToSize(companyDisplayName, infoMaxW);
  doc.text(companyLines, logoRightX, leftY);
  leftY += companyLines.length * 5.0;

  if (companyTagline) {
    setFont(false, 8.5, midGray);
    const taglineLines = doc.splitTextToSize(companyTagline, infoMaxW);
    doc.text(taglineLines, logoRightX, leftY);
    leftY += taglineLines.length * 3.7 + 0.3;
  }

  if (companyRuc) {
    setFont(true, 8.5, charcoal);
    doc.text(`RUC ${companyRuc}`, logoRightX, leftY);
    leftY += 4.0;
  }

  setFont(false, 8.0, midGray);
  if (companyAddress) {
    const addrLines = doc.splitTextToSize(companyAddress, infoMaxW);
    doc.text(addrLines, logoRightX, leftY);
    leftY += addrLines.length * 3.6 + 0.4;
  }

  const webEmailLine = [companyWebsite, companyEmail].filter(Boolean).join('  ·  ');
  if (webEmailLine) {
    const webLines = doc.splitTextToSize(webEmailLine, infoMaxW);
    doc.text(webLines, logoRightX, leftY);
    leftY += webLines.length * 3.6 + 0.3;
  }

  if (companyPhone) {
    const phoneLines = doc.splitTextToSize(companyPhone, infoMaxW);
    doc.text(phoneLines, logoRightX, leftY);
    leftY += phoneLines.length * 3.6;
  }

  let y = Math.max(leftY, logoBottomY, boxY + boxTotalH) + 3.8;
  drawRule(marginX, y, rightEdge, y, lightRule, 0.3);
  y += 5.2;

  // --- 2. CLIENT & DISCRETE STATUS STAMP ---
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
    ['Estado', statusLabel],
    ...(showDueDate && dueDateDisplay
      ? ([['Vencimiento', dueDateDisplay]] as [string, string][])
      : []),
    ...(note.seller.trim() ? ([['Vendedor', note.seller.trim()]] as [string, string][]) : []),
  ];

  let leftMetaY = y;
  for (const [lbl, val, isBoldVal] of leftMetaRows) {
    setFont(false, 8.0, midGray);
    doc.text(lbl, marginX, leftMetaY);
    const isEmptyClient = lbl === 'Cliente' && !note.client.name.trim();
    setFont(isBoldVal && !isEmptyClient, 8.2, isEmptyClient ? midGray : charcoal);
    const formattedVal = lbl === 'Cliente' && !isEmptyClient ? val.toUpperCase() : val;
    const valLines = doc.splitTextToSize(formattedVal, leftValW);
    doc.text(valLines, marginX + leftLabelW, leftMetaY);
    leftMetaY += Math.max(1, valLines.length) * 3.8 + 1.2;
  }

  let rightMetaY = y;
  for (const [lbl, val] of rightMetaRows) {
    setFont(false, 8.0, midGray);
    doc.text(lbl, rightMetaX, rightMetaY);

    if (lbl === 'Estado') {
      // Discrete gray-bordered stamp
      setFont(true, 7.6, isAnnulled ? midGray : charcoal);
      const stampText = val.toUpperCase();
      const textW = doc.getTextWidth(stampText);
      const stampPadX = 2.8;
      const stampW = textW + stampPadX * 2;
      const stampH = 5.2;
      const stampX = rightEdge - stampW;
      const stampY = rightMetaY - 3.6;

      doc.setFillColor(...softFill);
      doc.setDrawColor(...stampBorder);
      doc.setLineWidth(0.28);
      doc.roundedRect(stampX, stampY, stampW, stampH, 0.8, 0.8, 'FD');
      doc.text(stampText, stampX + stampW / 2, rightMetaY - 0.1, { align: 'center' });
      if (isAnnulled) {
        drawRule(
          stampX + stampPadX,
          rightMetaY - 1.1,
          stampX + stampW - stampPadX,
          rightMetaY - 1.1,
          midGray,
          0.25
        );
      }
      rightMetaY += 5.4;
    } else if (lbl === 'Vencimiento') {
      setFont(false, 8.1, charcoal);
      doc.text(val, rightEdge, rightMetaY, { align: 'right' });
      rightMetaY += 5.0;
    } else {
      setFont(false, 8.1, charcoal);
      const valMaxW = rightEdge - rightMetaX - 24;
      const valLines = doc.splitTextToSize(val, valMaxW);
      doc.text(valLines, rightEdge, rightMetaY, { align: 'right' });
      rightMetaY += Math.max(1, valLines.length) * 3.8 + 1.2;
    }
  }

  const metaEndY = Math.max(leftMetaY, rightMetaY) + 0.6;
  drawRule(dividerX, metaStartY, dividerX, metaEndY - 2, lightRule, 0.25);
  drawRule(marginX, metaEndY, rightEdge, metaEndY, lightRule, 0.25);

  y = metaEndY + 5.0;

  // --- 3. DYNAMIC PRODUCTS TABLE (Hides Empty Columns, Repeats Header Across Pages) ---
  const columns = buildPdfColumns(note, usableWidth);
  const colPositions: number[] = [];
  let cursorX = marginX;
  for (const col of columns) {
    colPositions.push(cursorX);
    cursorX += col.width;
  }

  const drawTableHeader = (startY: number): number => {
    const headerH = 7.6;
    doc.setFillColor(...softFill);
    doc.rect(marginX, startY, usableWidth, headerH, 'F');
    drawRule(marginX, startY, rightEdge, startY, lightRule, 0.3);
    drawRule(marginX, startY + headerH, rightEdge, startY + headerH, lightRule, 0.3);

    const textY = startY + 5.0;
    setFont(true, 7.2, charcoal);
    columns.forEach((col, i) => {
      const pad = i === 0 || i === columns.length - 1 ? 2.0 : 1.5;
      const x =
        col.align === 'right'
          ? colPositions[i] + col.width - pad
          : col.align === 'center'
            ? colPositions[i] + col.width / 2
            : colPositions[i] + pad;
      doc.text(col.label, x, textY, { align: col.align });
    });
    return startY + headerH;
  };

  y = drawTableHeader(y);

  const tablePageBottomLimit = pageHeight - 22;

  if (note.items.length === 0) {
    setFont(false, 8.2, midGray);
    doc.text('Sin productos agregados en esta nota de venta.', marginX + usableWidth / 2, y + 8, {
      align: 'center',
    });
    y += 14;
  } else {
    for (let idx = 0; idx < note.items.length; idx++) {
      const item = note.items[idx];
      const computed = computeItemTotals(item);

      const cellLines = new Map<string, string[]>();
      let maxLines = 1;

      for (const col of columns) {
        if (col.key === 'sku') {
          setFont(false, 7.2, midGray);
          const lines = doc.splitTextToSize(item.sku || '—', col.width - 3.5);
          cellLines.set('sku', lines);
          maxLines = Math.max(maxLines, lines.length);
        } else if (col.key === 'desc') {
          setFont(true, 7.7, charcoal);
          const descText = (item.description || '').trim();
          const lines = descText ? doc.splitTextToSize(descText, col.width - 3.5) : [];
          cellLines.set('desc', lines);
          maxLines = Math.max(maxLines, Math.max(1, lines.length));
        } else if (col.key === 'brand') {
          setFont(false, 7.2, midGray);
          const visibleBrand = formatItemBrandForDisplay(item.brand, note.company.name);
          const lines = visibleBrand
            ? doc.splitTextToSize(visibleBrand.toUpperCase(), col.width - 3)
            : [];
          cellLines.set('brand', lines);
          maxLines = Math.max(maxLines, Math.max(1, lines.length));
        }
      }

      const rowHeight = maxLines * 3.8 + 4.0;

      if (y + rowHeight > tablePageBottomLimit) {
        drawRule(marginX, y, rightEdge, y, lightRule, 0.3);
        doc.addPage();
        y = drawContinuationHeader();
        y = drawTableHeader(y);
      }

      const textBaseline = y + 4.7;

      columns.forEach((col, i) => {
        const pad = i === 0 || i === columns.length - 1 ? 2.0 : 1.5;
        const leftX = colPositions[i] + pad;
        const centerX = colPositions[i] + col.width / 2;
        const rightX = colPositions[i] + col.width - pad;

        if (col.key === 'sku') {
          setFont(false, 7.2, midGray);
          doc.text(cellLines.get('sku') || ['—'], leftX, textBaseline);
        } else if (col.key === 'qty') {
          setFont(true, 7.7, charcoal);
          doc.text(String(item.quantity), centerX, textBaseline, { align: 'center' });
        } else if (col.key === 'unit') {
          setFont(false, 7.2, midGray);
          doc.text(formatUnitForDisplay(item.unit), centerX, textBaseline, { align: 'center' });
        } else if (col.key === 'desc') {
          const descLines = cellLines.get('desc') || [];
          if (descLines.length > 0) {
            setFont(true, 7.7, charcoal);
            doc.text(descLines, leftX, textBaseline);
          }
        } else if (col.key === 'brand') {
          const brandLines = cellLines.get('brand') || [];
          if (brandLines.length > 0) {
            setFont(false, 7.2, midGray);
            doc.text(brandLines, leftX, textBaseline);
          }
        } else if (col.key === 'price') {
          setFont(false, 7.7, charcoal);
          doc.text(formatAmount(item.unitPrice), rightX, textBaseline, { align: 'right' });
        } else if (col.key === 'dto') {
          setFont(computed.discountAmount > 0, 7.5, computed.discountAmount > 0 ? charcoal : midGray);
          doc.text(
            computed.discountAmount > 0 ? `-${formatAmount(computed.discountAmount)}` : '0.00',
            rightX,
            textBaseline,
            { align: 'right' }
          );
        } else if (col.key === 'total') {
          setFont(true, 7.9, charcoal);
          doc.text(formatAmount(computed.lineTotal), rightX, textBaseline, { align: 'right' });
        }
      });

      if (idx < note.items.length - 1) {
        drawRule(marginX, y + rowHeight, rightEdge, y + rowHeight, lightRule, 0.2);
      }

      y += rowHeight;
    }
  }

  drawRule(marginX, y, rightEdge, y, lightRule, 0.3);
  y += 6.5;

  // Estimate height of bottom summary + payment + observations so we never clip across page breaks
  const obsLines = note.notes.trim() ? doc.splitTextToSize(note.notes.trim(), 95) : [];
  const estPayBlockH =
    32 +
    effectivePayments.length * 5.2 +
    (!note.autoSyncSinglePayment && reconciliation.state !== 'exact' ? 8 : 0) +
    (obsLines.length > 0 ? obsLines.length * 3.8 + 10 : 0);
  const estSumBlockH = 34 + (igv ? 11 : 0) + (totals.totalDiscount > 0 ? 5 : 0);
  const bottomSplitHeight = Math.max(estPayBlockH, estSumBlockH);

  const footerReserve = companyWarranty || qrDataUrl ? 34 : 18;
  if (y + bottomSplitHeight > pageHeight - footerReserve) {
    doc.addPage();
    y = drawContinuationHeader();
  }

  // --- 4. BOTTOM SPLIT: Payment Info (Left) & Economic Summary (Right) ---
  const blockStartY = y;
  const leftBlockW = 102;
  const sumW = 72;
  const sumX = rightEdge - sumW;

  // Left: Payment Information
  let payY = blockStartY;
  setFont(true, 7.4, midGray);
  doc.text('INFORMACIÓN DE PAGO', marginX, payY);
  setFont(false, 7.4, midGray);
  doc.text(
    `${totals.totalUnits} ${totals.totalUnits === 1 ? 'unidad' : 'unidades'}`,
    marginX + leftBlockW,
    payY,
    { align: 'right' }
  );
  payY += 1.8;
  drawRule(marginX, payY, marginX + leftBlockW, payY, lightRule, 0.25);
  payY += 4.5;

  setFont(false, 8.1, midGray);
  doc.text('Condición de pago', marginX, payY);
  setFont(true, 8.1, charcoal);
  doc.text(note.paymentCondition, marginX + leftBlockW, payY, { align: 'right' });
  payY += 5.2;

  setFont(true, 7.4, midGray);
  doc.text(effectivePayments.length > 1 ? 'MÉTODOS UTILIZADOS' : 'MÉTODO DE PAGO', marginX, payY);
  payY += 4.4;

  for (const payment of effectivePayments) {
    const refText = payment.reference?.trim() ? ` · Ref. ${payment.reference.trim()}` : '';
    const amountText = `S/ ${formatAmount(payment.amount)}`;
    const maxMethodW = leftBlockW - 24;
    setFont(true, 8.1, charcoal);
    const methodW = doc.getTextWidth(payment.method);
    doc.text(payment.method, marginX, payY);
    if (refText) {
      setFont(false, 7.5, midGray);
      const availRefW = Math.max(20, maxMethodW - methodW);
      const refLines = doc.splitTextToSize(refText, availRefW);
      doc.text(refLines, marginX + methodW, payY);
      setFont(true, 8.1, charcoal);
      doc.text(amountText, marginX + leftBlockW, payY, { align: 'right' });
      payY += Math.max(1, refLines.length) * 3.8 + 1.0;
    } else {
      doc.text(amountText, marginX + leftBlockW, payY, { align: 'right' });
      payY += 4.6;
    }
  }

  payY += 0.8;
  drawRule(marginX, payY, marginX + leftBlockW, payY, lightRule, 0.25);
  payY += 4.6;

  setFont(false, 8.1, midGray);
  doc.text('Total recibido', marginX, payY);
  setFont(true, 8.3, charcoal);
  doc.text(`S/ ${formatAmount(totals.totalPaid)}`, marginX + leftBlockW, payY, { align: 'right' });
  payY += 4.8;

  if (!note.autoSyncSinglePayment && reconciliation.state === 'due') {
    const boxH = 6.8;
    doc.setFillColor(...softFill);
    doc.setDrawColor(...lightRule);
    doc.setLineWidth(0.28);
    doc.roundedRect(marginX, payY - 0.8, leftBlockW, boxH, 0.8, 0.8, 'FD');
    setFont(true, 7.8, charcoal);
    doc.text('SALDO PENDIENTE', marginX + 2.5, payY + 3.7);
    setFont(true, 8.6, charcoal);
    doc.text(`S/ ${formatAmount(reconciliation.balanceDue)}`, marginX + leftBlockW - 2.5, payY + 3.7, {
      align: 'right',
    });
    payY += boxH + 2.0;
  } else if (!note.autoSyncSinglePayment && reconciliation.state === 'change') {
    const boxH = 6.4;
    doc.setFillColor(...softFill);
    doc.setDrawColor(...lightRule);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, payY - 0.8, leftBlockW, boxH, 0.8, 0.8, 'FD');
    setFont(false, 7.8, midGray);
    doc.text('Vuelto', marginX + 2.5, payY + 3.5);
    setFont(true, 8.4, charcoal);
    doc.text(`S/ ${formatAmount(reconciliation.changeAmount)}`, marginX + leftBlockW - 2.5, payY + 3.5, {
      align: 'right',
    });
    payY += boxH + 2.0;
  }

  if (obsLines.length > 0) {
    payY += 2.2;
    const obsH = obsLines.length * 3.7 + 7.2;
    doc.setFillColor(...softFill);
    doc.setDrawColor(...lightRule);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, payY - 1.5, leftBlockW, obsH, 0.9, 0.9, 'FD');

    setFont(true, 7.2, charcoal);
    doc.text('OBSERVACIONES', marginX + 3.2, payY + 2.5);
    setFont(false, 7.9, midGray);
    doc.text(obsLines, marginX + 3.2, payY + 6.4);
    payY += obsH + 2;
  }

  // Right: Economic Summary (Soft #F3F3F3 Total Box — Size & Bold, NO Dark Fill)
  let sumY = blockStartY;
  setFont(true, 7.4, midGray);
  doc.text('RESUMEN ECONÓMICO', sumX, sumY);
  sumY += 1.8;
  drawRule(sumX, sumY, rightEdge, sumY, lightRule, 0.25);
  sumY += 4.6;

  setFont(false, 8.1, midGray);
  doc.text('Subtotal', sumX + 0.5, sumY);
  setFont(true, 8.3, charcoal);
  doc.text(`S/ ${formatAmount(totals.subtotalGross)}`, rightEdge - 0.5, sumY, { align: 'right' });
  sumY += 4.6;

  if (totals.totalDiscount > 0) {
    setFont(false, 8.1, midGray);
    doc.text('Descuentos', sumX + 0.5, sumY);
    setFont(true, 8.3, charcoal);
    doc.text(`- S/ ${formatAmount(totals.totalDiscount)}`, rightEdge - 0.5, sumY, {
      align: 'right',
    });
    sumY += 4.6;
  }

  if (igv) {
    drawRule(sumX, sumY - 2.3, rightEdge, sumY - 2.3, lightRule, 0.22);
    sumY += 1.4;
    setFont(false, 8.1, midGray);
    doc.text('Op. Gravada', sumX + 0.5, sumY);
    setFont(true, 8.3, charcoal);
    doc.text(`S/ ${formatAmount(igv.taxableBase)}`, rightEdge - 0.5, sumY, { align: 'right' });
    sumY += 4.6;

    setFont(false, 8.1, midGray);
    doc.text('IGV (18%)', sumX + 0.5, sumY);
    setFont(true, 8.3, charcoal);
    doc.text(`S/ ${formatAmount(igv.igvAmount)}`, rightEdge - 0.5, sumY, { align: 'right' });
    sumY += 4.6;
  }

  sumY += 1.0;
  const totalBarH = 11.4;
  doc.setFillColor(...softFill);
  doc.setDrawColor(...lightRule);
  doc.setLineWidth(0.32);
  doc.roundedRect(sumX, sumY, sumW, totalBarH, 1.0, 1.0, 'FD');

  setFont(true, 8.4, charcoal);
  doc.text('TOTAL', sumX + 3.4, sumY + 7.2);
  setFont(true, 13.4, charcoal);
  doc.text(`S/ ${formatAmount(totals.grandTotal)}`, rightEdge - 3.4, sumY + 7.5, {
    align: 'right',
  });

  let afterSplitY = Math.max(payY + 2, sumY + totalBarH + 4);

  // --- 4B. CONDITIONAL "CÓMO PAGAR" BLOCK (ONLY when there is a pending balance) ---
  if (showHowToPay) {
    const pendingAmountToPay =
      !note.autoSyncSinglePayment && reconciliation.state === 'due'
        ? reconciliation.balanceDue
        : note.client.status === 'PENDIENTE'
          ? totals.grandTotal
          : 0;

    setFont(false, 7.9, charcoal);
    const hasBothPayCols = Boolean(companyYapePlin && companyBankAccounts);
    const yapeLines = companyYapePlin
      ? doc.splitTextToSize(companyYapePlin, hasBothPayCols ? 72 : usableWidth - 8)
      : [];
    const bankLines = companyBankAccounts
      ? doc.splitTextToSize(companyBankAccounts, hasBothPayCols ? 96 : usableWidth - 8)
      : [];
    const fallbackLines =
      !companyYapePlin && !companyBankAccounts
        ? doc.splitTextToSize(
            companyPhone
              ? `Coordina tu pago y envía tu constancia por WhatsApp al ${companyPhone}.`
              : 'Coordina el pago del saldo pendiente directamente con el vendedor.',
            usableWidth - 8
          )
        : [];

    const bodyLinesCount = Math.max(1, yapeLines.length, bankLines.length, fallbackLines.length);
    const hasConfirmLine = Boolean((companyYapePlin || companyBankAccounts) && companyPhone);
    const howToPayH =
      11.5 +
      (companyYapePlin || companyBankAccounts ? 4.2 : 0) +
      bodyLinesCount * 3.8 +
      (hasConfirmLine ? 6.5 : 2.5);

    if (afterSplitY + howToPayH > pageHeight - footerReserve) {
      doc.addPage();
      afterSplitY = drawContinuationHeader();
    }

    const boxTop = afterSplitY + 1;
    doc.setFillColor(...softFill);
    doc.setDrawColor(...lightRule);
    doc.setLineWidth(0.28);
    doc.roundedRect(marginX, boxTop, usableWidth, howToPayH, 1, 1, 'FD');

    let curY = boxTop + 5.0;
    setFont(true, 7.6, charcoal);
    doc.text('CÓMO PAGAR', marginX + 3.5, curY);
    if (pendingAmountToPay > 0) {
      setFont(true, 8.0, charcoal);
      doc.text(
        `Saldo por cancelar: S/ ${formatAmount(pendingAmountToPay)}`,
        rightEdge - 3.5,
        curY,
        { align: 'right' }
      );
    }
    curY += 2.0;
    drawRule(marginX + 3.5, curY, rightEdge - 3.5, curY, lightRule, 0.22);
    curY += 4.2;

    if (hasBothPayCols) {
      setFont(true, 7.0, midGray);
      doc.text('YAPE / PLIN', marginX + 3.5, curY);
      doc.text('CUENTAS BANCARIAS', marginX + 80, curY);
      curY += 3.8;
      setFont(false, 7.8, charcoal);
      doc.text(yapeLines, marginX + 3.5, curY);
      doc.text(bankLines, marginX + 80, curY);
      curY += Math.max(yapeLines.length, bankLines.length) * 3.8;
    } else if (companyYapePlin) {
      setFont(true, 7.0, midGray);
      doc.text('YAPE / PLIN', marginX + 3.5, curY);
      curY += 3.8;
      setFont(false, 7.8, charcoal);
      doc.text(yapeLines, marginX + 3.5, curY);
      curY += yapeLines.length * 3.8;
    } else if (companyBankAccounts) {
      setFont(true, 7.0, midGray);
      doc.text('CUENTAS BANCARIAS', marginX + 3.5, curY);
      curY += 3.8;
      setFont(false, 7.8, charcoal);
      doc.text(bankLines, marginX + 3.5, curY);
      curY += bankLines.length * 3.8;
    } else {
      setFont(false, 7.8, midGray);
      doc.text(fallbackLines, marginX + 3.5, curY);
      curY += fallbackLines.length * 3.8;
    }

    if (hasConfirmLine) {
      curY += 1.0;
      drawRule(marginX + 3.5, curY, rightEdge - 3.5, curY, lightRule, 0.2);
      curY += 3.8;
      setFont(false, 7.4, midGray);
      doc.text(
        `Envía tu constancia al WhatsApp ${companyPhone} indicando el N° ${docNumber}.`,
        marginX + 3.5,
        curY
      );
    }

    afterSplitY = boxTop + howToPayH + 4;
  }

  // --- 5. FOOTER: WARRANTY + WHATSAPP QR + COMPANY CONTACT ---
  const qrSizeMm = 17.5;
  const warrantyMaxW = qrDataUrl ? usableWidth - 54 : usableWidth;
  setFont(false, 7.5, midGray);
  const warrantyLines = companyWarranty
    ? doc.splitTextToSize(companyWarranty, warrantyMaxW)
    : [];
  const warrantySectionH =
    companyWarranty || qrDataUrl
      ? Math.max(qrDataUrl ? qrSizeMm + 4 : 0, warrantyLines.length * 3.5 + 7.5)
      : 0;
  const totalFooterH = warrantySectionH + 11;

  if (afterSplitY + totalFooterH > pageHeight - 10) {
    doc.addPage();
    afterSplitY = drawContinuationHeader();
  }

  const bottomLineY = pageHeight - 13;
  if (companyWarranty || qrDataUrl) {
    const warrantyBlockTop = Math.max(afterSplitY + 2, bottomLineY - warrantySectionH - 4.5);
    drawRule(marginX, warrantyBlockTop, rightEdge, warrantyBlockTop, lightRule, 0.25);

    const contentY = warrantyBlockTop + 4.2;
    if (companyWarranty) {
      setFont(true, 7.2, charcoal);
      doc.text('GARANTÍA Y CONDICIONES', marginX, contentY);
      setFont(false, 7.5, midGray);
      doc.text(warrantyLines, marginX, contentY + 4.0);
    } else if (qrDataUrl) {
      setFont(false, 7.5, midGray);
      doc.text(
        'Escanea el código QR para escribirnos directamente por WhatsApp sobre esta nota de venta.',
        marginX,
        contentY + 6.5
      );
    }

    if (qrDataUrl) {
      const qrX = rightEdge - qrSizeMm;
      const qrY = warrantyBlockTop + 2.8;
      doc.setDrawColor(...lightRule);
      doc.setLineWidth(0.25);
      doc.roundedRect(qrX - 0.8, qrY - 0.8, qrSizeMm + 1.6, qrSizeMm + 1.6, 0.8, 0.8, 'S');
      doc.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSizeMm, qrSizeMm);

      const labelRightX = qrX - 3.2;
      drawRule(
        labelRightX - 30,
        warrantyBlockTop + 3.0,
        labelRightX - 30,
        warrantyBlockTop + qrSizeMm + 2.5,
        lightRule,
        0.22
      );
      setFont(true, 7.2, charcoal);
      doc.text('WHATSAPP', labelRightX, qrY + 5.2, { align: 'right' });
      if (primaryWhatsappDisplay) {
        setFont(false, 7.4, midGray);
        doc.text(primaryWhatsappDisplay, labelRightX, qrY + 9.4, { align: 'right' });
      }
      setFont(false, 6.8, midGray);
      doc.text('Escanea para consultar', labelRightX, qrY + 13.4, { align: 'right' });
    }
  }

  // Final Bottom Contact Line on Last Page
  drawRule(marginX, bottomLineY - 4.0, rightEdge, bottomLineY - 4.0, lightRule, 0.25);
  const footerContactParts = [companyWebsite, companyPhone].filter(Boolean);

  setFont(true, 7.6, charcoal);
  doc.text(companyDisplayName, marginX, bottomLineY);
  if (footerContactParts.length > 0) {
    const nameW = doc.getTextWidth(companyDisplayName);
    setFont(false, 7.4, midGray);
    doc.text(`  |  ${footerContactParts.join('  ·  ')}`, marginX + nameW, bottomLineY);
  }

  const totalPagesCount = doc.getNumberOfPages();
  setFont(false, 7.4, midGray);
  doc.text(
    totalPagesCount > 1 ? 'Gracias por su preferencia' : 'Gracias por su preferencia',
    totalPagesCount > 1 ? rightEdge - 26 : rightEdge,
    bottomLineY,
    { align: 'right' }
  );

  // Page numbering across all pages when multi-page
  if (totalPagesCount > 1) {
    for (let p = 1; p <= totalPagesCount; p++) {
      doc.setPage(p);
      setFont(false, 7.2, midGray);
      doc.text(`Página ${p} de ${totalPagesCount}`, rightEdge, bottomLineY, { align: 'right' });
    }
  }

  const fileName = `Nota-de-Venta-${docNumber}.pdf`;
  doc.save(fileName);
  return fileName;
}
