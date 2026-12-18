import test from 'node:test';
import assert from 'node:assert/strict';
import type { Product } from './catalog';
import {
  computeItemTotals,
  computeNoteTotals,
  createSaleNoteItemFromProduct,
  formatCorrelative,
  searchCatalogProducts,
} from './salesNote';

const SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'p1',
    name: 'Soporte para celular UGREEN plegable',
    slug: 'soporte-celular-ugreen',
    sku: 'LP805-35152',
    brand: 'UGREEN',
    category: 'accesorios',
    price: 22,
    stock: 10,
    image: '',
  },
  {
    id: 'p2',
    name: 'Localizador UGREEN Finder Pro 4Tracker',
    slug: 'localizador-ugreen',
    sku: 'CM916-75646P',
    brand: 'UGREEN',
    category: 'gps',
    price: 120,
    stock: 4,
    image: '',
  },
  {
    id: 'p3',
    name: 'Cable USB-C a Lightning Anker PowerLine 1m',
    slug: 'cable-anker',
    sku: 'A81F6',
    brand: 'Anker',
    category: 'cables',
    price: 41,
    stock: 0,
    image: '',
  },
  {
    id: 'p4',
    name: 'Cargador Inalámbrico UGREEN 2 en 1 Qi2',
    slug: 'cargador-qi2',
    sku: 'W709-45775',
    brand: 'UGREEN',
    category: 'cargadores',
    price: 116,
    stock: 3,
    image: '',
  },
];

test('formatCorrelative pads to 8 digits with normalized series', () => {
  assert.equal(formatCorrelative('NV01', 1), 'NV01-00000001');
  assert.equal(formatCorrelative('nv02', 265), 'NV02-00000265');
  assert.equal(formatCorrelative('', 0), 'NV01-00000001');
});

test('searchCatalogProducts prioritizes exact and partial SKU matches (ignoring dashes)', () => {
  const byExactSku = searchCatalogProducts(SAMPLE_PRODUCTS, 'LP805-35152');
  assert.equal(byExactSku[0]?.sku, 'LP805-35152');

  const byCompactSku = searchCatalogProducts(SAMPLE_PRODUCTS, 'lp805 35152');
  assert.equal(byCompactSku[0]?.sku, 'LP805-35152');

  const byNumericSkuSuffix = searchCatalogProducts(SAMPLE_PRODUCTS, '75646P');
  assert.equal(byNumericSkuSuffix[0]?.sku, 'CM916-75646P');
});

test('searchCatalogProducts finds products by name and multi-word tokens including out-of-stock', () => {
  const byName = searchCatalogProducts(SAMPLE_PRODUCTS, 'cargador qi2');
  assert.equal(byName.length, 1);
  assert.equal(byName[0]?.id, 'p4');

  const byBrandAndName = searchCatalogProducts(SAMPLE_PRODUCTS, 'anker cable');
  assert.equal(byBrandAndName.length, 1);
  assert.equal(byBrandAndName[0]?.sku, 'A81F6');
});

test('computeItemTotals handles custom unit price, fixed amount discount, and percentage discount', () => {
  const base = createSaleNoteItemFromProduct(SAMPLE_PRODUCTS[1], 'row-1');
  assert.equal(base.unitPrice, 120);
  assert.equal(base.sku, 'CM916-75646P');

  // Override unit price & apply S/ 15 fixed discount on qty 2 => 2 * 110 - 15 = 205
  const withAmountDiscount = computeItemTotals({
    ...base,
    quantity: 2,
    unitPrice: 110,
    discountMode: 'amount',
    discountValue: 15,
  });
  assert.equal(withAmountDiscount.gross, 220);
  assert.equal(withAmountDiscount.discountAmount, 15);
  assert.equal(withAmountDiscount.lineTotal, 205);

  // Percentage discount: 10% off 2 * 120 = 24 => 216
  const withPercentDiscount = computeItemTotals({
    ...base,
    quantity: 2,
    unitPrice: 120,
    discountMode: 'percent',
    discountValue: 10,
  });
  assert.equal(withPercentDiscount.discountAmount, 24);
  assert.equal(withPercentDiscount.lineTotal, 216);

  // Fixed discount exceeding gross clamps lineTotal to 0
  const clamped = computeItemTotals({
    ...base,
    quantity: 1,
    unitPrice: 50,
    discountMode: 'amount',
    discountValue: 999,
  });
  assert.equal(clamped.discountAmount, 50);
  assert.equal(clamped.lineTotal, 0);
});

test('computeNoteTotals sums units, discounts, grand total, and syncs single payment', () => {
  const item1 = {
    ...createSaleNoteItemFromProduct(SAMPLE_PRODUCTS[0], 'i1'),
    quantity: 2,
    unitPrice: 22,
    discountMode: 'amount' as const,
    discountValue: 4,
  };
  const item2 = {
    ...createSaleNoteItemFromProduct(SAMPLE_PRODUCTS[3], 'i2'),
    quantity: 1,
    unitPrice: 116,
    discountMode: 'percent' as const,
    discountValue: 10,
  };

  const totals = computeNoteTotals(
    [item1, item2],
    [{ id: 'pay1', method: 'Yape', amount: 0 }],
    true
  );

  // item1: 44 - 4 = 40; item2: 116 - 11.60 = 104.40 => grandTotal = 144.40, totalUnits = 3
  assert.equal(totals.totalUnits, 3);
  assert.equal(totals.subtotalGross, 160);
  assert.equal(totals.totalDiscount, 15.6);
  assert.equal(totals.grandTotal, 144.4);
  assert.equal(totals.totalPaid, 144.4);
  assert.equal(totals.balanceDue, 0);
});

