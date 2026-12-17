import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classify,
  displayBrand,
  cardsFor,
  samePrice,
  mergeApiWithManualProducts,
  formatStockBadgeText,
  pickCoverShowcaseProducts,
  validWhatsapps,
  facts,
  computeAdaptiveSpecMetrics,
  availableBrandsFor,
  filterCardsByScope,
  filterCardsForPicker,
  resolveEffectiveCoverCopy,
  resolveImageExportCards,
  resolveCardDescriptionAndSpecs,
  sanitizeProduct,
  cleanApiSpecifications,
  formatSyncSummaryToast,
  imageSource,
  isUsdCurrency,
  resolveExchangeRate,
  convertCatalogPrice,
  formatCatalogPrice,
  syncFooterCurrencyText,
  parseWhatsappListInput,
  formatWhatsappsAsPhoneLine,
  extractSharedCompanyConfig,
  applySharedCompanySettings,
  computeCatalogMetrics,
  formatCoverCountBadge,
  defaultPdfDesign,
  defaults,
  type Product,
} from './catalog';
import { resolveSalesNoteDefaults } from './salesNote';

const sampleProducts: Product[] = [
  {
    id: 'p1',
    name: 'UGREEN Power Bank 20000mAh 100W',
    slug: 'ugreen-pb-100w',
    sku: 'UG-PB100',
    brand: 'UGREEN',
    category: 'baterias-externas',
    price: 249.9,
    stock: 5,
    image: 'https://example.com/pb.jpg',
  },
  {
    id: 'p2',
    name: 'Cable de carga Borofone BX123 USB-C a Lightning',
    slug: 'borofone-bx123',
    sku: 'BX123',
    brand: 'Hoco',
    category: 'cargadores-y-cables',
    price: 19.9,
    stock: 2,
    image: 'https://example.com/cable.jpg',
  },
];

test('classify assigns accurate TecRuta sections', () => {
  assert.equal(classify(sampleProducts[0]), 'power');
  assert.equal(classify(sampleProducts[1]), 'usb');
  assert.equal(
    classify({ ...sampleProducts[0], customSection: 'audio' }),
    'audio'
  );
});

test('displayBrand normalizes brand names from product title', () => {
  assert.equal(displayBrand(sampleProducts[1]), 'BOROFONE');
  assert.equal(displayBrand(sampleProducts[0]), 'UGREEN');
});

test('cardsFor filters out zero-stock or hidden products and groups families', () => {
  const cards = cardsFor(sampleProducts, { ...defaults, groups: [] });
  assert.equal(cards.length, 2);
  assert.equal(samePrice(cards[0]), true);

  const withHidden = cardsFor(sampleProducts, {
    ...defaults,
    groups: [],
    hiddenIds: ['p1'],
  });
  assert.equal(withHidden.length, 1);
  assert.equal(withHidden[0].id, 'p2');
});

test('mergeApiWithManualProducts preserves manual products and manual edits on API sync', () => {
  const existing: Product[] = [
    {
      ...sampleProducts[0],
      price: 219.0,
      isModified: true,
    },
    {
      id: 'manual-1',
      name: 'Producto Manual Exclusivo TecRuta',
      slug: 'producto-manual-1',
      sku: 'MAN-001',
      brand: 'TecRuta',
      category: 'cargadores',
      price: 89.0,
      stock: 12,
      image: '',
      isManual: true,
    },
  ];

  const incomingFromApi: Product[] = [
    { ...sampleProducts[0], price: 259.0, stock: 8 },
    { ...sampleProducts[1], price: 14.9, stock: 4 },
  ];

  const { merged, summary } = mergeApiWithManualProducts(incomingFromApi, existing);
  assert.equal(merged.length, 3);
  assert.equal(summary.added, 1);
  assert.equal(summary.preservedManual, 2);

  const editedProduct = merged.find((p) => p.id === 'p1');
  assert.equal(editedProduct?.price, 219.0);
  assert.equal(editedProduct?.isModified, true);
});

test('formatStockBadgeText respects branching stock visibility modes', () => {
  assert.equal(
    formatStockBadgeText(6, { showStockCount: false, stockDisplayMode: 'exact_count' }),
    null
  );
  assert.equal(
    formatStockBadgeText(6, { showStockCount: true, stockDisplayMode: 'exact_count' }),
    'EN STOCK (6 unid.)'
  );
  assert.equal(
    formatStockBadgeText(6, { showStockCount: true, stockDisplayMode: 'available_only' }),
    'DISPONIBLE EN STOCK'
  );
  assert.equal(
    formatStockBadgeText(2, { showStockCount: true, stockDisplayMode: 'low_stock_alert' }),
    '¡ÚLTIMAS 2 UNID.!'
  );
});

test('pickCoverShowcaseProducts prioritizes custom cover product IDs then diverse categories', () => {
  const cards = cardsFor(sampleProducts, { ...defaults, groups: [] });
  const picked = pickCoverShowcaseProducts(cards, sampleProducts, ['p2']);
  assert.equal(picked[0].id, 'p2');
  assert.equal(picked.length, 2);
});

test('validWhatsapps filters out empty or blank numbers and supports 1, 2, or more numbers', () => {
  assert.deepEqual(validWhatsapps(['', '919 147 293']), ['919147293']);
  assert.deepEqual(validWhatsapps(['', '   ']), []);
  assert.deepEqual(
    validWhatsapps(['970855278', '919147293', '999888777']),
    ['970855278', '919147293', '999888777']
  );
});

test('facts and computeAdaptiveSpecMetrics keep full specification text without ellipsis truncation and adapt font size', () => {
  const holderProduct: Product = {
    ...sampleProducts[0],
    specifications: [
      { label: 'Tipo de producto', value: 'Soporte flexible para celular y tablet' },
      { label: 'Rotación', value: '360°' },
      { label: 'Compatibilidad', value: 'Celulares y tablets de 3.7 a 10.6 pulgadas' },
      { label: 'Ancho máximo compatible', value: 'Hasta 12 cm' },
      {
        label: 'Sistema de fijación',
        value: 'Clip de sujeción con almohadillas de silicona antirayaduras',
      },
    ],
  };

  const sp5 = facts(holderProduct, 5);
  assert.equal(sp5.length, 5);
  assert.equal(sp5[0].value, 'Soporte flexible para celular y tablet');
  assert.equal(sp5[2].value, 'Celulares y tablets de 3.7 a 10.6 pulgadas');
  assert.equal(
    sp5[4].value,
    'Clip de sujeción con almohadillas de silicona antirayaduras'
  );

  const metrics5 = computeAdaptiveSpecMetrics(sp5, 5, false);
  assert.equal(metrics5.visibleSpecs.length, 5);
  assert.ok(metrics5.fontSizePx < 9.5);
  assert.ok(
    metrics5.visibleSpecs.every((item) => !item.fullText.includes('...') && !item.fullText.includes('…'))
  );
});

