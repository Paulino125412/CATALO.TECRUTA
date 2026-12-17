import {
  type Catalog,
  type Card,
  type Block,
  type Product,
  type PdfThemeId,
  type ImageCardFormat,
  cardsFor,
  sections,
  samePrice,
  formatCatalogPrice,
  syncFooterCurrencyText,
  label,
  productUrl,
  whatsapp,
  validWhatsapps,
  formatPhoneDisplay,
  facts,
  clean,
  imageSource,
  defaultPdfDesign,
  formatStockBadgeText,
  pickCoverShowcaseProducts,
  filterCardsByScope,
  resolveEffectiveCoverCopy,
  resolveImageExportCards,
  resolveCardDescriptionAndSpecs,
  formatCoverCountBadge,
} from './catalog';

export type Raster = { data: string; width: number; height: number };
export type PdfResources = {
  font: (name: string) => Promise<string>;
  photo: (url: string, fallback?: string) => Promise<Raster | null>;
  qr: (url: string) => Promise<string>;
};

export type PdfPalette = {
  name: string;
  headerBg: string;
  coverPrimary: string;
  coverSecondary: string;
  brandAccent: string;
  accent: string;
  highlight: string;
  highlightText: string;
  pageBg: string;
  cardBg: string;
  cardBorder: string;
  photoBg: string;
  ink: string;
  muted: string;
  rowAlt: string;
  badgeBg: string;
  badgeText: string;
};

export const PDF_PALETTES: Record<PdfThemeId, PdfPalette> = {
  tecruta_signature: {
    name: 'TecRuta Original Mejorado (Marino, Celeste & Sol)',
    headerBg: '#071936',
    coverPrimary: '#071936',
    coverSecondary: '#0C254E',
    brandAccent: '#22A7F0',
    accent: '#0752CE',
    highlight: '#FFD02C',
    highlightText: '#071936',
    pageBg: '#EEF3F9',
    cardBg: '#FFFFFF',
    cardBorder: '#CBD5E1',
    photoBg: '#F8FAFC',
    ink: '#0B1F3A',
    muted: '#475569',
    rowAlt: '#EFF6FF',
    badgeBg: '#DCFCE7',
    badgeText: '#166534',
  },
  editorial_light: {
    name: 'Editorial Alto Contraste (Pizarra & Azul Real)',
    headerBg: '#0F172A',
    coverPrimary: '#0F172A',
    coverSecondary: '#1E293B',
    brandAccent: '#38BDF8',
    accent: '#0752CE',
    highlight: '#F59E0B',
    highlightText: '#0F172A',
    pageBg: '#F1F5F9',
    cardBg: '#FFFFFF',
    cardBorder: '#CBD5E1',
    photoBg: '#F8FAFC',
    ink: '#0F172A',
    muted: '#334155',
    rowAlt: '#EFF6FF',
    badgeBg: '#DCFCE7',
    badgeText: '#166534',
  },
  executive_dark: {
    name: 'Ejecutivo Corporativo (Azul Noche & Cian)',
    headerBg: '#091526',
    coverPrimary: '#091526',
    coverSecondary: '#1E3A8A',
    brandAccent: '#38BDF8',
    accent: '#1D4ED8',
    highlight: '#FACC15',
    highlightText: '#091526',
    pageBg: '#E2E8F0',
    cardBg: '#FFFFFF',
    cardBorder: '#94A3B8',
    photoBg: '#F8FAFC',
    ink: '#0F172A',
    muted: '#334155',
    rowAlt: '#EFF6FF',
    badgeBg: '#DBEAFE',
    badgeText: '#1E40AF',
  },
  cyber_night: {
    name: 'Noche Digital (Grafito & Azul Eléctrico)',
    headerBg: '#090D16',
    coverPrimary: '#090D16',
    coverSecondary: '#111827',
    brandAccent: '#38BDF8',
    accent: '#2563EB',
    highlight: '#FACC15',
    highlightText: '#090D16',
    pageBg: '#E5E7EB',
    cardBg: '#FFFFFF',
    cardBorder: '#D1D5DB',
    photoBg: '#F9FAFB',
    ink: '#111827',
    muted: '#374151',
    rowAlt: '#EFF6FF',
    badgeBg: '#DCFCE7',
    badgeText: '#15803D',
  },
  emerald_pro: {
    name: 'Esmeralda Tech (Verde Bosque & Oro)',
    headerBg: '#064E3B',
    coverPrimary: '#064E3B',
    coverSecondary: '#047857',
    brandAccent: '#34D399',
    accent: '#059669',
    highlight: '#FBBF24',
    highlightText: '#064E3B',
    pageBg: '#ECFDF5',
    cardBg: '#FFFFFF',
    cardBorder: '#A7F3D0',
    photoBg: '#F8FAFC',
    ink: '#064E3B',
    muted: '#334155',
    rowAlt: '#ECFDF5',
    badgeBg: '#D1FAE5',
    badgeText: '#065F46',
  },
  crimson_energy: {
    name: 'Potencia Escarlata (Carbón & Rojo Pro)',
    headerBg: '#18181B',
    coverPrimary: '#18181B',
    coverSecondary: '#27272A',
    brandAccent: '#F87171',
    accent: '#DC2626',
    highlight: '#FACC15',
    highlightText: '#18181B',
    pageBg: '#F4F4F5',
    cardBg: '#FFFFFF',
    cardBorder: '#D4D4D8',
    photoBg: '#FAFAFA',
    ink: '#18181B',
    muted: '#3F3F46',
    rowAlt: '#FEF2F2',
    badgeBg: '#DCFCE7',
    badgeText: '#166534',
  },
  tecruta: {
    name: 'TecRuta Clásico (Azul Marino & Dorado)',
    headerBg: '#0B2040',
    coverPrimary: '#0B2040',
    coverSecondary: '#0752CE',
    brandAccent: '#22A7F0',
    accent: '#0752CE',
    highlight: '#FFD02C',
    highlightText: '#0B2040',
    pageBg: '#EDF2F8',
    cardBg: '#FFFFFF',
    cardBorder: '#CBD5E1',
    photoBg: '#F6F8FB',
    ink: '#0F172A',
    muted: '#334155',
    rowAlt: '#F0F5FC',
    badgeBg: '#DCFCE7',
    badgeText: '#15803D',
  },
};