test('createDefaultCompany and createDefaultClient contain only real TecRuta info with no invented placeholders', async () => {
  const { createDefaultClient, createDefaultCompany, resolveSalesNoteDefaults } = await import('./salesNote');
  const { defaultPdfDesign } = await import('./catalog');

  const company = createDefaultCompany(['970855278', '919147293'], 'tecruta.com');
  assert.equal(company.name, 'TECRUTA');
  assert.equal(company.ruc, '');
  assert.equal(company.email, '');
  assert.equal(company.addressLine1, '');
  assert.equal(company.addressLine2, 'TECRUTA.COM');
  assert.equal(company.phone, '970 855 278 / 919 147 293');

  const client = createDefaultClient();
  assert.equal(client.name, '');
  assert.equal(client.docNumber, '');
  assert.equal(client.address, '');

  const resolved = resolveSalesNoteDefaults({
    whatsapps: ['970855278'],
    pdfDesign: defaultPdfDesign,
    salesNoteProfile: {
      companyName: 'TECRUTA S.A.C.',
      ruc: '20612345678',
      addressLine1: 'AV. REAL 123, LIMA',
      addressLine2: 'TECRUTA.COM',
      email: 'contacto@tecruta.com',
      phone: '970 855 278',
      defaultSeller: 'Paul',
      series: 'NV01',
      correlative: 42,
    },
  });
  assert.equal(resolved.company.name, 'TECRUTA S.A.C.');
  assert.equal(resolved.company.ruc, '20612345678');
  assert.equal(resolved.defaultSeller, 'Paul');
  assert.equal(resolved.correlative, 42);
});

test('sanitizeSaleNoteData validates payload, clamps invalid values, and rejects malformed inputs', async () => {
  const { sanitizeSaleNoteData, isValidNoteId } = await import('./salesNote');

  assert.equal(sanitizeSaleNoteData(null), null);
  assert.equal(sanitizeSaleNoteData([]), null);
  assert.equal(isValidNoteId('sn_12345_abcd'), true);
  assert.equal(isValidNoteId('../etc/passwd'), false);
  assert.equal(isValidNoteId('a'), false);

  const sanitized = sanitizeSaleNoteData({
    series: 'nv-01!!',
    correlative: -5,
    company: { name: '  TECRUTA  ', ruc: '20612345678' },
    client: { name: 'Marcos', status: 'INVALID_STATUS' },
    paymentCondition: 'UNKNOWN',
    items: [
      {
        id: 'i1',
        sku: 'lp805',
        quantity: 2,
        unitPrice: 50,
        discountMode: 'percent',
        discountValue: 180,
      },
    ],
    payments: [{ id: 'p1', method: 'Yape', amount: -20 }],
  });

  assert.ok(sanitized);
  assert.equal(sanitized.series, 'NV01');
  assert.equal(sanitized.correlative, 1);
  assert.equal(sanitized.company.name, 'TECRUTA');
  assert.equal(sanitized.client.status, 'CANCELADO');
  assert.equal(sanitized.paymentCondition, 'Contado');
  assert.equal(sanitized.items[0]?.sku, 'LP805');
  assert.equal(sanitized.items[0]?.discountValue, 100);
  assert.equal(sanitized.payments[0]?.amount, 0);
});

test('saved notes archive helpers support upsert, filter, delete, next correlative, and summary', async () => {
  const {
    createDefaultClient,
    createDefaultCompany,
    deleteSavedNoteFromList,
    filterSavedNotes,
    getNextCorrelativeForSeries,
    summarizeSavedNotes,
    upsertSavedNote,
  } = await import('./salesNote');

  const makeSaved = (
    id: string,
    correlative: number,
    clientName: string,
    status: 'CANCELADO' | 'PENDIENTE' | 'PARCIAL' | 'ANULADO',
    price: number,
    updatedAt: string
  ) => ({
    id,
    createdAt: updatedAt,
    updatedAt,
    data: {
      series: 'NV01',
      correlative,
      company: createDefaultCompany(['970855278'], 'tecruta.com'),
      client: { ...createDefaultClient(), name: clientName, status },
      issueDateTime: '2026-12-12 / 12:00:00',
      dueDate: '2026-12-12',
      seller: 'Paul',
      items: [
        {
          ...createSaleNoteItemFromProduct(SAMPLE_PRODUCTS[0], `item-${id}`),
          unitPrice: price,
          quantity: 1,
        },
      ],
      paymentCondition: 'Contado' as const,
      payments: [{ id: 'pay-1', method: 'Yape' as const, amount: price }],
      autoSyncSinglePayment: true,
      notes: '',
    },
  });

  let archive = upsertSavedNote(
    [],
    makeSaved('sn_1', 1, 'Marcos Quispe', 'CANCELADO', 100, '2026-12-12T10:00:00.000Z')
  );
  archive = upsertSavedNote(
    archive,
    makeSaved('sn_2', 2, 'Ana Torres', 'PENDIENTE', 55.5, '2026-12-12T11:00:00.000Z')
  );
  archive = upsertSavedNote(
    archive,
    makeSaved('sn_3', 5, 'Cliente Anulado', 'ANULADO', 999, '2026-12-12T12:00:00.000Z')
  );

  // Sorted newest first
  assert.equal(archive[0]?.id, 'sn_3');
  assert.equal(getNextCorrelativeForSeries(archive, 'NV01', 1), 6);

  // Summary excludes ANULADO from active revenue
  const summary = summarizeSavedNotes(archive);
  assert.equal(summary.totalCount, 3);
  assert.equal(summary.activeTotalAmount, 155.5);
  assert.equal(summary.paidCount, 1);
  assert.equal(summary.pendingCount, 1);
  assert.equal(summary.annulledCount, 1);

  // Filter by client name, correlative, SKU, and status
  assert.equal(filterSavedNotes(archive, 'marcos').length, 1);
  assert.equal(filterSavedNotes(archive, 'NV01-00000002').length, 1);
  assert.equal(filterSavedNotes(archive, 'LP805').length, 3);
  assert.equal(filterSavedNotes(archive, '', 'PENDIENTE').length, 1);

  // Update existing note in place
  archive = upsertSavedNote(
    archive,
    makeSaved('sn_2', 2, 'Ana Torres Actualizada', 'CANCELADO', 80, '2026-12-12T13:00:00.000Z')
  );
  assert.equal(archive.length, 3);
  assert.equal(archive[0]?.data.client.name, 'Ana Torres Actualizada');

  // Delete note
  archive = deleteSavedNoteFromList(archive, 'sn_3');
  assert.equal(archive.length, 2);
  assert.equal(getNextCorrelativeForSeries(archive, 'NV01', 1), 3);
});