test('filterCardsByScope and resolveEffectiveCoverCopy filter by brand, category, and specific products and adapt cover title', () => {
  const allCards = cardsFor(sampleProducts, { ...defaults, groups: [] });
  const brands = availableBrandsFor(allCards);
  assert.equal(brands.length, 2);

  // 1. Brand scope (UGREEN)
  const ugreenCfg = {
    ...defaultPdfDesign,
    scopeMode: 'brand' as const,
    includedBrands: ['UGREEN'],
    autoAdaptTitleByScope: true,
  };
  const ugreenCards = filterCardsByScope(allCards, ugreenCfg);
  assert.equal(ugreenCards.length, 1);
  assert.equal(ugreenCards[0].variants[0].brand, 'UGREEN');
  const ugreenCopy = resolveEffectiveCoverCopy(ugreenCfg, ugreenCards);
  assert.equal(ugreenCopy.line1, 'CATÁLOGO DE');
  assert.equal(ugreenCopy.line2, 'UGREEN');
  assert.equal(ugreenCopy.fileSlug, 'TecRuta-Catalogo-UGREEN.pdf');

  // 2. Category scope (Power banks)
  const catCfg = {
    ...defaultPdfDesign,
    scopeMode: 'category' as const,
    includedSections: ['power'],
    autoAdaptTitleByScope: true,
  };
  const catCards = filterCardsByScope(allCards, catCfg);
  assert.equal(catCards.length, 1);
  const catCopy = resolveEffectiveCoverCopy(catCfg, catCards);
  assert.equal(catCopy.line1, 'CATÁLOGO DE');
  assert.equal(catCopy.line2, 'POWER BANKS');

  // 3. Specific product scope (p2)
  const prodCfg = {
    ...defaultPdfDesign,
    scopeMode: 'products' as const,
    includedProductIds: ['p2'],
    autoAdaptTitleByScope: true,
  };
  const prodCards = filterCardsByScope(allCards, prodCfg);
  assert.equal(prodCards.length, 1);
  assert.equal(prodCards[0].variants[0].id, 'p2');
  const prodCopy = resolveEffectiveCoverCopy(prodCfg, prodCards);
  assert.equal(prodCopy.line1, 'FICHA BOROFONE');
  assert.equal(prodCopy.fileSlug, 'TecRuta-Ficha-BX123.pdf');
});

test('resolveImageExportCards caps at 4 products and resolveCardDescriptionAndSpecs uses compact description only for 2-4 image products and full description otherwise', () => {
  const longDesc =
    'Soporte articulado de aluminio con brazo flexible de 0.9 metros para escritorio o cama. Incluye rotación completa de 360 grados, pinza reforzada con almohadillas de silicona antideslizante y compatibilidad universal con celulares y tablets desde 4 hasta 12.9 pulgadas.';
  const fiveProducts: Product[] = [1, 2, 3, 4, 5].map((n) => ({
    id: `img-p${n}`,
    name: `Producto Especial ${n}`,
    slug: `producto-especial-${n}`,
    sku: `SKU-${n}`,
    brand: 'UGREEN',
    category: 'accesorios',
    price: 49.9 + n,
    stock: 5,
    image: `/img-${n}.jpg`,
    shortDescription: longDesc,
    specifications: [
      { label: 'Material', value: 'Aleación de aluminio aeroespacial' },
      { label: 'Rotación', value: '360 grados con bloqueo firme' },
      { label: 'Compatibilidad', value: 'Celulares y tablets de 4 a 12.9 pulgadas' },
      { label: 'Apertura de base', value: 'Hasta 8 cm de grosor en mesa' },
    ],
  }));

  const cards = cardsFor(fiveProducts, { ...defaults, groups: [], hiddenIds: [] }, false);
  const picked = resolveImageExportCards(cards, cards, [
    'img-p1',
    'img-p2',
    'img-p3',
    'img-p4',
    'img-p5',
  ]);
  assert.equal(picked.length, 4); // Maximum 4 products

  // Single product image or PDF card -> 100% complete description and full specs
  const fullResult = resolveCardDescriptionAndSpecs(picked[0], {
    isMultiProductImage: false,
    specsMaxCount: 4,
  });
  assert.equal(fullResult.isCompactMode, false);
  assert.equal(fullResult.description, longDesc);
  assert.equal(fullResult.specs.length, 4);

  // Multi-product image (2 to 4 products) -> Compact & specific description and max 2 key specs
  const compactResult = resolveCardDescriptionAndSpecs(picked[0], {
    isMultiProductImage: true,
    specsMaxCount: 4,
  });
  assert.equal(compactResult.isCompactMode, true);
  assert.ok(compactResult.description.length < longDesc.length);
  assert.ok(compactResult.description.length <= 115);
  assert.equal(compactResult.specs.length, 2);
});