export async function createCatalogPdf(
  data: Catalog,
  progress: (s: string) => void,
  resources: PdfResources
) {
  const { jsPDF: PDF } = await import('jspdf');
  const doc = new PDF({
    orientation: 'landscape',
    unit: 'pt',
    format: [960, 540],
    compress: true,
    putOnlyUsedFonts: true,
  });

  progress('Cargando tipografías vectoriales de alta definición…');
  for (const [file, style] of [
    ['DejaVuSans.ttf', 'normal'],
    ['DejaVuSans-Bold.ttf', 'bold'],
  ]) {
    const base64 = await resources.font(file);
    doc.addFileToVFS(file, base64);
    doc.addFont(file, 'Catalog', style);
  }

  const s = data.settings;
  const pdfCfg = {
    ...defaultPdfDesign,
    ...(s.pdfDesign || {}),
    closingSteps:
      Array.isArray(s.pdfDesign?.closingSteps) && s.pdfDesign.closingSteps.length > 0
        ? s.pdfDesign.closingSteps
        : defaultPdfDesign.closingSteps,
  };
  const pal = PDF_PALETTES[pdfCfg.theme] || PDF_PALETTES.tecruta_signature;
  const scaleMult =
    pdfCfg.fontScale === 'extra_large' ? 1.15 : pdfCfg.fontScale === 'large' ? 1.07 : 1.0;
  const cur = pdfCfg.currencySymbol || 'S/';
  const fmtPrice = (amountPen: number) => formatCatalogPrice(amountPen, pdfCfg);
  const activePhones = validWhatsapps(s.whatsapps);

  const rawCards = cardsFor(data.products, s, pdfCfg.includeOutOfStock);
  const allCards = filterCardsByScope(rawCards, pdfCfg);
  const effectiveCopy = resolveEffectiveCoverCopy(pdfCfg, allCards);

  doc.setProperties({
    title: `${effectiveCopy.line1} ${effectiveCopy.line2} · ${pdfCfg.coverBrandPrefix}${pdfCfg.coverBrandAccent}`,
    author: `${pdfCfg.coverBrandPrefix}${pdfCfg.coverBrandAccent}`,
    subject: 'Catálogo Oficial de Productos Disponibles con Enlaces Interactivos',
  });

  const maxV = pdfCfg.layoutMode === 'one_detailed' ? 6 : pdfCfg.maxVariantsPerCard || 4;
  const cards = allCards.flatMap((c) => {
    if (!pdfCfg.showVariantsList || c.variants.length <= maxV + 1) {
      return [c];
    }
    const parts: Card[] = [];
    for (let i = 0; i < c.variants.length; i += maxV) {
      const startIdx = i + 1;
      const endIdx = Math.min(i + maxV, c.variants.length);
      const suffix =
        i === 0
          ? ''
          : startIdx === endIdx
          ? ` (Opción ${startIdx})`
          : ` (Opciones ${startIdx} a ${endIdx})`;
      parts.push({
        ...c,
        id: c.id + '-' + i,
        title: c.title + suffix,
        variants: c.variants.slice(i, i + maxV),
      });
    }
    return parts;
  });

  const activeSections = sections.filter((x) => cards.some((c) => c.section === x[0]));
  let page = 0;
  let hasFirstPageUsed = false;
  const indexLinks: {
    title: string;
    sub: string;
    count: number;
    totalProducts: number;
    page: number;
  }[] = [];
  let logo: Raster | null = null;
  if (s.logo) logo = await resources.photo(s.logo);

  function rect(
    x: number,
    y: number,
    w: number,
    h: number,
    fillColor: string,
    r = 0,
    strokeColor?: string,
    lineWidth = 0.8
  ) {
    doc.setFillColor(fillColor);
    if (strokeColor) {
      doc.setDrawColor(strokeColor);
      doc.setLineWidth(lineWidth);
    }
    const mode = strokeColor ? 'FD' : 'F';
    if (r > 0) doc.roundedRect(x, y, w, h, r, r, mode);
    else doc.rect(x, y, w, h, mode);
  }

  function text(str: string, x: number, y: number, size = 10, color = pal.ink, bold = false) {
    doc.setFont('Catalog', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(color);
    doc.text(clean(str), x, y);
  }

  function lines(str: string, width: number, size: number, bold = false) {
    doc.setFont('Catalog', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    return doc.splitTextToSize(clean(str), width) as string[];
  }

  function paragraph(
    str: string,
    x: number,
    y: number,
    width: number,
    size = 10,
    color = pal.ink,
    maxLines = 100,
    bold = false,
    lineHeight = 1.35
  ) {
    const cleaned = clean(str);
    if (!cleaned) return 0;
    doc.setFont('Catalog', bold ? 'bold' : 'normal');
    const maxBudgetH = maxLines * size * lineHeight;

    let chosenSize = size;
    let chosenLineH = lineHeight;
    let a: string[] = [];

    for (const scale of [1.0, 0.92, 0.85, 0.78, 0.72, 0.66, 0.6]) {
      const candidateSize = Math.max(5.6, size * scale);
      const candidateLineH = scale < 0.85 ? Math.max(1.16, lineHeight - 0.08) : lineHeight;
      doc.setFontSize(candidateSize);
      const split = doc.splitTextToSize(cleaned, width) as string[];
      const allowedLines = Math.max(
        maxLines,
        Math.floor((maxBudgetH + 2) / (candidateSize * candidateLineH))
      );
      chosenSize = candidateSize;
      chosenLineH = candidateLineH;
      a = split;
      if (split.length <= allowedLines) {
        break;
      }
    }

    doc.setFontSize(chosenSize);
    doc.setTextColor(color);
    doc.text(a, x, y, { lineHeightFactor: chosenLineH });
    return a.length * chosenSize * chosenLineH;
  }

  function renderAdaptiveTextAndSpecs(
    c: Card,
    p: Product,
    colX: number,
    startY: number,
    colW: number,
    maxY: number,
    opts: {
      baseTitleSize: number;
      baseDescSize: number;
      baseSpecSize: number;
      maxSpecs: number;
      showBrandHeader?: boolean;
      showInlineSku?: boolean;
    }
  ): number {
    const availH = Math.max(40, maxY - startY);
    const spList = pdfCfg.showSpecs ? facts(p, opts.maxSpecs) : [];
    const rawDesc = pdfCfg.showDescription && c.description ? clean(c.description) : '';
    const isBoxed = pdfCfg.specsStyle === 'boxed_rows';

    let best = {
      scale: 1.0,
      tSize: opts.baseTitleSize,
      tLineH: 1.24,
      titleLines: [] as string[],
      dSize: opts.baseDescSize,
      dLineH: 1.28,
      descLines: [] as string[],
      sSize: opts.baseSpecSize,
      sLineH: 1.2,
      padY: 3.4,
      gapY: 3.2,
      specBlocks: [] as { lines: string[]; boxH: number }[],
    };

    for (const scale of [1.0, 0.94, 0.88, 0.82, 0.76, 0.7, 0.64, 0.58, 0.52]) {
      const tSize = Math.max(7.0, opts.baseTitleSize * scale);
      const tLineH = scale < 0.85 ? 1.18 : 1.24;
      const titleLines = lines(c.title, colW, tSize, true);

      const dSize = Math.max(6.2, opts.baseDescSize * scale);
      const dLineH = scale < 0.85 ? 1.18 : 1.26;
      const descLines = rawDesc ? lines(rawDesc, colW, dSize, false) : [];

      const sSize = Math.max(5.8, opts.baseSpecSize * scale);
      const sLineH = scale < 0.85 ? 1.16 : 1.2;
      const padY = Math.max(2.0, 3.6 * scale);
      const gapY = Math.max(1.8, 3.4 * scale);
      const innerSpecW = isBoxed ? colW - 12 : colW - 4;

      const specBlocks = spList.map((f) => {
        const fullLine = `${clean(f.label)}: ${clean(f.value)}`;
        const txt = isBoxed ? fullLine : `• ${fullLine}`;
        const sLines = lines(txt, innerSpecW, sSize, isBoxed);
        const textH = sLines.length * sSize * sLineH;
        const boxH = isBoxed ? textH + padY * 2 : textH + 1.5;
        return { lines: sLines, boxH };
      });

      const brandH = opts.showBrandHeader ? 12 * scale : 0;
      const skuH = opts.showInlineSku && p.sku ? 12 * scale : 0;
      const titleH = titleLines.length * tSize * tLineH + 4 * scale;
      const descH = descLines.length > 0 ? descLines.length * dSize * dLineH + 5 * scale : 0;
      const specsH = specBlocks.reduce((acc, b) => acc + b.boxH + gapY, 0);

      const totalH = brandH + titleH + skuH + descH + specsH;
      best = {
        scale,
        tSize,
        tLineH,
        titleLines,
        dSize,
        dLineH,
        descLines,
        sSize,
        sLineH,
        padY,
        gapY,
        specBlocks,
      };
      if (totalH <= availH) {
        break;
      }
    }

    let curY = startY;
    if (opts.showBrandHeader) {
      text(p.brand.toUpperCase(), colX, curY, Math.max(7.2, 8.5 * best.scale), pal.accent, true);
      curY += 12 * best.scale;
    }

    // Complete Product Title
    doc.setFont('Catalog', 'bold');
    doc.setFontSize(best.tSize);
    doc.setTextColor(pal.ink);
    doc.text(best.titleLines, colX, curY, { lineHeightFactor: best.tLineH });
    curY += best.titleLines.length * best.tSize * best.tLineH + 3.5 * best.scale;

    if (opts.showInlineSku && p.sku) {
      text(`SKU: ${p.sku}`, colX, curY + 2, Math.max(6.8, 8 * best.scale), pal.muted, true);
      curY += 12 * best.scale;
    }

    // Complete / Adaptive Description
    if (best.descLines.length > 0) {
      doc.setFont('Catalog', 'normal');
      doc.setFontSize(best.dSize);
      doc.setTextColor(pal.muted);
      doc.text(best.descLines, colX, curY + 1, { lineHeightFactor: best.dLineH });
      curY += best.descLines.length * best.dSize * best.dLineH + 4.5 * best.scale;
    }

    // Complete Multi-line Specification Boxes ("baja abajo" + "más chico la letra")
    for (const block of best.specBlocks) {
      if (isBoxed) {
        const boxTop = curY - best.sSize * 0.65;
        rect(colX, boxTop, colW, block.boxH, pal.photoBg, 3.5);
        doc.setFont('Catalog', 'bold');
        doc.setFontSize(best.sSize);
        doc.setTextColor(pal.ink);
        doc.text(block.lines, colX + 6, boxTop + best.padY + best.sSize * 0.82, {
          lineHeightFactor: best.sLineH,
        });
        curY = boxTop + block.boxH + best.gapY + best.sSize * 0.55;
      } else {
        doc.setFont('Catalog', 'normal');
        doc.setFontSize(best.sSize);
        doc.setTextColor(pal.ink);
        doc.text(block.lines, colX, curY, { lineHeightFactor: best.sLineH });
        curY += block.boxH + best.gapY;
      }
    }

    return curY;
  }

  function cardShadow(x: number, y: number, w: number, h: number, r = 10) {
    rect(x + 2, y + 3.5, w, h, '#D5DFEB', r);
  }

  function image(im: Raster | null, x: number, y: number, w: number, h: number) {
    if (!im) return;
    const ratio = Math.min(w / im.width, h / im.height);
    const iw = im.width * ratio;
    const ih = im.height * ratio;
    doc.addImage(im.data, 'JPEG', x + (w - iw) / 2, y + (h - ih) / 2, iw, ih, undefined, 'FAST');
  }

  function brand(x: number, y: number, size = 24, accentColor = pal.brandAccent) {
    if (logo) {
      image(logo, x, y - size, 130, size + 12);
      return;
    }
    const prefix = pdfCfg.coverBrandPrefix || 'Tec';
    const accent = pdfCfg.coverBrandAccent || 'Ruta';
    text(prefix, x, y, size, '#FFFFFF', true);
    doc.setFontSize(size);
    const width = doc.getTextWidth(prefix);
    text(accent, x + width, y, size, accentColor, true);
  }

  function pageBase(title: string, sub = '') {
    rect(0, 0, 960, 540, pal.pageBg);
    rect(0, 0, 960, 50, pal.headerBg);
    rect(720, 0, 240, 50, pal.coverSecondary);
    rect(0, 50, 960, 3.5, pal.highlight);
    paragraph(title.toUpperCase(), 28, 22.5, 670, 12.8, '#FFFFFF', 1, true);
    if (sub) {
      paragraph(sub, 28, 39.5, 670, 8.3, '#CBD5E1', 1);
    }
    brand(820, 32, 20, pal.brandAccent);
  }

  function startPage(title?: string, sub = '') {
    if (!hasFirstPageUsed) {
      hasFirstPageUsed = true;
      page = 1;
    } else {
      doc.addPage([960, 540], 'landscape');
      page++;
    }
    if (title !== undefined) {
      pageBase(title, sub);
    }
  }

  function resolveProductActionUrl(p: Product): string {
    if (pdfCfg.cardActionTarget === 'whatsapp') {
      const mainPhone = activePhones[0] || '970855278';
      return whatsapp(
        mainPhone,
        `Hola ${pdfCfg.coverBrandPrefix}${pdfCfg.coverBrandAccent}, me interesa el producto: ${p.name} (SKU: ${p.sku}) - ${fmtPrice(p.price)}`
      );
    }
    return productUrl(p);
  }

  function button(
    title: string,
    x: number,
    y: number,
    w: number,
    url: string,
    color = pal.accent,
    h = 26,
    radius = 6
  ) {
    rect(x, y, w, h, color, radius);
    const textColor = color === pal.highlight ? pal.highlightText : '#FFFFFF';
    text(title, x + 12, y + h * 0.64, 8.5, textColor, true);
    doc.link(x, y, w, h, { url });
  }

  // ==================== 1. PORTADA PRINCIPAL EDITORIAL ====================
  if (pdfCfg.showCoverPage) {
    startPage();
    rect(0, 0, 960, 540, pal.coverPrimary);

    // Architectural two-tone right panel & top highlight bar for depth
    rect(504, 0, 456, 540, pal.coverSecondary);
    rect(0, 0, 960, 5, pal.highlight);

    // Left Column: Brand, Badge, Bold 2-Line Headline, Accent Rule, Subtitle, Description, WhatsApp, Website
    brand(48, 66, 38, pal.brandAccent);

    if (effectiveCopy.badge) {
      rect(48, 86, 368, 24, pal.highlight, 12);
      paragraph(effectiveCopy.badge.toUpperCase(), 62, 101.5, 344, 8.5, pal.highlightText, 1, true);
    }

    // Giant Title + Subtitle / Line 2
    const coverLine1 = effectiveCopy.line1 || 'CATÁLOGO';
    const coverLine2 = effectiveCopy.line2 || 'Productos disponibles';
    const isSubtitleLine2 = coverLine2 !== coverLine2.toUpperCase();
    paragraph(coverLine1, 48, 170, 440, isSubtitleLine2 ? 48 : 44, '#FFFFFF', 1, true);
    const line2Len = coverLine2.length;
    const line2FontSize = isSubtitleLine2
      ? line2Len > 28
        ? 19
        : 22
      : line2Len > 22
      ? 26
      : line2Len > 15
      ? 33
      : 43;
    const line2Y = isSubtitleLine2 ? 206 : 222;
    paragraph(
      coverLine2,
      48,
      line2Y,
      440,
      line2FontSize,
      pal.brandAccent,
      2,
      true,
      1.15
    );

    // Crisp visual accent rule separating title from copy
    rect(48, isSubtitleLine2 ? 232 : 244, 68, 4, pal.highlight, 2);

    // 2-line Subtitle
    if (pdfCfg.coverSubtitleLine1) {
      paragraph(pdfCfg.coverSubtitleLine1, 48, 274, 435, 16, '#F1F5F9', 2, false, 1.25);
    }
    if (pdfCfg.coverSubtitleHighlight) {
      paragraph(pdfCfg.coverSubtitleHighlight, 48, 298, 435, 16.5, '#FFFFFF', 2, true, 1.25);
    }

    // Description paragraph
    if (effectiveCopy.description) {
      paragraph(effectiveCopy.description, 48, 340, 425, 11.2, '#CBD5E1', 3, false, 1.42);
    }

    // Dynamic WhatsApp Action Buttons on Cover
    const coverPhones = pdfCfg.showCoverWhatsappPills ? activePhones.slice(0, 6) : [];
    const coverRows = Math.ceil(coverPhones.length / 2);
    coverPhones.forEach((phone, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const px = 48 + col * 218;
      const py = 396 + row * 32;
      const pw = 206;
      const ph = 26;
      rect(px, py, pw, ph, pal.highlight, 13);
      text(
        `WhatsApp ${formatPhoneDisplay(phone)}`,
        px + 16,
        py + 16.8,
        9.2,
        pal.highlightText,
        true
      );
      doc.link(px, py, pw, ph, { url: whatsapp(phone, s.whatsappMessage) });
    });

    // Website & Bottom Stock Note
    const webBaseY = coverRows > 0 ? Math.min(486, 412 + coverRows * 32 + 18) : 432;
    if (pdfCfg.coverWebsite) {
      text(pdfCfg.coverWebsite, 48, webBaseY, 18.5, '#FFFFFF', true);
      doc.link(48, webBaseY - 18, 180, 24, {
        url: pdfCfg.coverWebsite.startsWith('http')
          ? pdfCfg.coverWebsite
          : `https://www.${pdfCfg.coverWebsite.replace(/^www\./, '')}`,
      });
    }

    if (pdfCfg.coverStockNote) {
      text(pdfCfg.coverStockNote, 48, Math.min(514, webBaseY + 25), 9.8, '#CBD5E1', false);
    }

    // Right Column: Cover Style Variants
    const showcaseProducts = pickCoverShowcaseProducts(
      allCards,
      data.products,
      pdfCfg.coverProductIds || []
    );

    if (pdfCfg.coverStyle === 'showcase_2x2') {
      const gridStartX = 528;
      const gridStartY = 42;
      const boxW = 194;
      const boxH = 194;
      const gapX = 16;
      const gapY = 16;

      for (let i = 0; i < 4; i++) {
        const prod = showcaseProducts[i];
        const col = i % 2;
        const row = Math.floor(i / 2);
        const bx = gridStartX + col * (boxW + gapX);
        const by = gridStartY + row * (boxH + gapY);

        rect(bx + 2, by + 4, boxW, boxH, '#040F24', 14);
        rect(bx, by, boxW, boxH, '#FFFFFF', 14);
        if (prod) {
          const im = await resources.photo(
            imageSource(prod),
            '/api/image?id=' + encodeURIComponent(prod.id)
          );
          const imgAreaH = pdfCfg.showCoverProductLabels ? 98 : 162;
          if (im) {
            image(im, bx + 14, by + 12, boxW - 28, imgAreaH);
          }
          if (
            pdfCfg.showPrices &&
            pdfCfg.showDiscountBadge &&
            prod.compareAtPrice &&
            prod.compareAtPrice > prod.price
          ) {
            const pct = Math.round(((prod.compareAtPrice - prod.price) / prod.compareAtPrice) * 100);
            if (pct >= 5) {
              rect(bx + boxW - 48, by + 10, 38, 17, pal.highlight, 4);
              text(`-${pct}%`, bx + boxW - 41, by + 21.5, 7.8, pal.highlightText, true);
            }
          }
          if (pdfCfg.showCoverProductLabels) {
            const panelX = bx + 8;
            const panelW = boxW - 16;
            const panelH = 68;
            const panelY = by + boxH - panelH - 8;
            rect(panelX, panelY, panelW, panelH, pal.rowAlt, 9);

            paragraph(prod.name, panelX + 9, panelY + 16, panelW - 18, 9.8, pal.ink, 2, true, 1.2);

            if (pdfCfg.showPrices) {
              const priceLabel = fmtPrice(prod.price);
              const priceFontSize = priceLabel.length > 14 ? 11.5 : 14.5;
              text(priceLabel, panelX + 9, panelY + panelH - 10, priceFontSize, pal.accent, true);
            }
          }
          doc.link(bx, by, boxW, boxH, { url: resolveProductActionUrl(prod) });
        }
      }

      if (pdfCfg.showCoverShippingCard) {
        const cardY = 460;
        rect(530, cardY + 3, 404, 54, '#040F24', 12);
        rect(528, cardY, 404, 54, '#FFFFFF', 12);
        rect(528, cardY, 404, 4, pal.highlight, 2);
        text(pdfCfg.coverShippingTitle || 'Envíos a todo el Perú', 544, cardY + 23, 10.5, pal.ink, true);
        paragraph(
          pdfCfg.coverShippingText || s.shipping,
          544,
          cardY + 37,
          264,
          8.2,
          pal.muted,
          2,
          false,
          1.25
        );
        const scopedVariants = cards.reduce((n, c) => n + c.variants.length, 0);
        const coverBadge = formatCoverCountBadge(cards.length, scopedVariants);
        rect(814, cardY + 11, 108, 34, pal.accent, 8);
        text(coverBadge.primary, 824, cardY + 25, 9, '#FFFFFF', true);
        text(coverBadge.secondary, 824, cardY + 37, 7.2, '#DBEAFE');
      }
    } else if (pdfCfg.coverStyle === 'hero_single') {
      const heroProd = showcaseProducts[0] || data.products[0];
      rect(548, 66, 372, 376, '#040F24', 16);
      rect(546, 62, 372, 376, '#FFFFFF', 16);
      if (heroProd) {
        const im = await resources.photo(
          imageSource(heroProd),
          '/api/image?id=' + encodeURIComponent(heroProd.id)
        );
        if (im) image(im, 574, 84, 316, 258);
        if (
          pdfCfg.showPrices &&
          pdfCfg.showDiscountBadge &&
          heroProd.compareAtPrice &&
          heroProd.compareAtPrice > heroProd.price
        ) {
          const pct = Math.round(((heroProd.compareAtPrice - heroProd.price) / heroProd.compareAtPrice) * 100);
          if (pct >= 5) {
            rect(844, 78, 56, 22, pal.highlight, 6);
            text(`-${pct}%`, 856, 92.5, 9.5, pal.highlightText, true);
          }
        }
        rect(566, 358, 332, 64, pal.rowAlt, 10);
        text(heroProd.brand.toUpperCase(), 582, 376, 9, pal.accent, true);
        paragraph(heroProd.name, 582, 392, 212, 11, pal.ink, 2, true);
        if (pdfCfg.showPrices) {
          rect(802, 370, 86, 38, pal.accent, 8);
          text(fmtPrice(heroProd.price), 812, 394, 12.2, '#FFFFFF', true);
        }
        doc.link(546, 62, 372, 376, { url: resolveProductActionUrl(heroProd) });
      }
      if (pdfCfg.showCoverShippingCard) {
        rect(548, 459, 372, 54, '#040F24', 12);
        rect(546, 456, 372, 54, '#FFFFFF', 12);
        rect(546, 456, 372, 4, pal.highlight, 2);
        text(pdfCfg.coverShippingTitle || 'Envíos a todo el Perú', 564, 479, 10.5, pal.ink, true);
        paragraph(pdfCfg.coverShippingText || s.shipping, 564, 494, 335, 8.5, pal.muted, 2);
      }
    } else {
      rect(548, 66, 372, 444, '#040F24', 16);
      rect(546, 62, 372, 444, pal.coverPrimary, 16, pal.brandAccent, 0.7);
      text('RESUMEN DEL CATÁLOGO', 574, 102, 11.5, pal.highlight, true);
      activeSections.slice(0, 7).forEach((sec, idx) => {
        const count = cards.filter((c) => c.section === sec[0]).length;
        const ry = 122 + idx * 38;
        rect(574, ry, 316, 30, '#FFFFFF', 8);
        text(sec[1], 588, ry + 19, 10, pal.ink, true);
        rect(814, ry + 5, 68, 20, pal.rowAlt, 5);
        text(`${count} fichas`, 822, ry + 18, 8.5, pal.accent, true);
      });
      if (pdfCfg.showCoverShippingCard) {
        text(pdfCfg.coverShippingTitle || 'Envíos a todo el Perú', 574, 428, 11, pal.highlight, true);
        paragraph(pdfCfg.coverShippingText || s.shipping, 574, 446, 316, 9.5, '#E2E8F0', 3);
      }
    }
  }

  // ==================== 2. BLOQUES INFORMATIVOS INTRO ====================
  async function blockPages(block: Block) {
    const width = block.image ? 480 : 860;
    let a = lines(block.text, width, 12.5);
    if (!a.length) a = [''];
    let part = 0;
    while (a.length) {
      startPage(
        block.title + (part ? ' · continuación' : ''),
        'INFORMACIÓN DESTACADA TECRUTA'
      );
      rect(24, 68, 912, 424, '#FFFFFF', 10, pal.cardBorder);
      const titleHeight = paragraph(block.title, 48, 110, width, 24, pal.ink, 3, true);
      const bodyY = 110 + titleHeight + 18;
      const maxRows = Math.max(6, Math.floor((465 - bodyY) / 19));
      const chunk = a.splice(0, maxRows);
      doc.setFont('Catalog', 'normal');
      doc.setFontSize(12);
      doc.setTextColor(pal.muted);
      doc.text(chunk, 48, bodyY, { lineHeightFactor: 1.5 });
      if (block.image) {
        const im = await resources.photo(block.image);
        if (im) image(im, 554, 92, 360, 370);
      }
      part++;
    }
  }

  if (pdfCfg.showIntroOutroBlocks) {
    for (const b of s.intro.filter((b) => b.visible)) await blockPages(b);
  }

  // ==================== 3. PÁGINA DE ÍNDICE INTERACTIVO ====================
  let indexPage = 0;
  if (pdfCfg.showIndexPage) {
    startPage(
      'Índice General por Categorías',
      'Haz clic sobre cualquier categoría para saltar directamente a sus productos.'
    );
    indexPage = page;
  }

  // ==================== 4. SECCIONES Y MODOS DE DISTRIBUCIÓN POR PÁGINA ====================
  const mode = pdfCfg.layoutMode;

  for (const [section, title, sub] of activeSections) {
    const sectionCards = cards.filter((c) => c.section === section);
    const sectionProductsCount = sectionCards.reduce(
      (acc: number, c: Card) => acc + (c.variants?.length || 1),
      0
    );
    const sectionCountLabel =
      sectionProductsCount === sectionCards.length
        ? `${sectionCards.length} ${sectionCards.length === 1 ? 'ficha' : 'fichas'} (${sectionProductsCount} ${sectionProductsCount === 1 ? 'SKU' : 'SKUs'})`
        : `${sectionCards.length} ${sectionCards.length === 1 ? 'ficha' : 'fichas'} (${sectionProductsCount} SKUs)`;

    if (pdfCfg.showCategoryDividers) {
      startPage(title, sub);
      indexLinks.push({
        title,
        sub,
        count: sectionCards.length,
        totalProducts: sectionProductsCount,
        page,
      });
      const sectionTopBrands = Array.from(
        new Set(sectionCards.flatMap((c) => c.variants.map((v) => v.brand)).filter(Boolean))
      ).slice(0, 5);

      rect(26, 74, 912, 422, '#CBD7E6', 14);
      rect(24, 70, 912, 422, pal.coverPrimary, 14);
      rect(540, 70, 396, 422, pal.coverSecondary, 14);
      rect(24, 70, 912, 6, pal.highlight, 3);

      // Clean architectural section badge + giant number
      rect(64, 114, 76, 30, pal.highlight, 6);
      text(`SECCIÓN ${String(indexLinks.length).padStart(2, '0')}`, 73, 133, 8.8, pal.highlightText, true);

      text(String(indexLinks.length).padStart(2, '0'), 64, 240, 84, pal.brandAccent, true);
      paragraph(title, 64, 298, 460, 36, '#FFFFFF', 2, true, 1.15);
      paragraph(sub, 66, 378, 450, 14, '#CBD5E1', 2);

      rect(66, 412, 236, 34, pal.accent, 8);
      text(`${sectionCountLabel} disponibles`, 84, 433, 10.5, '#FFFFFF', true);

      // Right architectural showcase panel inside divider
      text('RESUMEN DE CATEGORÍA', 576, 134, 10, pal.highlight, true);
      rect(576, 152, 320, 92, '#0F2B56', 10);
      text('FICHAS DISPONIBLES', 596, 182, 8.5, '#93C5FD', true);
      text(`${sectionCards.length}`, 596, 224, 34, '#FFFFFF', true);
      text(`${sectionProductsCount} presentaciones en stock`, 672, 222, 10, '#CBD5E1');

      if (sectionTopBrands.length > 0) {
        rect(576, 260, 320, 126, '#FFFFFF', 10);
        text('MARCAS DESTACADAS', 596, 288, 9, pal.accent, true);
        paragraph(sectionTopBrands.join(' · '), 596, 314, 280, 13, pal.ink, 3, true, 1.45);
        text('Calidad garantizada y stock real verificado', 596, 368, 8.5, pal.muted);
      }
    } else {
      indexLinks.push({
        title,
        sub,
        count: sectionCards.length,
        totalProducts: sectionProductsCount,
        page: page + 1,
      });
    }

    if (mode === 'one_detailed') {
      for (let i = 0; i < sectionCards.length; i++) {
        startPage(`${title} · Ficha Maestra`, `${sub} — Producto ${i + 1} de ${sectionCards.length}`);
        await renderDetailedSingleCard(sectionCards[i], 24, 66);
        progress(`Generando ficha maestra ${i + 1} de ${sectionCards.length} (${title})…`);
        await new Promise((r) => setTimeout(r, 0));
      }
    } else if (mode === 'two_stacked') {
      for (let i = 0; i < sectionCards.length; i += 2) {
        startPage(title, sub);
        await renderStackedHorizontalCard(sectionCards[i], 24, 66);
        if (sectionCards[i + 1]) await renderStackedHorizontalCard(sectionCards[i + 1], 24, 282);
        progress(`Generando bandas horizontales (${title})…`);
        await new Promise((r) => setTimeout(r, 0));
      }
    } else if (mode === 'three_columns') {
      for (let i = 0; i < sectionCards.length; i += 3) {
        startPage(title, sub);
        for (let j = 0; j < 3 && i + j < sectionCards.length; j++) {
          await renderVerticalColumnCard(sectionCards[i + j], 20 + j * 312, 66);
        }
        progress(`Generando vitrina de 3 columnas (${title})…`);
        await new Promise((r) => setTimeout(r, 0));
      }
    } else if (mode === 'compact_grid_4' || mode === 'compact_list') {
      for (let i = 0; i < sectionCards.length; i += 4) {
        startPage(`${title}`, sub);
        for (let j = 0; j < 4 && i + j < sectionCards.length; j++) {
          const col = j % 2;
          const row = Math.floor(j / 2);
          await renderCompactCard(sectionCards[i + j], 20 + col * 465, 66 + row * 214);
        }
        progress(`Generando cuadrícula 2×2 (${title})…`);
        await new Promise((r) => setTimeout(r, 0));
      }
    } else if (mode === 'six_compact') {
      for (let i = 0; i < sectionCards.length; i += 6) {
        startPage(`${title} · Vista Mayorista`, sub);
        for (let j = 0; j < 6 && i + j < sectionCards.length; j++) {
          const col = j % 3;
          const row = Math.floor(j / 3);
          await renderMiniSixCard(sectionCards[i + j], 20 + col * 312, 66 + row * 214);
        }
        progress(`Generando cuadrícula 3×2 (${title})…`);
        await new Promise((r) => setTimeout(r, 0));
      }
    } else {
      // Default: two_per_page
      for (let i = 0; i < sectionCards.length; i += 2) {
        startPage(title, sub);
        await renderStandardCard(sectionCards[i], 20, 66);
        if (sectionCards[i + 1]) await renderStandardCard(sectionCards[i + 1], 490, 66);
        progress(
          `Diseñando catálogo nítido ${Math.min(
            cards.indexOf(sectionCards[i]) + 2,
            cards.length
          )} / ${cards.length}…`
        );
        await new Promise((r) => setTimeout(r, 0));
      }
    }
  }

  // ==================== MODO A: 2 POR PÁGINA (LADO A LADO) ====================
  async function renderStandardCard(c: Card, x: number, y: number) {
    const p = c.variants[0];
    const uniform = samePrice(c);
    const totalStock = c.variants.reduce((acc, v) => acc + v.stock, 0);
    const stockBadge = formatStockBadgeText(totalStock, pdfCfg);
    const n = pdfCfg.showVariantsList ? c.variants.length : 1;
    const visibleCount = Math.min(n, 4);

    // Dynamically adjust divider Y based on variant count so single/few-variant cards give extra room to specs & photo
    const dividerY =
      n === 1
        ? y + 324
        : visibleCount === 2 && !uniform
        ? y + 324
        : visibleCount === 3 && !uniform
        ? y + 306
        : y + 292;
    const photoFrameH = dividerY - y - 20;

    cardShadow(x, y, 450, 428, 10);
    rect(x, y, 450, 428, pal.cardBg, 10, pal.cardBorder, 0.75);
    rect(x + 12, y + 12, 186, photoFrameH, pal.photoBg, 8, '#E2E8F0', 0.65);

    if (pdfCfg.showBrandBadge && pdfCfg.brandBadgeStyle === 'pill_photo') {
      rect(x + 20, y + 20, 112, 19, '#FFFFFF', 5, '#E2E8F0', 0.6);
      text(p.brand.toUpperCase(), x + 27, y + 33, 8.2 * scaleMult, pal.accent, true);
    }

    // High-contrast Discount Badge
    if (
      pdfCfg.showPrices &&
      pdfCfg.showDiscountBadge &&
      p.compareAtPrice &&
      p.compareAtPrice > p.price
    ) {
      const pct = Math.round(((p.compareAtPrice - p.price) / p.compareAtPrice) * 100);
      if (pct >= 5) {
        rect(x + 138, y + 20, 52, 19, pal.highlight, 5);
        text(`-${pct}%`, x + 148, y + 33, 8.4, pal.highlightText, true);
      }
    }

    const im = await resources.photo(imageSource(p), '/api/image?id=' + encodeURIComponent(p.id));
    const imgBoxH = stockBadge ? photoFrameH - 68 : photoFrameH - 44;
    if (im) {
      image(im, x + 20, y + 46, 170, imgBoxH);
    } else {
      rect(x + 30, y + 95, 150, 90, '#FFFFFF', 6, pal.cardBorder);
      paragraph('Imagen en tienda online', x + 42, y + 132, 126, 9.5, pal.muted, 3, true);
    }
    doc.link(x + 12, y + 12, 186, photoFrameH, { url: resolveProductActionUrl(p) });

    if (stockBadge) {
      rect(x + 20, y + 12 + photoFrameH - 28, 170, 22, pal.badgeBg, 5);
      text(stockBadge, x + 28, y + 12 + photoFrameH - 13.5, 7.9, pal.badgeText, true);
    }

    // Right column: Adaptive Brand, Complete Title, Complete Description, and Multi-line Specs
    renderAdaptiveTextAndSpecs(c, p, x + 210, y + 24, 226, dividerY - 6, {
      baseTitleSize: Math.min(14.2, 12.6 * scaleMult),
      baseDescSize: Math.min(9.8, 8.8 * scaleMult),
      baseSpecSize: 8.1 * scaleMult,
      maxSpecs: pdfCfg.specsMaxCount || 3,
      showBrandHeader: pdfCfg.showBrandBadge && pdfCfg.brandBadgeStyle === 'text_header',
    });

    rect(x + 12, dividerY, 426, 1, '#E2E8F0');
    const baseY = dividerY + 6;
    const showCardSku = pdfCfg.showSku && pdfCfg.skuPlacement !== 'variants_only';
    const showVarSku = pdfCfg.showSku && pdfCfg.skuPlacement !== 'card_only';

    if (n === 1) {
      if (pdfCfg.showPrices) {
        rect(x + 14, baseY + 4, 210, 56, pal.rowAlt, 8, pal.accent, 0.85);
        text('PRECIO OFICIAL', x + 26, baseY + 20, 7.6, pal.muted, true);
        text(fmtPrice(p.price), x + 26, baseY + 47, 21.5, pal.accent, true);

        if (pdfCfg.showComparePrice && p.compareAtPrice && p.compareAtPrice > p.price) {
          const pct = Math.round(((p.compareAtPrice - p.price) / p.compareAtPrice) * 100);
          text(
            `Antes ${fmtPrice(p.compareAtPrice)}${pct >= 5 ? ` · Ahorras ${pct}%` : ''}`,
            x + 14,
            baseY + 75,
            8.8,
            pal.badgeText,
            true
          );
        } else {
          text('Entrega inmediata disponible', x + 14, baseY + 75, 8.3, pal.muted);
        }
      } else {
        rect(x + 14, baseY + 4, 210, 56, pal.photoBg, 8, pal.cardBorder);
        text('FICHA TÉCNICA OFICIAL', x + 26, baseY + 29, 9.5, pal.ink, true);
        text('Consultar cotización directa', x + 26, baseY + 45, 8.5, pal.muted);
      }

      if (pdfCfg.showCardActionButton) {
        button(
          pdfCfg.cardActionText || 'VER EN TIENDA >',
          x + 234,
          baseY + 8,
          202,
          resolveProductActionUrl(p),
          pal.accent,
          32,
          7
        );
      }
      if (showCardSku && p.sku) {
        text(`SKU: ${p.sku}`, x + 236, baseY + 56, 9.0, pal.ink, true);
      }
      text('Clic para abrir enlace directo', x + 236, baseY + 73, 7.9, pal.muted);
      return;
    }

    // Multiple variants
    if (uniform && pdfCfg.showPrices) {
      rect(x + 14, baseY + 4, 152, 68, pal.accent, 8);
      text('PRECIO POR OPCIÓN', x + 24, baseY + 22, 7.8, '#DBEAFE', true);
      text(fmtPrice(p.price), x + 24, baseY + 50, 20, '#FFFFFF', true);
      text(`${n} opciones disponibles`, x + 24, baseY + 64, 7.8, '#E2E8F0');

      const visible = c.variants.slice(0, 4);
      visible.forEach((v, i) => {
        const yy = baseY + i * 29;
        rect(x + 174, yy, 262, 26, i % 2 === 0 ? pal.rowAlt : '#FFFFFF', 5, '#CBD5E1');
        paragraph(label(v, c.labels), x + 182, yy + 11, 212, 8.4, pal.ink, 1, true);
        const metaParts = [
          showVarSku && v.sku ? `SKU: ${v.sku}` : '',
          pdfCfg.showStockCount && pdfCfg.showVariantStock ? `Stock: ${v.stock}` : '',
        ].filter(Boolean);
        if (metaParts.length > 0) {
          text(metaParts.join(' · '), x + 182, yy + 22, 7.0, pal.muted);
        }
        if (pdfCfg.showCardActionButton) {
          text('VER >', x + 402, yy + 16, 8, pal.accent, true);
        }
        doc.link(x + 174, yy, 262, 26, { url: resolveProductActionUrl(v) });
      });
    } else {
      const visible = c.variants.slice(0, 4);
      visible.forEach((v, i) => {
        const yy = baseY + i * 29;
        rect(x + 14, yy, 422, 26, i % 2 === 0 ? pal.rowAlt : '#FFFFFF', 5, '#CBD5E1');
        paragraph(label(v, c.labels), x + 22, yy + 11, 250, 8.6, pal.ink, 1, true);
        const metaParts = [
          showVarSku && v.sku ? `SKU: ${v.sku}` : '',
          pdfCfg.showStockCount && pdfCfg.showVariantStock ? `Stock: ${v.stock}` : '',
        ].filter(Boolean);
        if (metaParts.length > 0) {
          text(metaParts.join(' · '), x + 22, yy + 22, 7.2, pal.muted);
        }
        if (pdfCfg.showPrices) {
          text(fmtPrice(v.price), x + 280, yy + 17, 11.5, pal.accent, true);
        }
        if (pdfCfg.showCardActionButton) {
          text('ABRIR >', x + 382, yy + 17, 8, pal.accent, true);
        }
        doc.link(x + 14, yy, 422, 26, { url: resolveProductActionUrl(v) });
      });
    }
  }

  // ==================== MODO B: 2 APILADAS HORIZONTALES (BANDA ANCHA) ====================
  async function renderStackedHorizontalCard(c: Card, x: number, y: number) {
    const p = c.variants[0];
    const totalStock = c.variants.reduce((acc, v) => acc + v.stock, 0);
    const stockBadge = formatStockBadgeText(totalStock, pdfCfg);

    cardShadow(x, y, 912, 206, 10);
    rect(x, y, 912, 206, pal.cardBg, 10, pal.cardBorder, 0.75);
    rect(x + 12, y + 12, 182, 182, pal.photoBg, 8, '#E2E8F0', 0.65);

    const im = await resources.photo(imageSource(p), '/api/image?id=' + encodeURIComponent(p.id));
    if (im) image(im, x + 20, y + 18, 166, 146);
    if (stockBadge) {
      rect(x + 20, y + 166, 166, 20, pal.badgeBg, 5);
      text(stockBadge, x + 28, y + 179, 7.8, pal.badgeText, true);
    }
    doc.link(x + 12, y + 12, 182, 182, { url: resolveProductActionUrl(p) });

    // Middle column: Adaptive Brand, Complete Title, Description & Multi-line Specs
    renderAdaptiveTextAndSpecs(c, p, x + 210, y + 22, 410, y + 194, {
      baseTitleSize: 13.5 * scaleMult,
      baseDescSize: 8.8 * scaleMult,
      baseSpecSize: 7.8 * scaleMult,
      maxSpecs: pdfCfg.specsMaxCount || 3,
      showBrandHeader: pdfCfg.showBrandBadge,
    });

    // Right column: Price + Variants / Action Button
    const rightX = x + 636;
    const rightW = 262;
    if (pdfCfg.showPrices) {
      rect(rightX, y + 14, rightW, 48, pal.rowAlt, 8, pal.accent, 0.85);
      text('PRECIO OFICIAL', rightX + 14, y + 29, 7.5, pal.muted, true);
      text(fmtPrice(p.price), rightX + 14, y + 51, 20, pal.accent, true);
      if (pdfCfg.showComparePrice && p.compareAtPrice && p.compareAtPrice > p.price) {
        text(`Antes ${fmtPrice(p.compareAtPrice)}`, rightX + 150, y + 48, 8.4, pal.badgeText, true);
      }
    }
    if (pdfCfg.showVariantsList && c.variants.length > 1) {
      c.variants.slice(0, 3).forEach((v, i) => {
        const vy = y + 70 + i * 28;
        rect(rightX, vy, rightW, 24, i % 2 === 0 ? pal.rowAlt : '#FFFFFF', 5, '#CBD5E1');
        paragraph(label(v, c.labels), rightX + 8, vy + 15, 175, 8.0, pal.ink, 1, true);
        if (pdfCfg.showPrices) {
          text(fmtPrice(v.price), rightX + 188, vy + 15, 8.5, pal.accent, true);
        }
        doc.link(rightX, vy, rightW, 24, { url: resolveProductActionUrl(v) });
      });
    } else if (pdfCfg.showSku && p.sku) {
      text(`SKU: ${p.sku}`, rightX + 4, y + 86, 9.5, pal.ink, true);
    }
    if (pdfCfg.showCardActionButton) {
      button(
        pdfCfg.cardActionText || 'VER EN TIENDA >',
        rightX,
        y + 162,
        rightW,
        resolveProductActionUrl(p),
        pal.accent,
        30,
        7
      );
    }
  }

  // ==================== MODO C: 3 COLUMNAS VERTICALES POR PÁGINA ====================
  async function renderVerticalColumnCard(c: Card, x: number, y: number) {
    const p = c.variants[0];
    const totalStock = c.variants.reduce((acc, v) => acc + v.stock, 0);
    const stockBadge = formatStockBadgeText(totalStock, pdfCfg);

    cardShadow(x, y, 296, 428, 10);
    rect(x, y, 296, 428, pal.cardBg, 10, pal.cardBorder, 0.75);
    rect(x + 12, y + 12, 272, 162, pal.photoBg, 8, '#E2E8F0', 0.65);

    if (pdfCfg.showBrandBadge) {
      rect(x + 20, y + 20, 110, 18, '#FFFFFF', 4, '#E2E8F0', 0.6);
      text(p.brand.toUpperCase(), x + 28, y + 32, 7.8, pal.accent, true);
    }
    if (stockBadge) {
      rect(x + 154, y + 20, 122, 18, pal.badgeBg, 4);
      text(stockBadge, x + 162, y + 32, 7.2, pal.badgeText, true);
    }

    const im = await resources.photo(imageSource(p), '/api/image?id=' + encodeURIComponent(p.id));
    if (im) image(im, x + 36, y + 40, 224, 126);
    doc.link(x + 12, y + 12, 272, 162, { url: resolveProductActionUrl(p) });

    renderAdaptiveTextAndSpecs(c, p, x + 14, y + 188, 268, y + 362, {
      baseTitleSize: 11.2 * scaleMult,
      baseDescSize: 8.2 * scaleMult,
      baseSpecSize: 7.4 * scaleMult,
      maxSpecs: pdfCfg.specsMaxCount || 3,
      showInlineSku: pdfCfg.showSku,
    });

    const bottomY = y + 368;
    if (pdfCfg.showPrices) {
      rect(x + 14, bottomY, 134, 46, pal.rowAlt, 7, pal.accent, 0.85);
      text('PRECIO', x + 24, bottomY + 15, 7, pal.muted, true);
      text(fmtPrice(p.price), x + 24, bottomY + 35, 15, pal.accent, true);
    }
    if (pdfCfg.showCardActionButton) {
      button(
        pdfCfg.cardActionText || 'VER TIENDA >',
        x + (pdfCfg.showPrices ? 156 : 14),
        bottomY + 8,
        pdfCfg.showPrices ? 126 : 268,
        resolveProductActionUrl(p),
        pal.accent,
        30,
        7
      );
    }
  }

  // ==================== MODO D: 1 FICHA GIGANTE POR PÁGINA ====================
  async function renderDetailedSingleCard(c: Card, x: number, y: number) {
    const p = c.variants[0];
    const uniform = samePrice(c);
    const totalStock = c.variants.reduce((acc, v) => acc + v.stock, 0);
    const stockBadge = formatStockBadgeText(totalStock, pdfCfg);

    cardShadow(x, y, 912, 428, 12);
    rect(x, y, 912, 428, pal.cardBg, 12, pal.cardBorder, 0.75);
    rect(x + 18, y + 18, 340, 392, pal.photoBg, 10, '#E2E8F0', 0.65);

    if (pdfCfg.showBrandBadge) {
      rect(x + 30, y + 30, 175, 26, '#FFFFFF', 6, '#CBD5E1', 0.6);
      text(p.brand.toUpperCase(), x + 42, y + 47, 10.5, pal.accent, true);
    }

    if (
      pdfCfg.showPrices &&
      pdfCfg.showDiscountBadge &&
      p.compareAtPrice &&
      p.compareAtPrice > p.price
    ) {
      const pct = Math.round(((p.compareAtPrice - p.price) / p.compareAtPrice) * 100);
      if (pct >= 5) {
        rect(x + 278, y + 30, 68, 26, pal.highlight, 6);
        text(`-${pct}% OFF`, x + 287, y + 47, 9.5, pal.highlightText, true);
      }
    }

    const im = await resources.photo(imageSource(p), '/api/image?id=' + encodeURIComponent(p.id));
    if (im) image(im, x + 34, y + 68, 308, 290);
    doc.link(x + 18, y + 18, 340, 392, { url: resolveProductActionUrl(p) });

    if (stockBadge) {
      rect(x + 30, y + 370, 316, 26, pal.badgeBg, 6);
      text(stockBadge, x + 44, y + 387, 9.5, pal.badgeText, true);
    }

    const rightX = x + 380;
    const rightW = 510;
    const hasVarGrid = pdfCfg.showVariantsList && c.variants.length > 0;
    const varRows = hasVarGrid ? Math.ceil(Math.min(c.variants.length, 6) / 2) : 0;
    const maxTextY = hasVarGrid ? y + 354 - varRows * 31 : y + 352;

    const endTextY = renderAdaptiveTextAndSpecs(c, p, rightX, y + 36, rightW, maxTextY, {
      baseTitleSize: 19 * scaleMult,
      baseDescSize: 10.6 * scaleMult,
      baseSpecSize: 9.4 * scaleMult,
      maxSpecs: pdfCfg.specsMaxCount || 5,
    });

    const baseY = Math.min(maxTextY + 4, Math.max(endTextY + 6, y + 265));
    if (pdfCfg.showPrices) {
      rect(rightX, baseY, rightW, 46, pal.rowAlt, 8, pal.accent, 0.85);
      text(
        uniform
          ? `PRECIO OFICIAL: ${fmtPrice(p.price)}`
          : `DESDE ${fmtPrice(Math.min(...c.variants.map((v) => v.price)))}`,
        rightX + 18,
        baseY + 29,
        17,
        pal.accent,
        true
      );
    }
    if (pdfCfg.showCardActionButton) {
      button(
        pdfCfg.cardActionText || 'VER PRODUCTO EN TIENDA >',
        rightX + 295,
        baseY + 9,
        204,
        resolveProductActionUrl(p),
        pal.accent,
        28,
        7
      );
    }

    if (pdfCfg.showVariantsList) {
      const vStart = baseY + 54;
      c.variants.slice(0, 6).forEach((v, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const vx = rightX + col * 258;
        const vy = vStart + row * 31;
        rect(vx, vy, 248, 27, idx % 2 === 0 ? pal.rowAlt : '#FFFFFF', 5, '#CBD5E1');
        paragraph(label(v, c.labels), vx + 10, vy + 12, 228, 8.8, pal.ink, 1, true);
        const meta = [
          pdfCfg.showSku && v.sku ? `SKU: ${v.sku}` : '',
          pdfCfg.showPrices ? fmtPrice(v.price) : '',
        ]
          .filter(Boolean)
          .join(' · ');
        text(meta, vx + 10, vy + 22, 7.8, pal.accent, true);
        doc.link(vx, vy, 248, 27, { url: resolveProductActionUrl(v) });
      });
    }
  }

  // ==================== MODO E: CUADRÍCULA 2×2 (4 POR PÁGINA) ====================
  async function renderCompactCard(c: Card, x: number, y: number) {
    const p = c.variants[0];
    const totalStock = c.variants.reduce((acc, v) => acc + v.stock, 0);
    const stockBadge = formatStockBadgeText(totalStock, pdfCfg);

    cardShadow(x, y, 450, 204, 9);
    rect(x, y, 450, 204, pal.cardBg, 9, pal.cardBorder, 0.75);
    rect(x + 10, y + 10, 132, 184, pal.photoBg, 7, '#E2E8F0', 0.65);
    const im = await resources.photo(imageSource(p), '/api/image?id=' + encodeURIComponent(p.id));
    if (im) image(im, x + 16, y + 18, 120, 142);
    if (stockBadge) {
      rect(x + 14, y + 166, 124, 20, pal.badgeBg, 4);
      text(stockBadge, x + 20, y + 179, 7, pal.badgeText, true);
    }
    doc.link(x + 10, y + 10, 132, 184, { url: resolveProductActionUrl(p) });

    renderAdaptiveTextAndSpecs(c, p, x + 154, y + 20, 282, y + 148, {
      baseTitleSize: 11.2 * scaleMult,
      baseDescSize: 8.2,
      baseSpecSize: 7.2,
      maxSpecs: Math.min(3, pdfCfg.specsMaxCount || 2),
      showBrandHeader: pdfCfg.showBrandBadge,
      showInlineSku: pdfCfg.showSku,
    });

    if (pdfCfg.showPrices) {
      rect(x + 154, y + 154, 135, 36, pal.rowAlt, 6, pal.accent, 0.8);
      text(fmtPrice(p.price), x + 166, y + 178, 15.5, pal.accent, true);
    }
    if (pdfCfg.showCardActionButton) {
      button(
        pdfCfg.cardActionText || 'VER FICHA >',
        x + (pdfCfg.showPrices ? 298 : 154),
        y + 158,
        pdfCfg.showPrices ? 138 : 282,
        resolveProductActionUrl(p),
        pal.accent,
        28,
        6
      );
    }
  }

  // ==================== MODO F: CUADRÍCULA 3×2 MAYORISTA (6 POR PÁGINA) ====================
  async function renderMiniSixCard(c: Card, x: number, y: number) {
    const p = c.variants[0];
    const totalStock = c.variants.reduce((acc, v) => acc + v.stock, 0);
    const stockBadge = formatStockBadgeText(totalStock, pdfCfg);

    cardShadow(x, y, 296, 204, 8);
    rect(x, y, 296, 204, pal.cardBg, 8, pal.cardBorder, 0.75);
    rect(x + 8, y + 8, 96, 188, pal.photoBg, 6, '#E2E8F0', 0.65);
    const im = await resources.photo(imageSource(p), '/api/image?id=' + encodeURIComponent(p.id));
    if (im) image(im, x + 12, y + 18, 88, 134);
    if (stockBadge) {
      rect(x + 12, y + 166, 88, 20, pal.badgeBg, 4);
      paragraph(stockBadge, x + 16, y + 179, 80, 6.5, pal.badgeText, 1, true);
    }
    doc.link(x + 8, y + 8, 96, 188, { url: resolveProductActionUrl(p) });

    renderAdaptiveTextAndSpecs(c, p, x + 112, y + 20, 174, y + 146, {
      baseTitleSize: 10.0,
      baseDescSize: 7.5,
      baseSpecSize: 6.8,
      maxSpecs: Math.min(2, pdfCfg.specsMaxCount || 2),
      showBrandHeader: pdfCfg.showBrandBadge,
      showInlineSku: pdfCfg.showSku,
    });

    if (pdfCfg.showPrices) {
      rect(x + 112, y + 152, 92, 34, pal.rowAlt, 5, pal.accent, 0.8);
      text(fmtPrice(p.price), x + 120, y + 174, 12.5, pal.accent, true);
    }
    if (pdfCfg.showCardActionButton) {
      button(
        'VER >',
        x + (pdfCfg.showPrices ? 210 : 112),
        y + 155,
        pdfCfg.showPrices ? 76 : 174,
        resolveProductActionUrl(p),
        pal.accent,
        28,
        6
      );
    }
  }

  // ==================== 5. BLOQUES OUTRO Y PÁGINA FINAL EN 4 PASOS + QR ====================
  if (pdfCfg.showIntroOutroBlocks) {
    for (const b of s.outro.filter((b) => b.visible)) await blockPages(b);
  }

  if (pdfCfg.showClosingPage) {
    startPage(
      pdfCfg.closingHeaderTitle || 'CÓMO COMPRAR Y CANALES DE ATENCIÓN',
      pdfCfg.closingHeaderSubtitle || 'Elige, consulta y coordina tu entrega.'
    );

    // Main Title: "Tu próximo pedido, en cuatro pasos."
    if (pdfCfg.closingMainTitle) {
      text(pdfCfg.closingMainTitle, 32, 96, 26, pal.ink, true);
    }

    // 4 Step Cards (01, 02, 03, 04)
    if (pdfCfg.showClosingSteps && pdfCfg.closingSteps.length > 0) {
      const steps = pdfCfg.closingSteps.slice(0, 4);
      const count = steps.length;
      const totalW = 896;
      const gap = 16;
      const stepW = (totalW - gap * (count - 1)) / count;
      const stepY = 118;
      const stepH = 186;

      steps.forEach((st, idx) => {
        const sx = 32 + idx * (stepW + gap);
        cardShadow(sx, stepY, stepW, stepH, 12);
        rect(sx, stepY, stepW, stepH, '#FFFFFF', 12, pal.cardBorder, 0.75);

        if (pdfCfg.closingStepStyle === 'elevated_cards') {
          rect(sx, stepY, stepW, 5, idx % 2 === 0 ? pal.accent : pal.highlight, 2);
          text(st.num || String(idx + 1).padStart(2, '0'), sx + 20, stepY + 46, 26, pal.accent, true);
        } else if (pdfCfg.closingStepStyle === 'numbered_accent') {
          rect(sx + 18, stepY + 18, 48, 32, pal.accent, 8);
          text(st.num || String(idx + 1).padStart(2, '0'), sx + 29, stepY + 40, 16, '#FFFFFF', true);
        } else {
          text(st.num || String(idx + 1).padStart(2, '0'), sx + 20, stepY + 44, 24, pal.ink, true);
        }

        paragraph(st.title, sx + 20, stepY + 78, stepW - 36, 13, pal.ink, 2, true, 1.25);
        paragraph(st.desc, sx + 20, stepY + 110, stepW - 36, 10, pal.muted, 4, false, 1.4);
      });
    }

    // Bottom Dark Navy Banner ("CONTACTO Y ENTREGAS" + Direct WhatsApp Buttons + Shipping + QR)
    if (pdfCfg.showClosingContactBanner) {
      const bannerY = pdfCfg.showClosingSteps ? 324 : 130;
      const bannerH = pdfCfg.showClosingSteps ? 172 : 340;
      cardShadow(32, bannerY, 896, bannerH, 14);
      rect(32, bannerY, 896, bannerH, pal.coverPrimary, 14);
      rect(32, bannerY, 896, 4, pal.highlight, 2);

      text(
        (pdfCfg.closingBannerTitle || 'CONTACTO Y ENTREGAS').toUpperCase(),
        54,
        bannerY + 34,
        14.5,
        pal.highlight,
        true
      );

      const closingPhones = pdfCfg.showClosingWhatsappPills ? activePhones.slice(0, 6) : [];
      const colsPerBannerRow = closingPhones.length >= 3 ? 3 : 2;
      const pillW = colsPerBannerRow === 3 ? 216 : 232;
      const pillGap = colsPerBannerRow === 3 ? 228 : 246;
      const closingPillRows = Math.ceil(closingPhones.length / colsPerBannerRow);

      closingPhones.forEach((phone, idx) => {
        const col = idx % colsPerBannerRow;
        const row = Math.floor(idx / colsPerBannerRow);
        const px = 54 + col * pillGap;
        const py = bannerY + 46 + row * 31;
        const ph = 26;
        rect(px, py, pillW, ph, pal.highlight, 13);
        text(
          `WhatsApp ${formatPhoneDisplay(phone)}`,
          px + 16,
          py + 17,
          9.2,
          pal.highlightText,
          true
        );
        doc.link(px, py, pillW, ph, { url: whatsapp(phone, s.whatsappMessage) });
      });

      // Shipping & Delivery Lines with Bold Labels
      let lineY = closingPillRows > 0 ? bannerY + 64 + closingPillRows * 31 : bannerY + 64;
      const drawLabeledLine = (lbl: string, body: string, lblColor = '#FFFFFF') => {
        if (!lbl && !body) return;
        const cleanLbl = clean(lbl);
        text(cleanLbl, 54, lineY, 10.2, lblColor, true);
        doc.setFont('Catalog', 'bold');
        doc.setFontSize(10.2);
        const lw = doc.getTextWidth(cleanLbl) + 6;
        paragraph(body, 54 + lw, lineY, 690 - lw, 10.2, '#E2E8F0', 1, false);
        lineY += 19;
      };

      drawLabeledLine(pdfCfg.closingShippingLabel1, pdfCfg.closingShippingText1, '#FFFFFF');
      drawLabeledLine(pdfCfg.closingShippingLabel2, pdfCfg.closingShippingText2, '#FFFFFF');
      if (pdfCfg.showClosingPaymentLine) {
        drawLabeledLine(pdfCfg.closingPaymentLabel, pdfCfg.closingPaymentText, pal.highlight);
      }

      // Right QR Code inside Framed White Card
      if (pdfCfg.showQrCodes) {
        const qrUrl =
          pdfCfg.qrTargetType === 'whatsapp'
            ? whatsapp(activePhones[0] || '970855278', s.whatsappMessage)
            : pdfCfg.qrTargetType === 'custom' && pdfCfg.qrCustomUrl
            ? pdfCfg.qrCustomUrl
            : 'https://www.tecruta.com';

        const qrData = await resources.qr(qrUrl);
        const qx = 782;
        const qy = bannerY + 18;
        rect(qx, qy, 126, 136, '#FFFFFF', 10);
        doc.addImage(qrData, 'PNG', qx + 11, qy + 8, 104, 104);
        if (pdfCfg.qrCaption) {
          paragraph(pdfCfg.qrCaption, qx + 8, qy + 124, 110, 8, pal.ink, 1, true);
        }
        doc.link(qx, qy, 126, 136, { url: qrUrl });
      }
    }
  }

  // ==================== 6. COMPLETAR ÍNDICE Y PIES DE PÁGINA ====================
  const total = doc.getNumberOfPages();
  if (pdfCfg.showIndexPage && indexPage > 0) {
    doc.setPage(indexPage);
    text('Explora por categoría con un clic', 35, 96, 22, pal.ink, true);
    indexLinks.forEach((item, i) => {
      const x = i < 6 ? 35 : 495;
      const yy = 122 + (i % 6) * 58;
      cardShadow(x, yy, 430, 48, 8);
      rect(x, yy, 430, 48, '#FFFFFF', 8, pal.cardBorder, 0.75);
      rect(x + 10, yy + 9, 34, 30, pal.accent, 6);
      text(String(i + 1).padStart(2, '0'), x + 17, yy + 29, 13, '#FFFFFF', true);
      text(item.title, x + 56, yy + 22, 12, pal.ink, true);
      const itemLabel =
        item.totalProducts === item.count
          ? `${item.count} ${item.count === 1 ? 'producto' : 'productos'}`
          : `${item.count} ${item.count === 1 ? 'ficha' : 'fichas'} (${item.totalProducts} productos)`;
      text(`${itemLabel} · Página ${item.page}`, x + 56, yy + 37, 9, pal.muted);
      rect(x + 340, yy + 11, 78, 26, pal.rowAlt, 6);
      text('VER PÁG. >', x + 349, yy + 28, 8.3, pal.accent, true);
      doc.link(x, yy, 430, 48, { pageNumber: item.page });
    });
  }

  if (pdfCfg.showPageFooter) {
    for (let n = 1; n <= total; n++) {
      // Skip footer bar on cover page so cover remains clean like screenshot 2
      if (n === 1 && pdfCfg.showCoverPage) continue;
      doc.setPage(n);
      rect(0, 510, 960, 30, pal.headerBg);
      if (pdfCfg.showFooterWhatsapp && activePhones.length > 0) {
        const phones = activePhones.slice(0, 2);
        phones.forEach((phone, i) => {
          text(`WhatsApp ${formatPhoneDisplay(phone)}`, 28 + i * 170, 529, 8.8, '#FFFFFF', true);
          doc.link(28 + i * 170, 512, 160, 22, { url: whatsapp(phone, s.whatsappMessage) });
        });
      }
      const footerCenter = syncFooterCurrencyText(pdfCfg.footerCenterText, cur);
      if (footerCenter) {
        text(footerCenter, 380, 529, 8.8, '#CBD5E1');
      }
      if (pdfCfg.showFooterWeb) {
        text(pdfCfg.coverWebsite || 'tecruta.com', 665, 529, 9.2, pal.highlight, true);
        doc.link(660, 512, 95, 22, { url: 'https://www.tecruta.com' });
      }
      if (indexPage > 0) {
        text('Índice', 775, 529, 8.8, '#FFFFFF', true);
        doc.link(770, 512, 55, 22, { pageNumber: indexPage });
      }
      if (pdfCfg.showFooterPageNumbers) {
        text(
          `Pág. ${String(n).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,
          855,
          529,
          8.8,
          '#FFFFFF',
          true
        );
      }
    }
  }

  return doc;
}

async function raster(url: string, fallback?: string): Promise<Raster | null> {
  if (!url) return null;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw Error();
    const blob = await r.blob();
    const bitmap = await createImageBitmap(blob);
    const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const data = canvas.toDataURL('image/jpeg', 0.9);
    return { data, width: canvas.width, height: canvas.height };
  } catch {
    if (fallback && fallback !== url) return raster(fallback);
    return null;
  }
}

export async function downloadCatalog(data: Catalog, progress: (s: string) => void) {
  const QRCode = await import('qrcode');
  const photos = new Map<string, Promise<Raster | null>>();
  const doc = await createCatalogPdf(data, progress, {
    font: async (name) => {
      const r = await fetch('/fonts/' + name);
      if (!r.ok) throw Error('No se pudo cargar la tipografía del PDF.');
      const bytes = new Uint8Array(await r.arrayBuffer());
      let s = '';
      for (let i = 0; i < bytes.length; i += 8192) {
        s += String.fromCharCode(...bytes.subarray(i, i + 8192));
      }
      return btoa(s);
    },
    photo: (url, fallback) => {
      const key = url + '|' + fallback;
      if (!photos.has(key)) photos.set(key, raster(url, fallback));
      return photos.get(key)!;
    },
    qr: (url) => QRCode.toDataURL(url, { width: 280, margin: 1 }),
  });
  progress('Guardando archivo PDF de alta resolución…');
  const s = data.settings;
  const pdfCfg = { ...defaultPdfDesign, ...(s.pdfDesign || {}) };
  const rawCards = cardsFor(data.products, s, pdfCfg.includeOutOfStock);
  const scopedCards = filterCardsByScope(rawCards, pdfCfg);
  const effectiveCopy = resolveEffectiveCoverCopy(pdfCfg, scopedCards);
  doc.save(effectiveCopy.fileSlug);
}

function drawRoundedRectCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string,
  lineWidth = 2
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  str: string,
  maxWidth: number
): string[] {
  const words = clean(str).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const out: string[] = [];
  let line = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${line} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else {
      out.push(line);
      line = words[i];
    }
  }
  out.push(line);
  return out;
}

async function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  if (!src) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function downloadProductImagePng(
  data: Catalog,
  cardsOverride?: Card | Card[],
  progress?: (s: string) => void
): Promise<string> {
  const s = data.settings;
  const pdfCfg = { ...defaultPdfDesign, ...(s.pdfDesign || {}) };
  const pal = PDF_PALETTES[pdfCfg.theme] || PDF_PALETTES.tecruta_signature;
  const cur = pdfCfg.currencySymbol || 'S/';
  const fmtPrice = (amountPen: number) => formatCatalogPrice(amountPen, pdfCfg);
  const activePhones = validWhatsapps(s.whatsapps);
  const rawCards = cardsFor(data.products, s, pdfCfg.includeOutOfStock);
  const scopedCards = filterCardsByScope(rawCards, pdfCfg);

  const targetCards = (
    Array.isArray(cardsOverride)
      ? cardsOverride
      : cardsOverride
      ? [cardsOverride]
      : resolveImageExportCards(rawCards, scopedCards, pdfCfg.imageProductIds)
  ).slice(0, 4);

  if (targetCards.length === 0) {
    throw new Error('Selecciona al menos un producto para descargar su ficha en imagen.');
  }

  const isMulti = targetCards.length > 1;
  const format: ImageCardFormat = pdfCfg.imageFormat || 'landscape_hd';
  const W = format === 'landscape_hd' ? 1600 : format === 'square_post' ? 1200 : 1080;
  const H = format === 'landscape_hd' ? 1000 : format === 'square_post' ? 1200 : 1600;

  progress?.(
    isMulti
      ? `Renderizando imagen HD (${W}×${H} px) con ${targetCards.length} productos…`
      : `Renderizando ficha HD (${W}×${H} px) de ${targetCards[0].title}…`
  );

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Page Background
  ctx.fillStyle = pal.pageBg;
  ctx.fillRect(0, 0, W, H);

  // Top Header Bar with subtle right architectural panel
  const headerH = 92;
  ctx.fillStyle = pal.headerBg;
  ctx.fillRect(0, 0, W, headerH);
  ctx.fillStyle = pal.coverSecondary;
  ctx.fillRect(Math.round(W * 0.68), 0, W, headerH);
  ctx.fillStyle = pal.highlight;
  ctx.fillRect(0, headerH, W, 7);

  // Brand in header
  ctx.font = '800 40px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  const prefix = pdfCfg.coverBrandPrefix || 'Tec';
  const accent = pdfCfg.coverBrandAccent || 'Ruta';
  ctx.fillText(prefix, 44, 60);
  const prefixW = ctx.measureText(prefix).width;
  ctx.fillStyle = pal.brandAccent;
  ctx.fillText(accent, 44 + prefixW, 60);

  // Header right subtitle
  const rightText = isMulti
    ? `SELECCIÓN ESPECIAL · ${targetCards.length} PRODUCTOS DISPONIBLES`
    : (
        sections.find((x) => x[0] === targetCards[0].section)?.[1] || 'FICHA TÉCNICA OFICIAL'
      ).toUpperCase();
  ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#E2E8F0';
  const rw = ctx.measureText(rightText).width;
  ctx.fillText(rightText, W - rw - 44, 56);

  const footerH = 122;
  const bodyTop = headerH + 28;
  const bodyH = H - bodyTop - footerH - 22;

  // ==================== CASE 1: SINGLE PRODUCT (COMPLETE DESCRIPTION & SPECS) ====================
  if (!isMulti) {
    const targetCard = targetCards[0];
    const p = targetCard.variants[0];
    const resolved = resolveCardDescriptionAndSpecs(targetCard, {
      isMultiProductImage: false,
      specsMaxCount: pdfCfg.specsMaxCount || 4,
    });

    const cardX = 40;
    const cardY = bodyTop;
    const cardW = W - 80;
    const cardH = bodyH;
    drawRoundedRectCanvas(ctx, cardX + 4, cardY + 8, cardW, cardH, 24, '#D5DFEB');
    drawRoundedRectCanvas(ctx, cardX, cardY, cardW, cardH, 24, pal.cardBg, pal.cardBorder, 2.5);

    const photoRaster = await raster(
      imageSource(p),
      '/api/image?id=' + encodeURIComponent(p.id)
    );
    const photoImg = photoRaster ? await loadImageElement(photoRaster.data) : null;

    const isVertical = format === 'story_vertical' || format === 'square_post';
    const photoBoxX = cardX + 26;
    const photoBoxY = cardY + 26;
    const photoBoxW = isVertical ? cardW - 52 : Math.round(cardW * 0.41);
    const photoBoxH = isVertical ? Math.round(cardH * 0.4) : cardH - 52;

    drawRoundedRectCanvas(
      ctx,
      photoBoxX,
      photoBoxY,
      photoBoxW,
      photoBoxH,
      18,
      pal.photoBg,
      '#E2E8F0',
      2
    );

    if (pdfCfg.showBrandBadge) {
      drawRoundedRectCanvas(
        ctx,
        photoBoxX + 18,
        photoBoxY + 18,
        Math.min(250, photoBoxW - 36),
        42,
        10,
        '#FFFFFF',
        '#CBD5E1',
        2
      );
      ctx.font = '800 20px Inter, system-ui, sans-serif';
      ctx.fillStyle = pal.accent;
      ctx.fillText(p.brand.toUpperCase(), photoBoxX + 32, photoBoxY + 46);
    }

    if (
      pdfCfg.showPrices &&
      pdfCfg.showDiscountBadge &&
      p.compareAtPrice &&
      p.compareAtPrice > p.price
    ) {
      const pct = Math.round(((p.compareAtPrice - p.price) / p.compareAtPrice) * 100);
      if (pct >= 5) {
        drawRoundedRectCanvas(
          ctx,
          photoBoxX + photoBoxW - 134,
          photoBoxY + 18,
          116,
          42,
          10,
          pal.highlight
        );
        ctx.font = '900 20px Inter, system-ui, sans-serif';
        ctx.fillStyle = pal.highlightText;
        ctx.fillText(`-${pct}%`, photoBoxX + photoBoxW - 108, photoBoxY + 46);
      }
    }

    if (photoImg) {
      const padX = 32;
      const padTop = 72;
      const padBot = 70;
      const maxImgW = photoBoxW - padX * 2;
      const maxImgH = Math.max(110, photoBoxH - padTop - padBot);
      const scale = Math.min(maxImgW / photoImg.width, maxImgH / photoImg.height);
      const dw = photoImg.width * scale;
      const dh = photoImg.height * scale;
      ctx.drawImage(
        photoImg,
        photoBoxX + (photoBoxW - dw) / 2,
        photoBoxY + padTop + (maxImgH - dh) / 2,
        dw,
        dh
      );
    }

    const totalStock = targetCard.variants.reduce((acc, v) => acc + v.stock, 0);
    const stockBadge = formatStockBadgeText(totalStock, pdfCfg);
    if (stockBadge) {
      drawRoundedRectCanvas(
        ctx,
        photoBoxX + 18,
        photoBoxY + photoBoxH - 56,
        photoBoxW - 36,
        40,
        10,
        pal.badgeBg
      );
      ctx.font = '800 19px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = pal.badgeText;
      ctx.fillText(stockBadge, photoBoxX + 32, photoBoxY + photoBoxH - 30);
    }

    const textX = isVertical ? cardX + 28 : photoBoxX + photoBoxW + 32;
    const textY = isVertical ? photoBoxY + photoBoxH + 22 : cardY + 32;
    const textW = isVertical ? cardW - 56 : cardX + cardW - textX - 28;
    const priceAreaH = 112;
    const maxTextBottom = cardY + cardH - priceAreaH - 18;
    const availTextH = Math.max(160, maxTextBottom - textY);

    // Auto-scale font sizes so 100% of Title + Complete Description + All Specs fit without cutting off
    let chosenScale = 1.0;
    for (const sc of [1.0, 0.92, 0.85, 0.78, 0.72, 0.66, 0.6]) {
      chosenScale = sc;
      const tPx = Math.round(32 * sc);
      ctx.font = `800 ${tPx}px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif`;
      const tLines = wrapCanvasLines(ctx, targetCard.title, textW);

      const dPx = Math.round(20 * sc);
      ctx.font = `500 ${dPx}px "Plus Jakarta Sans", system-ui, sans-serif`;
      const dLines =
        pdfCfg.showDescription && resolved.description
          ? wrapCanvasLines(ctx, resolved.description, textW)
          : [];

      const sPx = Math.round(18 * sc);
      ctx.font = `700 ${sPx}px "Plus Jakarta Sans", system-ui, sans-serif`;
      const sH = pdfCfg.showSpecs
        ? resolved.specs.reduce((acc, f) => {
            const lns = wrapCanvasLines(ctx, `${f.label}: ${f.value}`, textW - 28);
            return acc + lns.length * (sPx * 1.24) + 18 * sc;
          }, 0)
        : 0;

      const totalNeeded =
        tLines.length * (tPx * 1.15) +
        (pdfCfg.showSku && p.sku ? 30 * sc : 0) +
        dLines.length * (dPx * 1.3) +
        sH +
        24;

      if (totalNeeded <= availTextH) break;
    }

    let curY = textY;
    const titlePx = Math.round(32 * chosenScale);
    ctx.font = `800 ${titlePx}px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = pal.ink;
    for (const line of wrapCanvasLines(ctx, targetCard.title, textW)) {
      curY += titlePx * 1.15;
      ctx.fillText(line, textX, curY);
    }
    curY += 8;

    if (pdfCfg.showSku && p.sku) {
      const skuPx = Math.round(18 * chosenScale);
      ctx.font = `700 ${skuPx}px "JetBrains Mono", "Plus Jakarta Sans", monospace`;
      ctx.fillStyle = pal.muted;
      curY += skuPx + 4;
      ctx.fillText(`SKU: ${p.sku} · Marca: ${p.brand}`, textX, curY);
      curY += 10;
    }

    // Complete Full Description (never sliced!)
    if (pdfCfg.showDescription && resolved.description) {
      const descPx = Math.round(20 * chosenScale);
      ctx.font = `500 ${descPx}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillStyle = pal.muted;
      for (const dl of wrapCanvasLines(ctx, resolved.description, textW)) {
        curY += descPx * 1.28;
        ctx.fillText(dl, textX, curY);
      }
      curY += 12;
    }

    // Complete Specifications
    if (pdfCfg.showSpecs && resolved.specs.length > 0) {
      const specPx = Math.round(18 * chosenScale);
      ctx.font = `700 ${specPx}px "Plus Jakarta Sans", system-ui, sans-serif`;
      for (const f of resolved.specs) {
        const sLines = wrapCanvasLines(ctx, `${f.label}: ${f.value}`, textW - 28);
        const boxH = sLines.length * (specPx * 1.24) + 14 * chosenScale;
        drawRoundedRectCanvas(ctx, textX, curY, textW, boxH, 10, pal.photoBg, '#E2E8F0', 1.5);
        ctx.fillStyle = pal.ink;
        sLines.forEach((sl, idx) => {
          ctx.fillText(
            sl,
            textX + 14,
            curY + 10 * chosenScale + (idx + 0.84) * (specPx * 1.22)
          );
        });
        curY += boxH + 7 * chosenScale;
      }
    }

    const priceY = cardY + cardH - priceAreaH - 12;
    if (pdfCfg.showPrices) {
      const priceBoxW = Math.min(340, Math.round(textW * 0.52));
      drawRoundedRectCanvas(ctx, textX, priceY, priceBoxW, 92, 16, pal.rowAlt, pal.accent, 2.5);
      ctx.font = '800 15px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = pal.muted;
      ctx.fillText('PRECIO OFICIAL', textX + 22, priceY + 30);
      ctx.font = '800 40px "JetBrains Mono", "Plus Jakarta Sans", monospace';
      ctx.fillStyle = pal.accent;
      ctx.fillText(fmtPrice(p.price), textX + 22, priceY + 75);

      if (pdfCfg.showComparePrice && p.compareAtPrice && p.compareAtPrice > p.price) {
        const cmpTxt = `Antes ${fmtPrice(p.compareAtPrice)}`;
        ctx.font = '700 15px "JetBrains Mono", "Plus Jakarta Sans", monospace';
        ctx.fillStyle = pal.muted;
        const cmpW = ctx.measureText(cmpTxt).width;
        if (priceBoxW > cmpW + 30) {
          ctx.fillText(cmpTxt, textX + priceBoxW - cmpW - 18, priceY + 30);
        }
      }

      if (targetCard.variants.length > 1) {
        const varX = textX + priceBoxW + 14;
        const varW = textW - priceBoxW - 14;
        drawRoundedRectCanvas(ctx, varX, priceY, varW, 92, 14, pal.photoBg, '#CBD5E1', 1.5);
        ctx.font = '800 17px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillStyle = pal.ink;
        ctx.fillText(
          `${targetCard.variants.length} variantes / presentaciones:`,
          varX + 14,
          priceY + 30
        );
        ctx.font = '600 15px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillStyle = pal.muted;
        const varSummary = targetCard.variants
          .slice(0, 4)
          .map((v) => `${label(v, targetCard.labels)} (${fmtPrice(v.price)})`)
          .join(' · ');
        wrapCanvasLines(ctx, varSummary, varW - 28)
          .slice(0, 2)
          .forEach((vl, i) => {
            ctx.fillText(vl, varX + 14, priceY + 56 + i * 20);
          });
      }
    }
  } else {
    // ==================== CASE 2: 2 TO 4 PRODUCTS IN PNG (COMPACT & SPECIFIC DESCRIPTION) ====================
    const count = targetCards.length; // 2, 3, or 4
    const cols = count === 2 && format !== 'story_vertical' ? 2 : count === 3 && format === 'landscape_hd' ? 3 : count === 2 ? 1 : 2;
    const rows = Math.ceil(count / cols);
    const gap = 22;
    const gridX = 40;
    const gridW = W - 80;
    const cellW = Math.floor((gridW - gap * (cols - 1)) / cols);
    const cellH = Math.floor((bodyH - gap * (rows - 1)) / rows);

    for (let idx = 0; idx < count; idx++) {
      const card = targetCards[idx];
      const p = card.variants[0];
      const resolved = resolveCardDescriptionAndSpecs(card, {
        isMultiProductImage: true,
        specsMaxCount: pdfCfg.specsMaxCount || 3,
      });

      const col = idx % cols;
      const row = Math.floor(idx / cols);
      // If 3 items in 2-col grid, center or span the 3rd card nicely
      const isLastOdd = count === 3 && cols === 2 && idx === 2;
      const cx = gridX + (isLastOdd ? 0 : col * (cellW + gap));
      const cy = bodyTop + row * (cellH + gap);
      const cw = isLastOdd ? gridW : cellW;
      const ch = cellH;

      drawRoundedRectCanvas(ctx, cx + 4, cy + 7, cw, ch, 18, '#D5DFEB');
      drawRoundedRectCanvas(ctx, cx, cy, cw, ch, 18, pal.cardBg, pal.cardBorder, 2);

      const photoRaster = await raster(
        imageSource(p),
        '/api/image?id=' + encodeURIComponent(p.id)
      );
      const photoImg = photoRaster ? await loadImageElement(photoRaster.data) : null;

      const horizontalCardLayout = cw >= 520;
      const pBoxX = cx + 16;
      const pBoxY = cy + 16;
      const pBoxW = horizontalCardLayout ? Math.round(cw * 0.36) : cw - 32;
      const pBoxH = horizontalCardLayout ? ch - 32 : Math.round(ch * 0.42);

      drawRoundedRectCanvas(ctx, pBoxX, pBoxY, pBoxW, pBoxH, 14, pal.photoBg, '#E2E8F0', 1.5);

      if (pdfCfg.showBrandBadge) {
        drawRoundedRectCanvas(
          ctx,
          pBoxX + 10,
          pBoxY + 10,
          Math.min(140, pBoxW - 20),
          28,
          6,
          '#FFFFFF',
          '#CBD5E1',
          1.5
        );
        ctx.font = '800 14px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillStyle = pal.accent;
        ctx.fillText(p.brand.toUpperCase(), pBoxX + 20, pBoxY + 29);
      }

      if (
        pdfCfg.showPrices &&
        pdfCfg.showDiscountBadge &&
        p.compareAtPrice &&
        p.compareAtPrice > p.price
      ) {
        const pct = Math.round(((p.compareAtPrice - p.price) / p.compareAtPrice) * 100);
        if (pct >= 5) {
          drawRoundedRectCanvas(ctx, pBoxX + pBoxW - 84, pBoxY + 10, 74, 28, 6, pal.highlight);
          ctx.font = '800 14px "Plus Jakarta Sans", system-ui, sans-serif';
          ctx.fillStyle = pal.highlightText;
          ctx.fillText(`-${pct}%`, pBoxX + pBoxW - 69, pBoxY + 29);
        }
      }

      if (photoImg) {
        const maxW = pBoxW - 28;
        const maxH = Math.max(70, pBoxH - 76);
        const sc = Math.min(maxW / photoImg.width, maxH / photoImg.height);
        const dw = photoImg.width * sc;
        const dh = photoImg.height * sc;
        ctx.drawImage(
          photoImg,
          pBoxX + (pBoxW - dw) / 2,
          pBoxY + 42 + (maxH - dh) / 2,
          dw,
          dh
        );
      }

      const totalStock = card.variants.reduce((acc, v) => acc + v.stock, 0);
      const stockBadge = formatStockBadgeText(totalStock, pdfCfg);
      if (stockBadge) {
        drawRoundedRectCanvas(
          ctx,
          pBoxX + 10,
          pBoxY + pBoxH - 34,
          pBoxW - 20,
          24,
          6,
          pal.badgeBg
        );
        ctx.font = '800 12.5px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillStyle = pal.badgeText;
        ctx.fillText(stockBadge, pBoxX + 18, pBoxY + pBoxH - 17);
      }

      const tx = horizontalCardLayout ? pBoxX + pBoxW + 20 : cx + 18;
      const ty = horizontalCardLayout ? cy + 20 : pBoxY + pBoxH + 14;
      const tw = horizontalCardLayout ? cx + cw - tx - 18 : cw - 36;
      const priceH = 54;
      const maxTextY = cy + ch - priceH - 14;

      let curY = ty;
      const tFont = rows === 1 ? 22 : 18;
      ctx.font = `800 ${tFont}px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillStyle = pal.ink;
      for (const tl of wrapCanvasLines(ctx, card.title, tw).slice(0, 2)) {
        curY += tFont * 1.15;
        ctx.fillText(tl, tx, curY);
      }

      if (pdfCfg.showSku && p.sku) {
        ctx.font = '700 13px "JetBrains Mono", "Plus Jakarta Sans", monospace';
        ctx.fillStyle = pal.muted;
        curY += 18;
        ctx.fillText(`SKU: ${p.sku}`, tx, curY);
      }

      // Compact & Specific Description (exclusively for 2-4 products image mode)
      if (pdfCfg.showDescription && resolved.description) {
        const dFont = rows === 1 ? 15 : 13.5;
        ctx.font = `500 ${dFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
        ctx.fillStyle = pal.muted;
        curY += 6;
        for (const dl of wrapCanvasLines(ctx, resolved.description, tw).slice(0, 3)) {
          if (curY + dFont * 1.25 > maxTextY) break;
          curY += dFont * 1.22;
          ctx.fillText(dl, tx, curY);
        }
        curY += 6;
      }

      // Specific Technical Facts (up to 2 key specs)
      if (pdfCfg.showSpecs && resolved.specs.length > 0) {
        const sFont = rows === 1 ? 14 : 12.5;
        ctx.font = `700 ${sFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
        for (const f of resolved.specs) {
          const sLines = wrapCanvasLines(ctx, `${f.label}: ${f.value}`, tw - 20);
          const bH = sLines.length * (sFont * 1.2) + 10;
          if (curY + bH > maxTextY + 4) break;
          drawRoundedRectCanvas(ctx, tx, curY, tw, bH, 7, pal.photoBg, '#E2E8F0', 1);
          ctx.fillStyle = pal.ink;
          sLines.forEach((sl, sIdx) => {
            ctx.fillText(sl, tx + 10, curY + 7 + (sIdx + 0.82) * (sFont * 1.18));
          });
          curY += bH + 5;
        }
      }

      // Bottom Price Box inside cell
      const py = cy + ch - priceH - 12;
      if (pdfCfg.showPrices) {
        drawRoundedRectCanvas(ctx, tx, py, tw, priceH, 10, pal.rowAlt, pal.accent, 2);
        ctx.font = '800 12px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillStyle = pal.muted;
        ctx.fillText('PRECIO OFICIAL', tx + 14, py + 19);
        ctx.font = '800 24px "JetBrains Mono", "Plus Jakarta Sans", monospace';
        ctx.fillStyle = pal.accent;
        ctx.fillText(fmtPrice(p.price), tx + 14, py + 44);
        if (pdfCfg.showComparePrice && p.compareAtPrice && p.compareAtPrice > p.price) {
          const cmpTxt = `Antes ${fmtPrice(p.compareAtPrice)}`;
          ctx.font = '700 12px "JetBrains Mono", "Plus Jakarta Sans", monospace';
          ctx.fillStyle = pal.muted;
          const cmpW = ctx.measureText(cmpTxt).width;
          if (tw > cmpW + 130) {
            ctx.fillText(cmpTxt, tx + tw - cmpW - 12, py + 19);
          }
        }
      }
    }
  }

  // Bottom Contact & WhatsApp Bar
  const footY = H - footerH;
  ctx.fillStyle = pal.coverPrimary;
  ctx.fillRect(0, footY, W, footerH);
  ctx.fillStyle = pal.highlight;
  ctx.fillRect(0, footY, W, 4);

  ctx.font = '800 21px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = pal.highlight;
  ctx.fillText('PEDIDOS Y ATENCIÓN DIRECTA', 44, footY + 38);

  let pillX = 44;
  activePhones.slice(0, 3).forEach((phone) => {
    const labelTxt = `WhatsApp ${formatPhoneDisplay(phone)}`;
    ctx.font = '800 19px "Plus Jakarta Sans", system-ui, sans-serif';
    const pw = ctx.measureText(labelTxt).width + 40;
    drawRoundedRectCanvas(ctx, pillX, footY + 52, pw, 44, 22, pal.highlight);
    ctx.fillStyle = pal.highlightText;
    ctx.fillText(labelTxt, pillX + 20, footY + 81);
    pillX += pw + 14;
  });

  ctx.font = '800 23px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  const webTxt = pdfCfg.coverWebsite || 'tecruta.com';
  const webW = ctx.measureText(webTxt).width;
  ctx.fillText(webTxt, W - webW - 150, footY + 70);

  // QR in bottom right corner
  try {
    const QRCode = await import('qrcode');
    const qrTarget = isMulti
      ? 'https://www.tecruta.com'
      : productUrl(targetCards[0].variants[0]);
    const qrDataUrl = await QRCode.toDataURL(qrTarget, { width: 180, margin: 1 });
    const qrImg = await loadImageElement(qrDataUrl);
    if (qrImg) {
      drawRoundedRectCanvas(ctx, W - 128, footY + 12, 96, 96, 12, '#FFFFFF');
      ctx.drawImage(qrImg, W - 122, footY + 18, 84, 84);
    }
  } catch {
    // ignore qr error
  }

  const fileName = isMulti
    ? `TecRuta-Imagen-${targetCards.length}-Productos.png`
    : `TecRuta-Imagen-${(targetCards[0].variants[0].sku || targetCards[0].title || 'Producto')
        .replace(/[^a-zA-Z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40)}.png`;

  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  return fileName;
}