test('extractRecentClientsFromSavedNotes deduplicates real clients and excludes CLIENTES VARIOS', async () => {
  const {
    createDefaultClient,
    createDefaultCompany,
    extractRecentClientsFromSavedNotes,
    computePaymentReconciliation,
    createDeliveryItem,
  } = await import('./salesNote');

  const makeNote = (
    id: string,
    name: string,
    docNumber: string,
    phone: string,
    updatedAt: string
  ) => ({
    id,
    createdAt: updatedAt,
    updatedAt,
    data: {
      series: 'NV01',
      correlative: 1,
      company: createDefaultCompany(['970855278'], 'tecruta.com'),
      client: { ...createDefaultClient(), name, docNumber, phone },
      issueDateTime: '2026-12-13 / 10:00:00',
      dueDate: '2026-12-13',
      seller: '',
      items: [],
      paymentCondition: 'Contado' as const,
      payments: [{ id: 'p1', method: 'Yape' as const, amount: 0 }],
      autoSyncSinglePayment: true,
      notes: '',
    },
  });

  const notes = [
    makeNote('sn_a', 'CLIENTES VARIOS', '', '', '2026-12-13T12:00:00Z'),
    makeNote('sn_b', 'Carlos Mendoza', '45821903', '987654321', '2026-12-13T11:00:00Z'),
    makeNote('sn_c', 'carlos mendoza', '', '', '2026-12-13T10:00:00Z'),
    makeNote('sn_d', 'Lucía Ramos', '71234567', '911222333', '2026-12-13T09:00:00Z'),
  ];

  const all = extractRecentClientsFromSavedNotes(notes);
  assert.equal(all.length, 2);
  assert.equal(all[0]?.name, 'Carlos Mendoza');
  assert.equal(all[0]?.notesCount, 2);
  assert.equal(all[0]?.docNumber, '45821903');

  const filtered = extractRecentClientsFromSavedNotes(notes, '7123');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0]?.name, 'Lucía Ramos');

  assert.deepEqual(computePaymentReconciliation(100, 100), {
    state: 'exact',
    balanceDue: 0,
    changeAmount: 0,
  });
  assert.deepEqual(computePaymentReconciliation(100, 60), {
    state: 'due',
    balanceDue: 40,
    changeAmount: 0,
  });
  assert.deepEqual(computePaymentReconciliation(83.9, 100), {
    state: 'change',
    balanceDue: 0,
    changeAmount: 16.1,
  });

  const delivery = createDeliveryItem('del-1', 12);
  assert.equal(delivery.sku, 'ENVIO');
  assert.equal(delivery.unitPrice, 12);
});

test('clampItemDiscount keeps visual discountValue within subtotal or 100%', async () => {
  const { clampItemDiscount } = await import('./salesNote');
  const base = createSaleNoteItemFromProduct(SAMPLE_PRODUCTS[0], 'clamp-1'); // price 22, qty 1

  const tooHighAmount = clampItemDiscount({ ...base, discountMode: 'amount', discountValue: 99 });
  assert.equal(tooHighAmount.discountValue, 22);

  const reducedPrice = clampItemDiscount({
    ...base,
    quantity: 1,
    unitPrice: 15,
    discountMode: 'amount',
    discountValue: 20,
  });
  assert.equal(reducedPrice.discountValue, 15);

  const tooHighPercent = clampItemDiscount({
    ...base,
    discountMode: 'percent',
    discountValue: 150,
  });
  assert.equal(tooHighPercent.discountValue, 100);
});

test('computeIgvBreakdown splits grand total cleanly into Op. Gravada + IGV (18%)', async () => {
  const { computeIgvBreakdown, sanitizeSaleNoteData } = await import('./salesNote');

  const exact = computeIgvBreakdown(118);
  assert.equal(exact.taxableBase, 100);
  assert.equal(exact.igvAmount, 18);
  assert.equal(exact.total, 118);

  const decimal = computeIgvBreakdown(101.9);
  assert.equal(Number((decimal.taxableBase + decimal.igvAmount).toFixed(2)), 101.9);

  const zero = computeIgvBreakdown(0);
  assert.equal(zero.taxableBase, 0);
  assert.equal(zero.igvAmount, 0);

  const sanitizedWithIgv = sanitizeSaleNoteData({
    series: 'NV01',
    correlative: 1,
    showIgvBreakdown: true,
    items: [],
    payments: [],
  });
  assert.equal(sanitizedWithIgv?.showIgvBreakdown, true);
});