test('classify, sanitizeGroups, and facts accurately handle real UGREEN products and prevent cross-category or cable-on-charger bugs', () => {
  const starRailPowerBank: Product = {
    id: 'cmvtqfktv002z13cxh1p7fbuo',
    name: 'Batería externa UGREEN Nexode Pro – Edición Honkai: Star Rail',
    slug: 'bateria-externa-ugreen-nexode-pro-honkai',
    sku: 'PB727-75701SR',
    brand: 'UGREEN',
    category: 'cargadores-y-cables',
    price: 167.9,
    stock: 3,
    image: '',
    specifications: [
      { label: 'Marca:', value: 'Ugreen' },
      { label: 'Modelo:', value: 'Nexode Pro - Edición Honkai: Star Rail (75701SR)' },
      { label: 'Tipo de producto:', value: 'Batería externa (Powerbank)' },
      { label: 'Capacidad de batería:', value: '10,000 mAh (Iones de litio)' },
    ],
  };

  const cable100wScreen: Product = {
    id: 'cmugmpshz00b2dq5db8q94m2n',
    name: 'UGREEN 1 M con Carga Rápida PD de 100 W y Pantalla Digital, Cable de Datos de Nylon Entrelazado de USB-C a USB-C',
    slug: 'ugreen-cable-100w-pantalla',
    sku: 'L529-65862',
    brand: 'UGREEN',
    category: 'cargadores-y-cables',
    price: 43.9,
    stock: 5,
    image: '',
    specifications: [
      { label: 'Marca:', value: 'Ugreen' },
      { label: 'Modelo:', value: '65862' },
      { label: 'Tipo de producto:', value: 'Cable USB-C a USB-C' },
      { label: 'Potencia máxima:', value: '100W (PD3.0 / PPS)' },
      { label: 'Longitud:', value: '1 M' },
    ],
  };

  const cableWhite100w: Product = {
    id: 'cmugmpri700avdq5dqk123abc',
    name: 'Ugreen USB-C a USB-C PD Cable de Carga Rápida Trenzado 1M 100W Blanco',
    slug: 'ugreen-cable-blanco-100w',
    sku: 'L502-35220',
    brand: 'UGREEN',
    category: 'cargadores-y-cables',
    price: 38.9,
    stock: 4,
    image: '',
    specifications: [
      { label: 'Marca:', value: 'Ugreen' },
      { label: 'Modelo:', value: '35220' },
      { label: 'Tipo de producto:', value: 'Cable USB-C a USB-C' },
      { label: 'Tipo de producto:', value: 'x100W (20V / 5A)' },
      { label: 'Longitud:', value: '1 M' },
    ],
  };

  const smartFinder: Product = {
    id: 'cmvtqfl99003213cxfinder',
    name: 'UGREEN FineTrack Mini Smart Finder, paquete de 1 unidades (Apple Find My, carga inalámbrica, IP68)',
    slug: 'ugreen-finetrack-mini',
    sku: 'CM918-75118',
    brand: 'UGREEN',
    category: 'localizadores-bluetooth',
    price: 74.9,
    stock: 3,
    image: '',
    specifications: [
      { label: 'Marca:', value: 'Ugreen' },
      { label: 'Tipo de producto:', value: 'Localizador inteligente (Smart Tag)' },
    ],
  };

  const ankerCableRepurposedId: Product = {
    id: 'cmvmygk5w000efxauiwe4j7uu',
    name: 'Cable Anker USB-C a USB-C 60W 180cm Carga Rápida Trenzado Blanco',
    slug: 'cable-anker-322-60w',
    sku: 'A81F6H21',
    brand: 'Anker',
    category: 'cargadores-y-cables',
    price: 34.9,
    stock: 2,
    image: '',
    shortDescription:
      'Cable trenzado USB-C a USB-C Anker 322 de 1.8 m con potencia de 60W, certificación USB-IF, pantalla LED integrada y transferencia de 480 Mbps.',
  };

  const ugreenChargerBlack: Product = {
    id: 'cmugmoua7002idq5dj3z8n38p',
    name: 'Cargador Rápido Ugreen Uno RG 65W GaN con Pantalla Robot Negro',
    slug: 'cargador-ugreen-cd361-negro',
    sku: 'CD361-15570',
    brand: 'UGREEN',
    category: 'cargadores-y-cables',
    price: 110.9,
    stock: 4,
    image: '',
    shortDescription:
      'Cargador rápido de pared Ugreen Uno RG CD361 de 65W con tecnología GaN y pantalla LED.',
  };

  const ugreenChargerPurple: Product = {
    id: 'cmugmothj0026dq5du0gjl9v2',
    name: 'Cargador Rápido Ugreen Uno RG 65W GaN con Pantalla Robot Púrpura',
    slug: 'cargador-ugreen-cd361-purpura',
    sku: 'CD361',
    brand: 'UGREEN',
    category: 'cargadores-y-cables',
    price: 114.9,
    stock: 2,
    image: '',
    shortDescription:
      'Cargador rápido de pared Ugreen Uno RG CD361 de 65W con tecnología GaN y pantalla LED.',
  };

  // Verify exact category classification
  assert.equal(classify(starRailPowerBank), 'power');
  assert.equal(classify(cable100wScreen), 'usb');
  assert.equal(classify(cableWhite100w), 'usb');
  assert.equal(classify(smartFinder), 'track');
  assert.equal(classify(ugreenChargerBlack), 'wall');
  assert.equal(classify(ankerCableRepurposedId), 'usb');

  // Verify facts() strips colons before skipping Marca:/Modelo:/Longitud: and relabels duplicate Tipo de producto:
  const whiteCableFacts = facts(cableWhite100w, 5);
  assert.ok(whiteCableFacts.every((f) => !/^(marca|modelo|longitud)$/i.test(f.label)));
  assert.deepEqual(whiteCableFacts, [
    { label: 'Tipo de producto', value: 'Cable USB-C a USB-C' },
    { label: 'Potencia máxima', value: '100W (20V / 5A)' },
  ]);

  // Verify cardsFor and filterCardsByScope eject the Anker cable from family-22 and keep CD361 in 'wall' with charger description
  const corruptedSettings = {
    ...defaults,
    groups: [
      {
        id: 'family-22',
        title: 'Cargador UGREEN Uno RG CD361 65W GaN',
        description: '',
        productIds: [
          'cmvmygk5w000efxauiwe4j7uu',
          'cmugmoua7002idq5dj3z8n38p',
          'cmugmothj0026dq5du0gjl9v2',
        ],
        labels: {},
        section: '',
      },
    ],
  };

  const allCards = cardsFor(
    [ankerCableRepurposedId, ugreenChargerBlack, ugreenChargerPurple],
    corruptedSettings
  );
  const ugreenScoped = filterCardsByScope(allCards, {
    scopeMode: 'brand',
    includedBrands: ['UGREEN'],
    includedSections: [],
    includedProductIds: [],
  });

  assert.equal(ugreenScoped.length, 1);
  assert.equal(ugreenScoped[0].section, 'wall');
  assert.ok(!ugreenScoped[0].description.toLowerCase().includes('anker'));
  assert.ok(ugreenScoped[0].description.toLowerCase().includes('cargador'));
});

test('classify, label, sanitizeProduct, and facts resolve US287-60116 cable in Power Bank tail, EQ29 earbuds with funda, LP128 organizer bag, family-7 PB570-65839B label, and bullet specs', () => {
  const cableWithPowerBankTail: Product = {
    id: 'cmxe1cab0001us287',
    name: 'UGREEN Cable USB-A a USB-C 3A de 1 metro para Smartphone, Laptop, PC y Power Bank, QC 3.0',
    slug: 'ugreen-cable-usb-a-usb-c-3a-1m',
    sku: 'US287-60116',
    brand: 'UGREEN',
    category: 'cargadores-y-cables',
    price: 12.9,
    stock: 6,
    image: '',
    specifications: [
      { label: 'Tipo de producto', value: 'Cable USB-A a USB-C' },
      { label: 'Corriente máxima', value: 'Hasta 3 A' },
      { label: 'Versión USB', value: 'USB 2.0' },
    ],
  };

  const hocoEarbudsWithFunda: Product = {
    id: 'cmxe1aud0002eq29',
    name: 'HOCO. Auriculares inalámbricos EQ29 con funda de carga y pantalla táctil LCD inteligente',
    slug: 'hoco-eq29-auriculares',
    sku: 'EQ29-NEGRO',
    brand: 'Hoco',
    category: 'audio',
    price: 89.9,
    stock: 4,
    image: '',
  };

  const ugreenHardDriveBag: Product = {
    id: 'cmxe1bag0003lp128',
    name: 'Bolsa de almacenamiento de accesorios y disco duro UGREEN',
    slug: 'bolsa-almacenamiento-ugreen-lp128',
    sku: 'LP128-50274',
    brand: 'UGREEN',
    category: 'accesorios',
    price: 49.9,
    stock: 3,
    image: '',
  };

  const magflowAirVariant: Product = {
    id: 'cmugmr6xp00lsdq5djgidv1zr',
    name: 'Batería Externa Magnética Inalámbrica Ugreen MagFlow Air 10000mAh Qi2 15W y Cable USB-C 30W Integrado',
    slug: 'ugreen-magflow-air-pb570',
    sku: 'PB570-65839B',
    brand: 'UGREEN',
    category: 'baterias-externas',
    price: 184.9,
    stock: 2,
    image: '',
    shortDescription: 'Misma línea PB570 con cuerpo compacto y cable integrado.',
    description:
      'Batería externa magnética Ugreen MagFlow Air PB570 de 10000 mAh con carga inalámbrica Qi2 de 15W y cable USB-C bidireccional de 30W integrado.\n• Capacidad de batería: 10000 mAh\n• Carga inalámbrica: Qi2 15W\n• Cable integrado: USB-C 30W',
    specifications: [
      { label: 'Marca', value: 'UGREEN' },
      { label: 'Modelo', value: 'PB570-65839B' },
    ],
  };

  // 1. Cable with "para ... Power Bank" in compatibility tail must be 'usb', NEVER 'power'
  assert.equal(classify(cableWithPowerBankTail), 'usb');
  // 2. Earbuds "con funda de carga" must be 'audio', NEVER 'access'
  assert.equal(classify(hocoEarbudsWithFunda), 'audio');
  // 3. Organizer bag "para disco duro" must be 'access', NEVER 'devices'
  assert.equal(classify(ugreenHardDriveBag), 'access');

  // 4. Cards generation repairs weak shortDescription, merges seed-groups labels for PB570-65839B, and extracts bullet specs
  const generatedCards = cardsFor([magflowAirVariant], defaults);
  assert.equal(generatedCards.length, 1);
  assert.equal(generatedCards[0].section, 'power');
  assert.equal(generatedCards[0].labels['cmugmr6xp00lsdq5djgidv1zr'], 'Gris espacial (Versión Air)');
  assert.ok(!generatedCards[0].variants[0].shortDescription?.startsWith('Misma línea'));

  const extractedSpecs = facts(generatedCards[0].variants[0], 3);
  assert.equal(extractedSpecs.length, 3);
  assert.equal(extractedSpecs[0].label, 'Capacidad de batería');
  assert.equal(extractedSpecs[0].value, '10000 mAh');
});