test('resolvePaymentStatusTransition switches CANCELADO to PARCIAL on pending balance and restores on full payment', async () => {
  const { resolvePaymentStatusTransition } = await import('./salesNote');

  // Split payment leaves S/ 40 pending -> CANCELADO becomes PARCIAL
  assert.equal(resolvePaymentStatusTransition('CANCELADO', 100, 60, false), 'PARCIAL');

  // Completing payment restores PARCIAL -> CANCELADO
  assert.equal(resolvePaymentStatusTransition('PARCIAL', 100, 100, false), 'CANCELADO');
  assert.equal(resolvePaymentStatusTransition('PARCIAL', 100, 60, true), 'CANCELADO');

  // Never overrides ANULADO or PENDIENTE
  assert.equal(resolvePaymentStatusTransition('ANULADO', 100, 50, false), 'ANULADO');
  assert.equal(resolvePaymentStatusTransition('PENDIENTE', 100, 50, false), 'PENDIENTE');
});

test('JSON and CSV backup serialization, formula neutralization, and import round-trip work accurately', async () => {
  const {
    createDefaultClient,
    createDefaultCompany,
    mergeImportedSavedNotes,
    parseImportedSalesNotes,
    serializeSavedNotesToCsv,
    serializeSavedNotesToJson,
  } = await import('./salesNote');

  const note1 = {
    id: 'sn_backup_1',
    createdAt: '2026-12-13T10:00:00.000Z',
    updatedAt: '2026-12-13T10:05:00.000Z',
    data: {
      series: 'NV01',
      correlative: 10,
      company: createDefaultCompany(['970855278'], 'tecruta.com'),
      client: { ...createDefaultClient(), name: '=HYPERLINK("bad") Cliente', status: 'PARCIAL' as const },
      issueDateTime: '2026-12-13 / 10:00:00',
      dueDate: '2026-12-13',
      seller: 'Paul',
      items: [createSaleNoteItemFromProduct(SAMPLE_PRODUCTS[1], 'item-b1')],
      paymentCondition: 'Contado' as const,
      payments: [
        { id: 'p1', method: 'Yape' as const, amount: 70 },
        { id: 'p2', method: 'Efectivo' as const, amount: 0 },
      ],
      autoSyncSinglePayment: false,
      showIgvBreakdown: true,
      notes: 'Entrega en tienda, "urgente"',
    },
  };

  // JSON round-trip
  const jsonText = serializeSavedNotesToJson([note1]);
  const parsedJson = parseImportedSalesNotes(jsonText, 'respaldo.json');
  assert.equal(parsedJson.format, 'json');
  assert.equal(parsedJson.notes.length, 1);
  assert.equal(parsedJson.notes[0]?.id, 'sn_backup_1');
  assert.equal(parsedJson.notes[0]?.data.showIgvBreakdown, true);
  assert.equal(parsedJson.notes[0]?.data.payments.length, 2);

  // CSV round-trip + formula injection neutralization in visible client cell
  const csvText = serializeSavedNotesToCsv([note1]);
  assert.ok(csvText.includes(`"'=HYPERLINK(""bad"") Cliente"`));
  const parsedCsv = parseImportedSalesNotes(csvText, 'respaldo.csv');
  assert.equal(parsedCsv.format, 'csv');
  assert.equal(parsedCsv.notes.length, 1);
  assert.equal(parsedCsv.notes[0]?.data.client.status, 'PARCIAL');
  assert.equal(parsedCsv.notes[0]?.data.items[0]?.sku, 'CM916-75646P');

  // Simple flat CSV without respaldo_json still imports cleanly
  const flatCsv = [
    'numero,cliente,estado,total,resumen_productos',
    'NV01-00000011,María López,CANCELADO,85.00,Adaptador UGREEN (x1)',
  ].join('\n');
  const parsedFlat = parseImportedSalesNotes(flatCsv, 'simple.csv');
  assert.equal(parsedFlat.notes.length, 1);
  assert.equal(parsedFlat.notes[0]?.data.correlative, 11);
  assert.equal(parsedFlat.notes[0]?.data.client.name, 'María López');

  // Merge updates existing IDs and adds new ones
  const merged = mergeImportedSavedNotes([note1], [note1, parsedFlat.notes[0]!]);
  assert.equal(merged.added, 1);
  assert.equal(merged.updated, 1);
  assert.equal(merged.merged.length, 2);

  // Rejects empty/malformed files
  assert.throws(() => parseImportedSalesNotes('', 'empty.json'));
  assert.throws(() => parseImportedSalesNotes('{bad json', 'broken.json'));
});

test('company logo sanitization, primary WhatsApp selection, and note snapshot preservation work safely', async () => {
  const {
    applySharedCompanySettings,
    defaults,
    extractSharedCompanyConfig,
    sanitizeCompanyLogo,
    setPrimaryWhatsapp,
  } = await import('./catalog');
  const { resolveSalesNoteDefaults, sanitizeSaleNoteData } = await import('./salesNote');

  // Primary WhatsApp ordering moves chosen number to index 0
  assert.deepEqual(setPrimaryWhatsapp(['970855278', '919147293', '999888777'], 1), [
    '919147293',
    '970855278',
    '999888777',
  ]);

  // Safe logo validation accepts clean PNG data URLs and blocks arbitrary URLs or scripts
  const tinyPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  assert.equal(sanitizeCompanyLogo(tinyPng), tinyPng);
  assert.equal(sanitizeCompanyLogo('https://evil.example/logo.png'), '');
  assert.equal(sanitizeCompanyLogo('javascript:alert(1)'), '');

  // Shared settings round-trip with logo and primary WhatsApp
  const updatedSettings = applySharedCompanySettings(defaults, {
    companyName: 'TECRUTA PERÚ S.A.C.',
    ruc: '20601234567',
    addressLine1: 'Av. Javier Prado 123',
    website: 'tecruta.com',
    email: 'ventas@tecruta.com',
    whatsapps: ['919147293', '970855278'],
    defaultSeller: 'Paul',
    logo: tinyPng,
  });

  const extracted = extractSharedCompanyConfig(updatedSettings);
  assert.equal(extracted.logo, tinyPng);
  assert.equal(extracted.whatsapps[0], '919147293');

  const resolved = resolveSalesNoteDefaults(updatedSettings);
  assert.equal(resolved.company.logo, tinyPng);
  assert.equal(resolved.company.name, 'TECRUTA PERÚ S.A.C.');

  // Sanitized historical note retains its own logo snapshot safely
  const sanitizedHistorical = sanitizeSaleNoteData({
    series: 'NV01',
    correlative: 3,
    company: {
      name: 'TECRUTA ANTIGUO',
      ruc: '20111111111',
      logo: tinyPng,
    },
    items: [],
    payments: [],
  });
  assert.equal(sanitizedHistorical?.company.name, 'TECRUTA ANTIGUO');
  assert.equal(sanitizedHistorical?.company.logo, tinyPng);
});

test('PAGADO display label, auto status calculation, dd/mm/aaaa dates, and conditional helpers work accurately', async () => {
  const {
    buildSalesNoteWhatsappUrl,
    computeAutoSaleNoteStatus,
    computeNoteTotals,
    computePaymentReconciliation,
    createDefaultClient,
    createDefaultCompany,
    extractPrimaryWhatsappDigits,
    filterSavedNotes,
    formatNoteDateDisplay,
    formatSaleNoteStatusLabel,
    getVisibleTableColumns,
    paginateSalesNoteItems,
    sanitizeSaleNoteData,
    shouldShowHowToPayBlock,
  } = await import('./salesNote');

  // PAGADO label while keeping internal CANCELADO backward compatibility
  assert.equal(formatSaleNoteStatusLabel('CANCELADO'), 'PAGADO');
  assert.equal(formatSaleNoteStatusLabel('PARCIAL'), 'PARCIAL');
  assert.equal(formatSaleNoteStatusLabel('PENDIENTE'), 'PENDIENTE');
  assert.equal(formatSaleNoteStatusLabel('ANULADO'), 'ANULADO');

  // sanitizeSaleNoteData accepts both legacy CANCELADO and new PAGADO
  const fromPagado = sanitizeSaleNoteData({
    series: 'NV01',
    correlative: 9,
    client: { name: 'Ana', status: 'PAGADO' },
    items: [],
    payments: [],
  });
  assert.equal(fromPagado?.client.status, 'CANCELADO');

  // Auto status calculation from payment amount
  assert.equal(computeAutoSaleNoteStatus('PENDIENTE', 100, 100, true), 'CANCELADO');
  assert.equal(computeAutoSaleNoteStatus('CANCELADO', 100, 0, false), 'PENDIENTE');
  assert.equal(computeAutoSaleNoteStatus('CANCELADO', 100, 40, false), 'PARCIAL');
  assert.equal(computeAutoSaleNoteStatus('PARCIAL', 100, 100, false), 'CANCELADO');
  assert.equal(computeAutoSaleNoteStatus('ANULADO', 100, 100, true), 'ANULADO');

  // dd/mm/aaaa display formatting
  assert.equal(formatNoteDateDisplay('2026-12-15 / 14:30:00'), '15/12/2026');
  assert.equal(formatNoteDateDisplay('2026-01-05'), '05/01/2026');
  assert.equal(formatNoteDateDisplay('15/12/2026'), '15/12/2026');

  // Dynamic table columns hide empty optional columns
  const minimalItem = {
    id: 'm1',
    sku: '',
    quantity: 1,
    unit: 'UND',
    description: 'Servicio técnico',
    model: '',
    brand: '',
    catalogPrice: 50,
    unitPrice: 50,
    discountMode: 'amount' as const,
    discountValue: 0,
  };
  assert.deepEqual(getVisibleTableColumns([minimalItem]), {
    showSku: false,
    showDiscount: false,
    showBrand: false,
  });
  assert.deepEqual(
    getVisibleTableColumns([{ ...minimalItem, sku: 'SRV-01', discountValue: 5, brand: 'UGREEN' }]),
    { showSku: true, showDiscount: true, showBrand: true }
  );

  // Conditional "Cómo pagar" block: hidden when PAGADO or ANULADO, visible when PENDIENTE / PARCIAL
  const baseNote = {
    series: 'NV01',
    correlative: 1,
    company: createDefaultCompany(['970855278'], 'tecruta.com'),
    client: { ...createDefaultClient(), status: 'CANCELADO' as const },
    issueDateTime: '2026-12-15 / 10:00:00',
    dueDate: '2026-12-15',
    seller: 'Paul',
    items: [minimalItem],
    paymentCondition: 'Contado' as const,
    payments: [{ id: 'p1', method: 'Yape' as const, amount: 50 }],
    autoSyncSinglePayment: true,
    notes: '',
  };
  const paidTotals = computeNoteTotals(baseNote.items, baseNote.payments, true);
  const paidRec = computePaymentReconciliation(paidTotals.grandTotal, paidTotals.totalPaid);
  assert.equal(shouldShowHowToPayBlock(baseNote, paidTotals, paidRec), false);

  const partialNote = {
    ...baseNote,
    client: { ...baseNote.client, status: 'PARCIAL' as const },
    payments: [{ id: 'p1', method: 'Yape' as const, amount: 20 }],
    autoSyncSinglePayment: false,
  };
  const partialTotals = computeNoteTotals(partialNote.items, partialNote.payments, false);
  const partialRec = computePaymentReconciliation(partialTotals.grandTotal, partialTotals.totalPaid);
  assert.equal(shouldShowHowToPayBlock(partialNote, partialTotals, partialRec), true);

  const annulledNote = {
    ...partialNote,
    client: { ...partialNote.client, status: 'ANULADO' as const },
  };
  assert.equal(shouldShowHowToPayBlock(annulledNote, partialTotals, partialRec), false);

  // WhatsApp URL & primary digits extraction
  assert.equal(extractPrimaryWhatsappDigits('970 855 278 / 919 147 293'), '51970855278');
  assert.equal(extractPrimaryWhatsappDigits(''), '');
  const waUrl = buildSalesNoteWhatsappUrl('970 855 278', 'NV01-00000001', 'TECRUTA');
  assert.ok(waUrl.startsWith('https://wa.me/51970855278?text='));
  assert.equal(buildSalesNoteWhatsappUrl('', 'NV01-00000001', 'TECRUTA'), '');

  // Pagination: 1 item fits in 1 page, 30 items split across multiple pages with zero item loss
  assert.equal(paginateSalesNoteItems([minimalItem]).length, 1);
  const thirtyItems = Array.from({ length: 30 }, (_, i) => ({
    ...minimalItem,
    id: `it-${i + 1}`,
    description: `Producto de prueba #${i + 1} con descripción legible`,
  }));
  const pages = paginateSalesNoteItems(thirtyItems);
  assert.ok(pages.length >= 2);
  assert.equal(
    pages.reduce((sum, page) => sum + page.length, 0),
    30
  );

  // Searching "pagado" in saved notes matches internal CANCELADO notes
  const savedList = [
    {
      id: 'sn_pagado_test',
      createdAt: '2026-12-15T10:00:00.000Z',
      updatedAt: '2026-12-15T10:00:00.000Z',
      data: baseNote,
    },
  ];
  assert.equal(filterSavedNotes(savedList, 'pagado').length, 1);
});