test('classify accurately separates wall chargers, car chargers, and power banks with built-in/included cables from pure cables', () => {
  const ankerRetractableWallCharger: Product = {
    id: 'c1',
    name: 'Anker Nano Charger (35W, cable USB-C retráctil incorporado)',
    slug: 'anker-nano-35w',
    sku: 'A2658J21',
    brand: 'Anker',
    category: 'cargadores-y-cables',
    price: 141.9,
    stock: 2,
    image: '',
  };

  const cuktechRetractableWallCharger: Product = {
    id: 'c2',
    name: 'CUKTECH CP6 Cargador GaN 67W con Cable Retráctil Negro Jade',
    slug: 'cuktech-cp6-67w',
    sku: 'AD653W',
    brand: 'CUKTECH',
    category: 'cargadores-y-cables',
    price: 117.9,
    stock: 3,
    image: '',
  };

  const hocoSinCableCharger: Product = {
    id: 'c3',
    name: 'HOCO C76 Pro Cargador USB-C PD 30W Sin Cable | Carga Rápida',
    slug: 'hoco-c76-pro',
    sku: 'C76PRO',
    brand: 'Hoco',
    category: 'cargadores-y-cables',
    price: 25.9,
    stock: 4,
    image: '',
  };

  const ugreenCarChargerWithGiftCable: Product = {
    id: 'c4',
    name: 'UGREEN 130W 3 puertos PD 100W PD3.0/QC4.0/PPS Cargador Rápido de Coche y Cable USB-C a USB-C de Regalo',
    slug: 'ugreen-130w-auto',
    sku: 'EC705-55511',
    brand: 'UGREEN',
    category: 'cargadores-y-soportes-para-auto',
    price: 95.0,
    stock: 3,
    image: '',
  };

  const ugreenPowerBankWithCable: Product = {
    id: 'c5',
    name: 'UGREEN 20000mAh 22,5W Power Bank con cable USB C integrado',
    slug: 'ugreen-pb-20k-cable',
    sku: 'PB505-45762',
    brand: 'UGREEN',
    category: 'baterias-externas',
    price: 141.9,
    stock: 5,
    image: '',
  };

  const xiaomiPowerBankIntegratedCable: Product = {
    id: 'c6',
    name: 'Xiaomi Power Bank 10000mAh (Integrated Cable)',
    slug: 'xiaomi-pb-10k-cable',
    sku: 'P15ZM',
    brand: 'Xiaomi',
    category: 'baterias-externas',
    price: 79.0,
    stock: 2,
    image: '',
  };

  const ugreenPureCable100W: Product = {
    id: 'c7',
    name: 'UGREEN 1 M con Carga Rápida PD de 100 W y Pantalla Digital, Cable de Datos de Nylon Entrelazado de USB-C a USB-C',
    slug: 'ugreen-cable-100w-pantalla',
    sku: 'L529-65862',
    brand: 'UGREEN',
    category: 'cargadores-y-cables',
    price: 43.9,
    stock: 5,
    image: '',
  };

  const redmiBudsWithCorruptedDesc: Product = {
    id: 'c8',
    name: 'REDMI Buds 8 Active',
    slug: 'redmi-buds-8-active',
    sku: 'BHR08JTGL',
    brand: 'Xiaomi',
    category: 'auriculares-inalambricos',
    price: 79.99,
    stock: 1,
    image: '',
    shortDescription:
      'Combo de 4 accesorios UGREEN x Honkai: Star Rail armado por TecRuta: Powerbank magnética 10,000mAh 30W, Cargador GaN 65W, Cable USB-C retráctil y Rastreador FineTrack Mini 2.',
  };

  assert.equal(classify(ankerRetractableWallCharger), 'wall');
  assert.equal(classify(cuktechRetractableWallCharger), 'wall');
  assert.equal(classify(hocoSinCableCharger), 'wall');
  assert.equal(classify(ugreenCarChargerWithGiftCable), 'auto');
  assert.equal(classify(ugreenPowerBankWithCable), 'power');
  assert.equal(classify(xiaomiPowerBankIntegratedCable), 'power');
  assert.equal(classify(ugreenPureCable100W), 'usb');

  // Verify BHR08JTGL description is sanitized and no longer mentions UGREEN Honkai combo
  const sanitized = cardsFor([redmiBudsWithCorruptedDesc], defaults);
  assert.equal(sanitized[0].section, 'audio');
  assert.ok(!sanitized[0].variants[0].shortDescription?.includes('UGREEN x Honkai'));
  assert.ok(sanitized[0].variants[0].shortDescription?.includes('REDMI Buds 8 Active'));
});