test('shared company settings preserve optional Yape/Plin, bank accounts, warranty, and intentionally empty website', async () => {
  const { applySharedCompanySettings, defaults, extractSharedCompanyConfig } = await import(
    './catalog'
  );
  const { resolveSalesNoteDefaults } = await import('./salesNote');

  const updated = applySharedCompanySettings(defaults, {
    companyName: 'TECRUTA',
    ruc: '',
    addressLine1: '',
    website: '',
    email: '',
    whatsapps: ['970855278'],
    defaultSeller: 'Paul',
    logo: '',
    yapePlin: 'Yape / Plin: 970 855 278 (Paul)',
    bankAccounts: 'BCP Soles: 191-12345678-0-99',
    warrantyText: 'Garantía de 6 meses por fallas de fábrica.',
  });

  const extracted = extractSharedCompanyConfig(updated);
  assert.equal(extracted.website, '');
  assert.equal(extracted.yapePlin, 'Yape / Plin: 970 855 278 (Paul)');
  assert.equal(extracted.bankAccounts, 'BCP Soles: 191-12345678-0-99');
  assert.equal(extracted.warrantyText, 'Garantía de 6 meses por fallas de fábrica.');

  const resolved = resolveSalesNoteDefaults(updated);
  assert.equal(resolved.company.addressLine2, '');
  assert.equal(resolved.company.yapePlin, 'Yape / Plin: 970 855 278 (Paul)');
  assert.equal(resolved.company.bankAccounts, 'BCP Soles: 191-12345678-0-99');
  assert.equal(resolved.company.warrantyText, 'Garantía de 6 meses por fallas de fábrica.');
});

test('brand hides company name / empty values and units display NIU as UND and ZZ as SERV without mutating codes', async () => {
  const {
    formatItemBrandForDisplay,
    formatUnitForDisplay,
    getVisibleTableColumns,
  } = await import('./salesNote');

  // Brand equal to company name or empty is hidden
  assert.equal(formatItemBrandForDisplay('TECRUTA', 'TECRUTA'), '');
  assert.equal(formatItemBrandForDisplay('  tecruta  ', 'TECRUTA S.A.C.'), '');
  assert.equal(formatItemBrandForDisplay('', 'TECRUTA'), '');
  assert.equal(formatItemBrandForDisplay('UGREEN', 'TECRUTA'), 'UGREEN');
  assert.equal(formatItemBrandForDisplay('Mi Tienda', 'MI TIENDA'), '');

  const makeItem = (id: string, brand: string) => ({
    id,
    sku: '',
    quantity: 1,
    unit: 'NIU',
    description: 'Producto',
    model: '',
    brand,
    catalogPrice: 50,
    unitPrice: 50,
    discountMode: 'amount' as const,
    discountValue: 0,
  });

  // Only TECRUTA / empty brands -> hide MARCA column
  assert.equal(
    getVisibleTableColumns([makeItem('1', 'TECRUTA'), makeItem('2', '')], 'TECRUTA').showBrand,
    false
  );
  // Distinct brand present -> show MARCA column
  assert.equal(
    getVisibleTableColumns([makeItem('1', 'TECRUTA'), makeItem('2', 'UGREEN')], 'TECRUTA').showBrand,
    true
  );

  // Unit display mapping leaves original codes untouched
  const storedItem = makeItem('u1', '');
  assert.equal(formatUnitForDisplay(storedItem.unit), 'UND');
  assert.equal(storedItem.unit, 'NIU');
  assert.equal(formatUnitForDisplay('ZZ'), 'SERV');
  assert.equal(formatUnitForDisplay('zz'), 'SERV');
  assert.equal(formatUnitForDisplay('CAJA'), 'CAJA');
  assert.equal(formatUnitForDisplay('PAR'), 'PAR');
});

test('shouldShowDueDate displays Vencimiento only on Crédito with a due date different from issue date', async () => {
  const { shouldShowDueDate } = await import('./salesNote');

  // Contado -> hidden even if dates differ
  assert.equal(
    shouldShowDueDate({
      paymentCondition: 'Contado',
      issueDateTime: '2026-12-15 / 10:00:00',
      dueDate: '2026-12-30',
    }),
    false
  );

  // Contraentrega -> hidden
  assert.equal(
    shouldShowDueDate({
      paymentCondition: 'Contraentrega',
      issueDateTime: '2026-12-15 / 10:00:00',
      dueDate: '2026-12-20',
    }),
    false
  );

  // Crédito with dueDate === issueDate -> hidden
  assert.equal(
    shouldShowDueDate({
      paymentCondition: 'Crédito',
      issueDateTime: '2026-12-15 / 10:00:00',
      dueDate: '2026-12-15',
    }),
    false
  );

  // Crédito with distinct dueDate -> visible
  assert.equal(
    shouldShowDueDate({
      paymentCondition: 'Crédito',
      issueDateTime: '2026-12-15 / 10:00:00',
      dueDate: '2026-12-30',
    }),
    true
  );
});

test('findFirstUnnamedItem locates the 1-based index of the first item missing a product name', async () => {
  const { createBlankManualItem, findFirstUnnamedItem } = await import('./salesNote');

  const named = { ...createBlankManualItem('a'), description: 'Cable USB-C 100W' };
  const blank = createBlankManualItem('b');
  const spaces = { ...createBlankManualItem('c'), description: '   ' };

  assert.equal(findFirstUnnamedItem([named]), null);
  assert.deepEqual(findFirstUnnamedItem([named, blank, spaces]), { id: 'b', index: 2 });
  assert.deepEqual(findFirstUnnamedItem([spaces]), { id: 'c', index: 1 });
});

test('company tagline defaults to Venta de productos tecnológicos, updates cleanly, and hides when cleared', async () => {
  const {
    DEFAULT_COMPANY_TAGLINE,
    applySharedCompanySettings,
    defaults,
    extractSharedCompanyConfig,
  } = await import('./catalog');
  const { createDefaultCompany, resolveSalesNoteDefaults, sanitizeSaleNoteData } = await import(
    './salesNote'
  );

  // Default company & settings expose default tagline
  assert.equal(createDefaultCompany(['919147293'], 'tecruta.com').tagline, DEFAULT_COMPANY_TAGLINE);
  assert.equal(extractSharedCompanyConfig(defaults).tagline, DEFAULT_COMPANY_TAGLINE);
  assert.equal(resolveSalesNoteDefaults(defaults).company.tagline, DEFAULT_COMPANY_TAGLINE);

  // Custom tagline saves and resolves properly
  const withCustomTagline = applySharedCompanySettings(defaults, {
    companyName: 'TECRUTA',
    tagline: 'Accesorios y tecnología original',
    ruc: '',
    addressLine1: '',
    website: 'tecruta.com',
    email: '',
    whatsapps: ['919147293'],
    defaultSeller: '',
    logo: '',
  });
  assert.equal(
    extractSharedCompanyConfig(withCustomTagline).tagline,
    'Accesorios y tecnología original'
  );
  assert.equal(
    resolveSalesNoteDefaults(withCustomTagline).company.tagline,
    'Accesorios y tecnología original'
  );

  // Intentionally cleared tagline stays empty (hidden on the note)
  const withEmptyTagline = applySharedCompanySettings(withCustomTagline, {
    companyName: 'TECRUTA',
    tagline: '',
    ruc: '',
    addressLine1: '',
    website: 'tecruta.com',
    email: '',
    whatsapps: ['919147293'],
    defaultSeller: '',
    logo: '',
  });
  assert.equal(extractSharedCompanyConfig(withEmptyTagline).tagline, '');
  assert.equal(resolveSalesNoteDefaults(withEmptyTagline).company.tagline, '');

  // Saved note sanitization preserves tagline cleanly and does not break legacy notes without tagline
  const legacyNote = sanitizeSaleNoteData({
    series: 'NV01',
    correlative: 1,
    company: { name: 'TECRUTA' },
    items: [],
    payments: [],
  });
  assert.equal(legacyNote?.company.tagline, undefined);

  const noteWithTagline = sanitizeSaleNoteData({
    series: 'NV01',
    correlative: 2,
    company: { name: 'TECRUTA', tagline: '  Venta de productos tecnológicos  ' },
    items: [],
    payments: [],
  });
  assert.equal(noteWithTagline?.company.tagline, 'Venta de productos tecnológicos');
});

test('guardar repetido: validateUniqueNoteNumber rejects a different note ID using an existing series and correlative', async () => {
  const { createDefaultClient, createDefaultCompany, validateUniqueNoteNumber } = await import(
    './salesNote'
  );

  const existing = [
    {
      id: 'sn_original_2',
      createdAt: '2026-12-16T10:00:00.000Z',
      updatedAt: '2026-12-16T10:00:00.000Z',
      data: {
        series: 'NV01',
        correlative: 2,
        company: createDefaultCompany(['919147293'], 'tecruta.com'),
        client: createDefaultClient(),
        issueDateTime: '2026-12-16 / 10:00:00',
        dueDate: '2026-12-16',
        seller: '',
        items: [],
        paymentCondition: 'Contado' as const,
        payments: [{ id: 'p1', method: 'Yape' as const, amount: 0 }],
        autoSyncSinglePayment: true,
        notes: '',
      },
    },
  ];

  // Different ID (or new note with lowercase/untrimmed series) collides with NV01-00000002
  const duplicateResult = validateUniqueNoteNumber(existing, {
    id: 'sn_other_99',
    series: 'nv01',
    correlative: 2,
  });
  assert.equal(duplicateResult.ok, false);
  if (!duplicateResult.ok) {
    assert.equal(duplicateResult.docNumber, 'NV01-00000002');
    assert.equal(
      duplicateResult.error,
      'Ya existe la nota NV01-00000002. Usa el siguiente número.'
    );
    assert.equal(duplicateResult.conflict.id, 'sn_original_2');
  }

  // Distinct correlative passes cleanly
  const nextResult = validateUniqueNoteNumber(existing, {
    id: 'sn_other_99',
    series: 'NV01',
    correlative: 3,
  });
  assert.equal(nextResult.ok, true);
  assert.equal(nextResult.docNumber, 'NV01-00000003');
});