test('classify, facts, and sanitizeProduct prevent audio adapter in audio, prevent CUKTECH spec truncation, and clean PB537/PB507/Xiaomi/Anker', () => {
  // 1. Audio adapter AV161-80154 must be classified as 'hubs', NEVER 'audio'
  const audioAdapter: Product = {
    id: 'av161',
    name: 'Adaptador de entrada para auriculares UG-30632 UGREEN USB C a 3,5 mm (Space Gray)',
    slug: 'adaptador-auriculares-ug-30632',
    sku: 'AV161-80154',
    brand: 'UGREEN',
    category: 'accesorios-para-auriculares',
    price: 39.9,
    stock: 5,
    image: 'https://example.com/adapter.jpg',
  };
  assert.equal(classify(audioAdapter), 'hubs');

  const trueEarbuds: Product = {
    id: 'earbuds-1',
    name: 'Audífonos UGREEN HiTune Max5c híbridos ANC (Negro)',
    slug: 'audifonos-ugreen-hitune-max5c',
    sku: 'HP203-35757',
    brand: 'UGREEN',
    category: 'auriculares-inalambricos',
    price: 189.0,
    stock: 3,
    image: 'https://example.com/hitune.jpg',
  };
  assert.equal(classify(trueEarbuds), 'audio');

  // Verify pickCoverShowcaseProducts picks real audio product, NEVER the audio adapter
  const testCards = cardsFor([audioAdapter, trueEarbuds], defaults);
  const showcase = pickCoverShowcaseProducts(testCards, [audioAdapter, trueEarbuds], []);
  const audioItem = showcase.find((p) => classify(p) === 'audio');
  assert.ok(audioItem);
  assert.equal(audioItem.sku, 'HP203-35757');

  // 2. CUKTECH products extract clean, non-truncated bullet specs
  const cuktechPowerBank: Product = {
    id: 'cuk-1',
    name: 'CUKTECH 10 Mini Powerbank 10000mAh 55W Max Gris',
    slug: 'cuktech-10-mini-55w',
    sku: 'PB1055G',
    brand: 'Cuktech',
    category: 'baterias-externas',
    price: 139.0,
    stock: 4,
    image: '',
    description:
      '• Potencia de carga ultrarrápida de 55W: Salida de alta velocidad a través de sus puertos USB-C capable de cargar un iPhone 16 Pro Max al 58% o un Samsung S25 Ultra al 70% en solo 30 minutos.\n• Formato ultra compacto "Paquete de pañuelos": Pesa solo 218 g con dimensiones súper reducidas.\n• Pantalla LED digital y Modo Carga Suave: Visualiza en tiempo real la potencia y nivel de batería.',
    specifications: [
      { label: 'Marca', value: 'Cuktech' },
      { label: 'Modelo', value: 'PB1055Gris' },
      { label: 'Color', value: 'Gris' },
    ],
  };

  const cukSpecs = facts(cuktechPowerBank, 3);
  assert.ok(cukSpecs.length >= 2);
  const wattSpec = cukSpecs.find((s) => s.label === 'Potencia máxima');
  assert.ok(wattSpec);
  assert.equal(wattSpec.value, '55W');
  for (const s of cukSpecs) {
    assert.ok(!s.value.endsWith('hasta 1'));
    assert.ok(!s.value.endsWith('restric'));
    assert.ok(!s.value.endsWith('bo'));
  }

  // 3. PB537-95178B description quotes removed and wattage corrected to 55W
  const pb537: Product = {
    id: 'pb537',
    name: 'UGREEN Nexode Power Bank (20.000 mAh, 55W, 3 en 1, cable USB-C integrado)',
    slug: 'ugreen-pb537',
    sku: 'PB537-95178B',
    brand: 'UGREEN',
    category: 'baterias-externas',
    price: 199.0,
    stock: 2,
    image: '',
    shortDescription: "'Power Bank de 20000mAh con cable USB-C de 45W integrado y carga simultánea 3 en 1.',",
  };
  const sanitizedPb537 = sanitizeProduct(pb537);
  assert.ok(!sanitizedPb537.shortDescription?.startsWith("'"));
  assert.ok(!sanitizedPb537.shortDescription?.endsWith("',"));
  assert.ok(sanitizedPb537.shortDescription?.includes('55W'));

  // 4. PB507-75131B trailing ", siendo." removed
  const pb507: Product = {
    id: 'pb507',
    name: 'Power bank UGREEN 10.000 mAh',
    slug: 'ugreen-pb507',
    sku: 'PB507-75131B',
    brand: 'UGREEN',
    category: 'baterias-externas',
    price: 119.0,
    stock: 3,
    image: '',
    shortDescription: 'Tamaño compacto con 10.000 mAh de capacidad, siendo.',
  };
  const sanitizedPb507 = sanitizeProduct(pb507);
  assert.ok(!sanitizedPb507.shortDescription?.includes('siendo.'));

  // 5. Xiaomi PB2033 duplicate words removed
  const pb2033: Product = {
    id: 'pb2033',
    name: 'Xiaomi 33W Power Bank 20000mAh 20000mAh Azul',
    slug: 'xiaomi-pb-2033',
    sku: 'PB2033',
    brand: 'Xiaomi',
    category: 'baterias-externas',
    price: 109.0,
    stock: 3,
    image: '',
  };
  const sanitizedPb2033 = sanitizeProduct(pb2033);
  assert.ok(!sanitizedPb2033.name.includes('20000mAh 20000mAh'));
  assert.equal(sanitizedPb2033.name, 'Xiaomi 33W Power Bank 20000mAh Azul');

  // 6. Anker Nano 45W duplicate SKUs merged into single card via seed-groups family-28
  const ankerSku1: Product = {
    id: 'cmw1bs0pw001f35n1s8ccx031',
    name: 'Cargador Anker Nano 45W GaN USB-C – Carga rápida en tamaño de bolsillo',
    slug: 'anker-nano-45w-1',
    sku: 'ANKER-NANO-CARGADOR-GAN-45W-USB-C-COMPAC',
    brand: 'Anker',
    category: 'cargadores-y-cables',
    price: 88.9,
    stock: 2,
    image: '',
  };
  const ankerSku2: Product = {
    id: 'cmw1bnwcz001435n1evsyvzp5',
    name: 'Cargador Anker Nano 45W GaN USB-C – Carga rápida en tamaño de bolsillo',
    slug: 'anker-nano-45w-2',
    sku: 'A2692J21',
    brand: 'Anker',
    category: 'cargadores-y-cables',
    price: 88.9,
    stock: 2,
    image: '',
  };
  const ankerCards = cardsFor([ankerSku1, ankerSku2], defaults);
  assert.equal(ankerCards.length, 1);
  assert.equal(ankerCards[0].title, 'Cargador Anker Nano 45W GaN USB-C – Carga rápida en tamaño de bolsillo');
});