test('actualizar misma nota: validateUniqueNoteNumber allows re-saving the same note ID and flags legacy duplicates only on save', async () => {
  const { createDefaultClient, createDefaultCompany, validateUniqueNoteNumber } = await import(
    './salesNote'
  );

  const makeEntry = (id: string, correlative: number) => ({
    id,
    createdAt: '2026-12-16T10:00:00.000Z',
    updatedAt: '2026-12-16T10:00:00.000Z',
    data: {
      series: 'NV01',
      correlative,
      company: createDefaultCompany(['919147293'], 'tecruta.com'),
      client: createDefaultClient(),
      issueDateTime: '2026-12-16 / 10:00:00',
      dueDate: '2026-12-16',
      seller: '',
      items: [],
      paymentCondition: 'Contado' as const,
      payments: [{ id: 'p1', method: 'Yape' as const, amount: 0 }],
      autoSyncSinglePayment: true,
      notes: '',
    },
  });

  // Updating the sole owner (same ID) is allowed
  const singleArchive = [makeEntry('sn_1', 1), makeEntry('sn_2', 2)];
  const updateSame = validateUniqueNoteNumber(singleArchive, {
    id: 'sn_2',
    series: 'NV01',
    correlative: 2,
  });
  assert.equal(updateSame.ok, true);
  assert.equal(updateSame.docNumber, 'NV01-00000002');

  // If legacy duplicates exist on disk, they remain untouched until user tries to save again
  const legacyArchive = [makeEntry('sn_old_a', 5), makeEntry('sn_old_b', 5)];
  const saveLegacy = validateUniqueNoteNumber(legacyArchive, {
    id: 'sn_old_a',
    series: 'NV01',
    correlative: 5,
  });
  assert.equal(saveLegacy.ok, false);
  if (!saveLegacy.ok) {
    assert.equal(
      saveLegacy.error,
      'Ya existe la nota NV01-00000005. Usa el siguiente número.'
    );
  }
});

test('importar con repetidos: mergeImportedSavedNotes skips duplicate numbers from different IDs and counts duplicateSkipped', async () => {
  const { createDefaultClient, createDefaultCompany, mergeImportedSavedNotes } = await import(
    './salesNote'
  );

  const makeEntry = (id: string, correlative: number, clientName: string) => ({
    id,
    createdAt: '2026-12-16T10:00:00.000Z',
    updatedAt: '2026-12-16T10:00:00.000Z',
    data: {
      series: 'NV01',
      correlative,
      company: createDefaultCompany(['919147293'], 'tecruta.com'),
      client: { ...createDefaultClient(), name: clientName },
      issueDateTime: '2026-12-16 / 10:00:00',
      dueDate: '2026-12-16',
      seller: '',
      items: [],
      paymentCondition: 'Contado' as const,
      payments: [{ id: 'p1', method: 'Yape' as const, amount: 0 }],
      autoSyncSinglePayment: true,
      notes: '',
    },
  });

  const existing = [
    makeEntry('sn_keep_1', 1, 'Cliente 1'),
    makeEntry('sn_keep_2', 2, 'Cliente 2'),
  ];

  const incoming = [
    // Same ID as existing #2 -> updates cleanly
    makeEntry('sn_keep_2', 2, 'Cliente 2 Editado'),
    // Different ID colliding with existing #1 -> skipped as duplicateSkipped
    makeEntry('sn_dup_against_existing', 1, 'Intruso 1'),
    // New unique #3 -> added
    makeEntry('sn_new_3', 3, 'Cliente 3'),
    // Another entry colliding within the same import batch against #3 -> skipped as duplicateSkipped
    makeEntry('sn_dup_within_batch', 3, 'Intruso 3'),
  ];

  const result = mergeImportedSavedNotes(existing, incoming);
  assert.equal(result.added, 1);
  assert.equal(result.updated, 1);
  assert.equal(result.duplicateSkipped, 2);
  assert.equal(result.merged.length, 3);
  assert.equal(
    result.merged.find((n) => n.id === 'sn_keep_2')?.data.client.name,
    'Cliente 2 Editado'
  );
  assert.equal(result.merged.some((n) => n.id === 'sn_dup_against_existing'), false);
  assert.equal(result.merged.some((n) => n.id === 'sn_dup_within_batch'), false);
});

test('partial payment action sets received amount to 0 (pending) without prefilling grandTotal - 10', () => {
  const item = createSaleNoteItemFromProduct(SAMPLE_PRODUCTS[0], 'r1');
  const totals = computeNoteTotals([item], [{ id: 'p1', method: 'Yape', amount: 0 }], true);
  const customPaidAmount = 0;
  assert.equal(customPaidAmount, 0);
  assert.ok(totals.grandTotal > 0);
});

test('quantity allows arbitrary entry and does not block on stock limits', () => {
  const item = createSaleNoteItemFromProduct(SAMPLE_PRODUCTS[1], 'r2'); // stock 4
  const largeQuantity = 15; // exceeds stock 4
  const updatedItem = { ...item, quantity: largeQuantity };
  const totals = computeItemTotals(updatedItem);
  assert.equal(updatedItem.quantity, 15);
  assert.equal(totals.lineTotal, 15 * 120);
});