test('Anker brand produces all 6 distinct power bank cards without artificial collapsing and corrects Arker typo', () => {
  const ankerPowerBankProducts: Product[] = [
    {
      id: 'cmw9lhhpi000j5dzc6pnysnr1',
      sku: 'A1654H11',
      name: 'Banco de energía Anker MagGo (10 000 mAh, delgado)',
      slug: 'banco-de-energia-anker-maggo-10000-mah-delgado',
      brand: 'Anker',
      category: 'cargadores-y-cables',
      price: 235.9,
      stock: 1,
      image: 'https://example.com/a1654.png',
      specifications: [
        { label: 'Capacidad', value: '10,000 mAh' },
        { label: 'Carga inalámbrica', value: 'Qi2 15W' },
      ],
    },
    {
      id: 'cmvnilolo0061yi1xqfjyg3ea',
      sku: 'A110EH21',
      name: 'Batería externa Arker Zolo (20K, 22,5W, cable USB-C integrado) Blanco',
      slug: 'bateria-externa-arker-zolo-20k-22-5w-blanco',
      brand: 'Anker',
      category: 'baterias-externas',
      price: 133.9,
      stock: 1,
      image: 'https://example.com/a110e-w.png',
    },
    {
      id: 'cmvni2pi1004zyi1xwcyiw5cz',
      sku: 'A110EH11',
      name: 'Batería externa Arker Zolo (20K, 22,5W, cable USB-C integrado) Negro',
      slug: 'bateria-externa-arker-zolo-20k-22-5w-negro',
      brand: 'Anker',
      category: 'baterias-externas',
      price: 133.9,
      stock: 1,
      image: 'https://example.com/a110e-b.png',
    },
    {
      id: 'cmvnhm18w004jyi1x2n6xeexk',
      sku: 'A1689H21',
      name: 'Batería externa Anker-Zolo (20K, 30W, cable USB-C integrado) Blanco',
      slug: 'bateria-externa-anker-zolo-20k-30w-blanco',
      brand: 'Anker',
      category: 'baterias-externas',
      price: 148.9,
      stock: 1,
      image: 'https://example.com/a1689-w.png',
    },
    {
      id: 'cmvngj81o003wyi1xxuear6c8',
      sku: 'A1689H11',
      name: 'Batería externa Anker-Zolo (20K, 30W, cable USB-C integrado) Negro',
      slug: 'bateria-externa-anker-zolo-20k-30w-negro',
      brand: 'Anker',
      category: 'baterias-externas',
      price: 148.9,
      stock: 1,
      image: 'https://example.com/a1689-b.png',
    },
    {
      id: 'cmugmrjdk00omdq5dwyrnajvn',
      sku: 'A1695H11',
      name: 'Power Bank para Portátil Anker (25K, 165W, con Cables Incorporados y Retráctiles)',
      slug: 'power-bank-para-portatil-anker-25k-165w',
      brand: 'Anker',
      category: 'cargadores-y-cables',
      price: 275.0,
      stock: 2,
      image: 'https://example.com/a1695.png',
    },
  ];

  // 1. Verify all 6 products are classified as power banks
  for (const p of ankerPowerBankProducts) {
    assert.equal(classify(p), 'power', `Product ${p.sku} should classify as power`);
  }

  // 2. Verify Arker is sanitized to Anker
  const sanitizedWhite = sanitizeProduct(ankerPowerBankProducts[1]);
  assert.equal(sanitizedWhite.name, 'Batería externa Anker Zolo (20K, 22,5W, cable USB-C integrado) Blanco');
  assert.equal(sanitizedWhite.brand, 'Anker');

  // 3. Verify cardsFor produces exactly 6 distinct cards, each with its dedicated variant & SKU
  const cards = cardsFor(ankerPowerBankProducts, defaults);
  assert.equal(cards.length, 6, 'Must generate 6 cards instead of collapsed 4 cards');
  for (const c of cards) {
    assert.equal(c.section, 'power');
    assert.equal(c.variants.length, 1);
  }

  // 4. Verify scope filtering by Anker keeps all 6 cards
  const ankerScopeSettings = {
    ...defaultPdfDesign,
    scopeMode: 'brand' as const,
    includedBrands: ['Anker'],
  };
  const filtered = filterCardsByScope(cards, ankerScopeSettings);
  assert.equal(filtered.length, 6);

  // 5. Verify the 3 new upstream products classify accurately
  const upstreamNewCable: Product = {
    id: 'cmw9mh5z8000y5dzc6wpguoov',
    sku: 'A8060H12-AK7',
    name: 'Anker Zolo Cable USB-C a USB-C, cable trenzado y resistente a la suciedad 2M',
    slug: 'anker-zolo-cable-usb-c-a-usb-c-2m',
    brand: 'Anker',
    category: 'accesorios',
    price: 43.9,
    stock: 2,
    image: '',
  };
  const upstreamNewCharger: Product = {
    id: 'cmw9ko40u00075dzcee4effum',
    sku: 'X772-95405B',
    name: 'Cargador UGREEN Nexode Pro 100W de 4 puertos con GaN y pantalla inteligente',
    slug: 'cargador-ugreen-nexode-pro-100w-4-puertos',
    brand: 'UGREEN',
    category: 'cargadores-y-cables',
    price: 189.9,
    stock: 2,
    image: '',
  };
  assert.equal(classify(upstreamNewCable), 'usb');
  assert.equal(classify(upstreamNewCharger), 'wall');
});

test('switching scopeMode to all returns 100% of cards and does not restrict by lingering category or brand', () => {
  const cards = cardsFor(sampleProducts, defaults);
  assert.equal(cards.length, 2);

  // 1. When category mode is active, only power cards are returned
  const categoryModeSettings = {
    ...defaultPdfDesign,
    scopeMode: 'category' as const,
    includedSections: ['power'],
  };
  const categoryFiltered = filterCardsByScope(cards, categoryModeSettings);
  assert.equal(categoryFiltered.length, 1);
  assert.equal(categoryFiltered[0].section, 'power');

  // 2. When switching back to 'all', even if includedSections or includedBrands has leftover values, ALL cards must be returned
  const allModeWithLeftovers = {
    ...defaultPdfDesign,
    scopeMode: 'all' as const,
    includedSections: ['power'],
    includedBrands: ['Anker'],
  };
  const allFiltered = filterCardsByScope(cards, allModeWithLeftovers);
  assert.equal(allFiltered.length, 2, 'Must return all cards, not restrict to power');

  // 3. Clean all mode returns all cards
  const allModeClean = {
    ...defaultPdfDesign,
    scopeMode: 'all' as const,
    includedSections: [],
    includedBrands: [],
    includedProductIds: [],
  };
  assert.equal(filterCardsByScope(cards, allModeClean).length, 2);
});

test('filterCardsForPicker filters cards by title, brand, or SKU and optional brand filter', () => {
  const cards = cardsFor(sampleProducts, { ...defaults, groups: [] });
  assert.equal(filterCardsForPicker(cards, '').length, 2);
  assert.equal(filterCardsForPicker(cards, 'bx123').length, 1);
  assert.equal(filterCardsForPicker(cards, 'ug-pb100').length, 1);
  assert.equal(filterCardsForPicker(cards, '', 'BOROFONE').length, 1);
  assert.equal(filterCardsForPicker(cards, 'power', 'BOROFONE').length, 0);
});

test('imageSource routes external API product images through /api/image?id=... proxy while keeping local/data images direct', () => {
  const newApiProd: Product = {
    id: 'api-new-999',
    name: 'Cargador Nuevo API',
    slug: 'cargador-nuevo-api',
    sku: 'NEW999',
    brand: 'UGREEN',
    category: 'cargadores',
    price: 99,
    stock: 4,
    image: 'https://rimage.ripley.com.pe/sample/photo.webp',
  };
  assert.equal(imageSource(newApiProd), '/api/image?id=api-new-999');

  const localProd: Product = { ...newApiProd, image: '/product-images/custom.jpg' };
  assert.equal(imageSource(localProd), '/product-images/custom.jpg');

  const dataUrlProd: Product = { ...newApiProd, image: 'data:image/png;base64,AAAA' };
  assert.equal(imageSource(dataUrlProd), 'data:image/png;base64,AAAA');

  const emptyProd: Product = { ...newApiProd, image: '' };
  assert.equal(imageSource(emptyProd), '');
});

test('mergeApiWithManualProducts and cleanApiSpecifications remove Marca/Fabricante/Modelo keys, strip trailing colons, and deduplicate keys', () => {
  const apiIncoming: Product[] = [
    {
      id: 'api-spec-clean-1',
      name: 'Power Bank UGREEN 20000mAh 100W',
      slug: 'pb-ugreen-100w',
      sku: 'PB720',
      brand: 'UGREEN',
      category: 'baterias-externas',
      price: 239.9,
      stock: 5,
      image: 'https://res.cloudinary.com/demo/pb720.png',
      specifications: [
        { label: 'Marca:', value: 'UGREEN' },
        { label: 'Fabricante:', value: 'UGREEN Group' },
        { label: 'Modelo:', value: 'PB720-25188' },
        { label: 'Capacidad:', value: '20000 mAh' },
        { label: 'Capacidad:: ', value: '20000 mAh duplicado' },
        { label: 'Potencia máxima:', value: '100W PD 3.0' },
        { label: 'Puertos: ', value: '2x USB-C + 1x USB-A' },
      ],
    },
  ];

  const { merged, summary } = mergeApiWithManualProducts(apiIncoming, []);
  assert.equal(merged.length, 1);
  assert.equal(summary.added, 1);
  assert.deepEqual(merged[0].specifications, [
    { label: 'Capacidad', value: '20000 mAh' },
    { label: 'Potencia máxima', value: '100W PD 3.0' },
    { label: 'Puertos', value: '2x USB-C + 1x USB-A' },
  ]);

  assert.deepEqual(
    cleanApiSpecifications([
      { label: '  MARCA: ', value: 'Anker' },
      { label: 'FABRICANTE', value: 'Anker Innovations' },
      { label: 'Modelo :', value: 'A1336' },
      { label: 'Velocidad:', value: '140W' },
    ]),
    [{ label: 'Velocidad', value: '140W' }]
  );
});

test('formatSyncSummaryToast produces clear Spanish sync summary text', () => {
  const text = formatSyncSummaryToast(
    {
      added: 3,
      updated: 348,
      preservedManual: 2,
      stockChanges: 5,
      timestamp: '2026-12-13T00:00:00.000Z',
    },
    353
  );
  assert.equal(
    text,
    'Sincronización completada (353 productos): 3 productos nuevos, 348 actualizados, 5 cambios de stock, 2 manuales conservados.'
  );
});

test('convertCatalogPrice, formatCatalogPrice, and syncFooterCurrencyText handle S/ and US$ with exchange rate', () => {
  assert.equal(isUsdCurrency('US$'), true);
  assert.equal(isUsdCurrency('S/'), false);
  assert.equal(isUsdCurrency('S/ (Inc. IGV)'), false);

  assert.equal(resolveExchangeRate(3.8), 3.8);
  assert.equal(resolveExchangeRate(0), 3.75);
  assert.equal(resolveExchangeRate(-2), 3.75);
  assert.equal(resolveExchangeRate(undefined), 3.75);

  assert.equal(convertCatalogPrice(100, { currencySymbol: 'S/', exchangeRate: 4 }), 100);
  assert.equal(convertCatalogPrice(100, { currencySymbol: 'US$', exchangeRate: 4 }), 25);
  assert.equal(formatCatalogPrice(83.9, { currencySymbol: 'S/', exchangeRate: 4 }), 'S/ 83.90');
  assert.equal(formatCatalogPrice(83.9, { currencySymbol: 'US$', exchangeRate: 4 }), 'US$ 20.98');
  assert.equal(
    formatCatalogPrice(100, { currencySymbol: 'S/ (Inc. IGV)', exchangeRate: 3.8 }),
    'S/ (Inc. IGV) 100.00'
  );

  const penFooter = 'Envíos a todo el Perú · Precios en Soles (S/)';
  const usdFooter = syncFooterCurrencyText(penFooter, 'US$');
  assert.equal(usdFooter, 'Envíos a todo el Perú · Precios en Dólares (US$)');
  assert.equal(syncFooterCurrencyText(usdFooter, 'S/'), penFooter);
  assert.equal(syncFooterCurrencyText(usdFooter, 'S/ (Inc. IGV)'), penFooter);
  assert.equal(syncFooterCurrencyText('Catálogo corporativo 2026', 'US$'), 'Catálogo corporativo 2026');
});

test('applySharedCompanySettings unifies Empresa and WhatsApp across Estudio PDF/PNG and Nota de Venta while preserving series/correlative', () => {
  const parsed = parseWhatsappListInput('970 855 278 / 919-147-293,  ');
  assert.deepEqual(parsed, ['970855278', '919147293']);
  assert.equal(formatWhatsappsAsPhoneLine(parsed), '970 855 278 / 919 147 293');

  const initialSettings = {
    ...defaults,
    salesNoteProfile: {
      companyName: 'TECRUTA',
      ruc: '',
      addressLine1: '',
      addressLine2: 'TECRUTA.COM',
      email: '',
      phone: '',
      defaultSeller: '',
      series: 'NV02',
      correlative: 42,
    },
  };

  const updated = applySharedCompanySettings(initialSettings, {
    companyName: 'TECRUTA PERU SAC',
    ruc: '20601234567',
    addressLine1: 'Av. Wilson 1234, Lima',
    website: 'https://tecruta.com',
    email: 'ventas@tecruta.com',
    whatsapps: ['988777666', '911222333'],
    defaultSeller: 'Carlos',
  });

  // 1. PDF/PNG fields updated
  assert.deepEqual(updated.whatsapps, ['988777666', '911222333']);
  assert.equal(updated.pdfDesign.coverWebsite, 'tecruta.com');

  // 2. Sales note profile updated & series/correlative preserved
  assert.equal(updated.salesNoteProfile?.companyName, 'TECRUTA PERU SAC');
  assert.equal(updated.salesNoteProfile?.ruc, '20601234567');
  assert.equal(updated.salesNoteProfile?.addressLine1, 'Av. Wilson 1234, Lima');
  assert.equal(updated.salesNoteProfile?.addressLine2, 'TECRUTA.COM');
  assert.equal(updated.salesNoteProfile?.phone, '988 777 666 / 911 222 333');
  assert.equal(updated.salesNoteProfile?.defaultSeller, 'Carlos');
  assert.equal(updated.salesNoteProfile?.series, 'NV02');
  assert.equal(updated.salesNoteProfile?.correlative, 42);

  // 3. resolveSalesNoteDefaults & extractSharedCompanyConfig round-trip cleanly
  const resolved = resolveSalesNoteDefaults(updated);
  assert.equal(resolved.company.name, 'TECRUTA PERU SAC');
  assert.equal(resolved.company.phone, '988 777 666 / 911 222 333');
  assert.equal(resolved.company.addressLine2, 'TECRUTA.COM');
  assert.equal(resolved.series, 'NV02');
  assert.equal(resolved.correlative, 42);

  const extracted = extractSharedCompanyConfig(updated);
  assert.equal(extracted.companyName, 'TECRUTA PERU SAC');
  assert.equal(extracted.website, 'tecruta.com');
  assert.deepEqual(extracted.whatsapps, ['988777666', '911222333']);
});

test('computeCatalogMetrics and formatCoverCountBadge keep grouped cards and in-stock SKUs coherent', () => {
  const productsWithVariantsAndOutOfStock: Product[] = [
    ...sampleProducts,
    {
      ...sampleProducts[0],
      id: 'p1-variant',
      sku: 'UG-PB100-B',
      name: 'UGREEN Power Bank 20000mAh 100W Blanco',
      stock: 3,
    },
    {
      ...sampleProducts[1],
      id: 'p-oos',
      sku: 'OOS-001',
      name: 'Cable Agotado',
      stock: 0,
    },
  ];

  const groupedSettings = {
    ...defaults,
    groups: [
      {
        id: 'fam-pb',
        title: 'UGREEN Power Bank 20000mAh 100W',
        description: '',
        productIds: ['p1', 'p1-variant'],
        labels: { p1: 'Gris', 'p1-variant': 'Blanco' },
        section: 'power',
      },
    ],
  };

  const metrics = computeCatalogMetrics(productsWithVariantsAndOutOfStock, groupedSettings);
  assert.equal(metrics.totalSkus, 4);
  assert.equal(metrics.outOfStockSkus, 1);
  assert.equal(metrics.inStockSkus, 3);
  assert.equal(metrics.inStockCards, 2); // 1 grouped card (2 SKUs) + 1 single card (1 SKU)
  assert.equal(metrics.scopedCardsCount, 2);
  assert.equal(metrics.scopedSkusCount, 3);

  const badge = formatCoverCountBadge(metrics.scopedCardsCount, metrics.scopedSkusCount);
  assert.equal(badge.primary, '2 fichas');
  assert.equal(badge.secondary, '3 SKUs en stock');
  assert.equal(badge.inline, '2 fichas · 3 SKUs');
});

test('resolveEffectiveCoverCopy defaults to CATÁLOGO + Productos disponibles and upgrades legacy DISPONIBLES without overriding custom subtitles', () => {
  const allCards = cardsFor(sampleProducts, { ...defaults, groups: [] });

  const defaultCopy = resolveEffectiveCoverCopy(defaultPdfDesign, allCards);
  assert.equal(defaultCopy.line1, 'CATÁLOGO');
  assert.equal(defaultCopy.line2, 'Productos disponibles');

  const legacySavedCopy = resolveEffectiveCoverCopy(
    { ...defaultPdfDesign, coverTitleLine1: 'CATÁLOGO', coverTitleLine2: 'DISPONIBLES' },
    allCards
  );
  assert.equal(legacySavedCopy.line1, 'CATÁLOGO');
  assert.equal(legacySavedCopy.line2, 'Productos disponibles');

  const customCopy = resolveEffectiveCoverCopy(
    { ...defaultPdfDesign, coverTitleLine1: 'CATÁLOGO', coverTitleLine2: 'Edición Corporativa' },
    allCards
  );
  assert.equal(customCopy.line2, 'Edición Corporativa');
});

test('PDF style presets apply existing PdfDesignSettings values accurately and detect Personalizado on advanced edits', async () => {
  const {
    PDF_STYLE_PRESETS,
    detectPdfStylePreset,
    getPdfStylePresetPatch,
  } = await import('./catalog');

  // Default design matches Estándar (2 fichas por hoja)
  assert.equal(detectPdfStylePreset(defaultPdfDesign), 'standard');

  // Scope filters (Todo / Por Marca / Categoría / Productos) do NOT turn Estándar into Personalizado
  const scopedCfg = {
    ...defaultPdfDesign,
    scopeMode: 'brand' as const,
    includedBrands: ['Anker'],
  };
  assert.equal(detectPdfStylePreset(scopedCfg), 'standard');

  // Compacto preset applies 4 fichas por hoja + más corto
  const compactCfg = { ...scopedCfg, ...getPdfStylePresetPatch('compact') };
  assert.equal(compactCfg.layoutMode, 'compact_grid_4');
  assert.equal(compactCfg.fontScale, 'normal');
  assert.equal(compactCfg.showIndexPage, false);
  assert.equal(compactCfg.showCategoryDividers, false);
  assert.equal(compactCfg.descriptionMaxLines, 2);
  assert.equal(compactCfg.specsMaxCount, 2);
  assert.equal(compactCfg.showCardActionButton, false);
  assert.equal(compactCfg.scopeMode, 'brand');
  assert.deepEqual(compactCfg.includedBrands, ['Anker']);
  assert.equal(detectPdfStylePreset(compactCfg), 'compact');

  // Presentación preset applies 1 ficha grande por hoja
  const presentationCfg = { ...scopedCfg, ...getPdfStylePresetPatch('presentation') };
  assert.equal(presentationCfg.layoutMode, 'one_detailed');
  assert.equal(presentationCfg.fontScale, 'extra_large');
  assert.equal(presentationCfg.descriptionMaxLines, 4);
  assert.equal(presentationCfg.specsMaxCount, 5);
  assert.equal(presentationCfg.showIndexPage, true);
  assert.equal(presentationCfg.showCategoryDividers, true);
  assert.equal(detectPdfStylePreset(presentationCfg), 'presentation');

  // Changing back to Estándar restores defaultPdfDesign layout while keeping scope
  const standardCfg = { ...presentationCfg, ...getPdfStylePresetPatch('standard') };
  assert.equal(standardCfg.layoutMode, defaultPdfDesign.layoutMode);
  assert.equal(standardCfg.fontScale, defaultPdfDesign.fontScale);
  assert.equal(standardCfg.scopeMode, 'brand');
  assert.equal(detectPdfStylePreset(standardCfg), 'standard');

  // Any tweak in Opciones avanzadas flips detected preset to custom (Personalizado)
  assert.equal(detectPdfStylePreset({ ...standardCfg, theme: 'cyber_night' }), 'custom');
  assert.equal(detectPdfStylePreset({ ...compactCfg, showCoverPage: false }), 'custom');
  assert.equal(detectPdfStylePreset({ ...presentationCfg, showSku: false }), 'custom');
  assert.equal(PDF_STYLE_PRESETS.standard.label, 'Estándar');
  assert.equal(PDF_STYLE_PRESETS.compact.label, 'Compacto');
  assert.equal(PDF_STYLE_PRESETS.presentation.label, 'Presentación');
});
