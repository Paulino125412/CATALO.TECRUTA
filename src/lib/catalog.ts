import seeds from '../data/seed-groups.json' with { type: 'json' };
import imageSources from '../data/image-sources.json' with { type: 'json' };

export type Product = {
  id: string;
  name: string;
  slug: string;
  sku: string;
  brand: string;
  category: string;
  price: number;
  compareAtPrice?: number;
  costPrice?: number;
  stock: number;
  image: string;
  images?: string[];
  shortDescription?: string;
  description?: string;
  specifications?: { label: string; value: string }[];
  isManual?: boolean;
  isModified?: boolean;
  customSection?: string;
  badge?: string;
  updatedAt?: string;
};

export type Family = {
  id: string;
  title: string;
  description: string;
  productIds: string[];
  labels: Record<string, string>;
  section: string;
  deduplicate?: boolean;
};

export type Block = {
  id: string;
  title: string;
  text: string;
  image: string;
  visible: boolean;
};

export type PdfThemeId =
  | 'tecruta_signature'
  | 'editorial_light'
  | 'executive_dark'
  | 'cyber_night'
  | 'emerald_pro'
  | 'crimson_energy'
  | 'tecruta';

export type PdfLayoutMode =
  | 'two_per_page'
  | 'two_stacked'
  | 'three_columns'
  | 'compact_grid_4'
  | 'one_detailed'
  | 'six_compact'
  | 'compact_list';

export type PdfFontScale = 'normal' | 'large' | 'extra_large';

export type PdfCoverStyle = 'showcase_2x2' | 'hero_single' | 'minimal_corporate';

export type PdfStockDisplayMode = 'exact_count' | 'available_only' | 'low_stock_alert';

export type PdfClosingStep = {
  num: string;
  title: string;
  desc: string;
};

export type PdfScopeMode = 'all' | 'brand' | 'category' | 'products';

export type ImageCardFormat = 'landscape_hd' | 'square_post' | 'story_vertical';

export type PdfDesignSettings = {
  // 1. Theme, Page Distribution & Typography
  theme: PdfThemeId;
  layoutMode: PdfLayoutMode;
  fontScale: PdfFontScale;

  // 2. Cover Page (Primera Página) - 100% Editable
  showCoverPage: boolean;
  coverStyle: PdfCoverStyle;
  coverBrandPrefix: string;
  coverBrandAccent: string;
  coverBadge: string;
  coverTitleLine1: string;
  coverTitleLine2: string;
  coverSubtitleLine1: string;
  coverSubtitleHighlight: string;
  coverDescription: string;
  coverWebsite: string;
  coverStockNote: string;
  coverShippingTitle: string;
  coverShippingText: string;
  showCoverWhatsappPills: boolean;
  showCoverShippingCard: boolean;
  showCoverProductLabels: boolean;
  coverProductIds: string[];

  // 3. Stock & Availability Branch ("Rama de Stock")
  showStockCount: boolean; // Master toggle: Mostrar u ocultar stock en todo el PDF
  stockDisplayMode: PdfStockDisplayMode;
  showVariantStock: boolean;
  includeOutOfStock: boolean;

  // 4. Product Card Visible Elements Branch ("Ramas de Elementos Visibles")
  showBrandBadge: boolean;
  brandBadgeStyle: 'pill_photo' | 'text_header';
  showSku: boolean;
  skuPlacement: 'both' | 'card_only' | 'variants_only';
  showDescription: boolean;
  descriptionMaxLines: 1 | 2 | 3 | 4;
  showSpecs: boolean;
  specsMaxCount: 2 | 3 | 4 | 5;
  specsStyle: 'boxed_rows' | 'clean_inline';
  showPrices: boolean;
  currencySymbol: string;
  exchangeRate?: number;
  showComparePrice: boolean;
  showDiscountBadge: boolean;
  showVariantsList: boolean;
  maxVariantsPerCard: 2 | 4 | 6;
  showCardActionButton: boolean;
  cardActionText: string;
  cardActionTarget: 'store' | 'whatsapp';

  // 5. Document Structure, Scope Filter & Footer Branch
  scopeMode: PdfScopeMode;
  includedBrands: string[];
  includedSections: string[];
  includedProductIds: string[];
  autoAdaptTitleByScope: boolean;
  imageFormat: ImageCardFormat;
  imageProductIds: string[];
  showIndexPage: boolean;
  showCategoryDividers: boolean;
  showIntroOutroBlocks: boolean;
  showPageFooter: boolean;
  showFooterWhatsapp: boolean;
  showFooterWeb: boolean;
  showFooterPageNumbers: boolean;
  footerCenterText: string;

  // 6. Closing Page (Página Final: 4 Pasos + Contacto y Entregas + QR)
  showClosingPage: boolean;
  closingHeaderTitle: string;
  closingHeaderSubtitle: string;
  closingMainTitle: string;
  showClosingSteps: boolean;
  closingStepStyle: 'elevated_cards' | 'numbered_accent' | 'minimal_bordered';
  closingSteps: PdfClosingStep[];
  showClosingContactBanner: boolean;
  closingBannerTitle: string;
  showClosingWhatsappPills: boolean;
  closingShippingLabel1: string;
  closingShippingText1: string;
  closingShippingLabel2: string;
  closingShippingText2: string;
  showClosingPaymentLine: boolean;
  closingPaymentLabel: string;
  closingPaymentText: string;
  showQrCodes: boolean;
  qrTargetType: 'website' | 'whatsapp' | 'custom';
  qrCustomUrl: string;
  qrCaption: string;

  // Legacy / extra notes compatibility
  validityNote: string;
  highlightWarranty: string;
};

export const DEFAULT_COMPANY_TAGLINE = 'Venta de productos tecnológicos';

export type SalesNoteProfile = {
  companyName: string;
  tagline?: string;
  ruc: string;
  addressLine1: string;
  addressLine2: string;
  email: string;
  phone: string;
  defaultSeller: string;
  series: string;
  correlative: number;
  yapePlin?: string;
  bankAccounts?: string;
  warrantyText?: string;
};

export type Settings = {
  title: string;
  subtitle: string;
  logo: string;
  whatsapps: string[];
  whatsappMessage: string;
  shipping: string;
  lima: string;
  intro: Block[];
  outro: Block[];
  groups: Family[];
  hiddenIds: string[];
  pdfDesign: PdfDesignSettings;
  salesNoteProfile?: SalesNoteProfile;
};

export type Card = {
  id: string;
  title: string;
  description: string;
  section: string;
  variants: Product[];
  labels: Record<string, string>;
};

export type SyncSummary = {
  added: number;
  updated: number;
  preservedManual: number;
  stockChanges: number;
  timestamp: string;
};

export type Catalog = {
  settings: Settings;
  revision: number;
  products: Product[];
  fetchedAt: string;
  stale: boolean;
  error?: string;
  lastSyncSummary?: SyncSummary;
};

export const defaultClosingSteps: PdfClosingStep[] = [
  {
    num: '01',
    title: 'Elige tu producto',
    desc: 'Abre la ficha de la variante que prefieras y revisa sus características.',
  },
  {
    num: '02',
    title: 'Escríbenos',
    desc: 'Confirma compatibilidad, precio y disponibilidad inmediata por WhatsApp.',
  },
  {
    num: '03',
    title: 'Coordina la entrega',
    desc: 'Elige tu empresa de transporte o la modalidad de entrega rápida en Lima.',
  },
  {
    num: '04',
    title: 'Recibe tu pedido',
    desc: 'Coordina los detalles de pago y seguimiento con nuestra atención directa.',
  },
];

export const defaultPdfDesign: PdfDesignSettings = {
  theme: 'tecruta_signature',
  layoutMode: 'two_per_page',
  fontScale: 'large',

  // Cover Page (Primera Página mejorada y 100% editable)
  showCoverPage: true,
  coverStyle: 'showcase_2x2',
  coverBrandPrefix: 'Tec',
  coverBrandAccent: 'Ruta',
  coverBadge: 'TECNOLOGÍA PARA TU DÍA A DÍA',
  coverTitleLine1: 'CATÁLOGO',
  coverTitleLine2: 'Productos disponibles',
  coverSubtitleLine1: 'Modelos, colores y presentaciones',
  coverSubtitleHighlight: 'en un solo lugar.',
  coverDescription:
    'Power banks, carga rápida, audio, conectividad y accesorios para equipar tu día.',
  coverWebsite: 'tecruta.com',
  coverStockNote: 'Solo productos y variantes con stock verificado.',
  coverShippingTitle: 'Envíos a todo el Perú',
  coverShippingText: 'Delivery en Lima, estaciones del tren y despachos nacionales.',
  showCoverWhatsappPills: true,
  showCoverShippingCard: true,
  showCoverProductLabels: true,
  coverProductIds: [],

  // Stock & Availability Branch
  showStockCount: true,
  stockDisplayMode: 'exact_count',
  showVariantStock: true,
  includeOutOfStock: false,

  // Product Card Visible Elements Branch
  showBrandBadge: true,
  brandBadgeStyle: 'pill_photo',
  showSku: true,
  skuPlacement: 'both',
  showDescription: true,
  descriptionMaxLines: 3,
  showSpecs: true,
  specsMaxCount: 3,
  specsStyle: 'boxed_rows',
  showPrices: true,
  currencySymbol: 'S/',
  exchangeRate: 3.75,
  showComparePrice: true,
  showDiscountBadge: true,
  showVariantsList: true,
  maxVariantsPerCard: 4,
  showCardActionButton: true,
  cardActionText: 'VER EN TIENDA >',
  cardActionTarget: 'store',

  // Structure, Scope Filter & Footer Branch
  scopeMode: 'all',
  includedBrands: [],
  includedSections: [],
  includedProductIds: [],
  autoAdaptTitleByScope: true,
  imageFormat: 'landscape_hd',
  imageProductIds: [],
  showIndexPage: true,
  showCategoryDividers: true,
  showIntroOutroBlocks: true,
  showPageFooter: true,
  showFooterWhatsapp: true,
  showFooterWeb: true,
  showFooterPageNumbers: true,
  footerCenterText: 'Envíos a todo el Perú · Precios en Soles (S/)',

  // Closing Page (Página Final mejorada y 100% editable)
  showClosingPage: true,
  closingHeaderTitle: 'CÓMO COMPRAR Y CANALES DE ATENCIÓN',
  closingHeaderSubtitle: 'Elige, consulta y coordina tu entrega.',
  closingMainTitle: 'Tu próximo pedido, en cuatro pasos.',
  showClosingSteps: true,
  closingStepStyle: 'elevated_cards',
  closingSteps: defaultClosingSteps,
  showClosingContactBanner: true,
  closingBannerTitle: 'CONTACTO Y ENTREGAS',
  showClosingWhatsappPills: true,
  closingShippingLabel1: 'Todo el Perú:',
  closingShippingText1: 'envío por la empresa de transporte de tu preferencia.',
  closingShippingLabel2: 'Lima:',
  closingShippingText2: 'delivery o punto fijo de una estación del tren, previa coordinación.',
  showClosingPaymentLine: true,
  closingPaymentLabel: 'Garantía y Pagos:',
  closingPaymentText: 'Yape, Plin, transferencia bancaria y garantía directa TecRuta.',
  showQrCodes: true,
  qrTargetType: 'website',
  qrCustomUrl: 'https://www.tecruta.com',
  qrCaption: 'tecruta.com',

  validityNote:
    'Precios expresados en Soles (S/) e incluyen garantía directa TecRuta. Enlaces interactivos en cada producto.',
  highlightWarranty: 'Garantía Oficial · Envíos diarios a Lima y todo el Perú',
};

export const defaults: Settings = {
  title: 'Tecnología para tu día a día.',
  subtitle:
    'Encuentra tu próxima conexión. Explora nuestros productos disponibles y elige la opción que va contigo.',
  logo: '',
  whatsapps: ['970855278', '919147293'],
  whatsappMessage: 'Hola TecRuta, quisiera consultar por un producto del catálogo.',
  shipping: 'Enviamos a todo el Perú mediante la empresa de transporte de tu preferencia.',
  lima: 'En Lima: delivery o entrega coordinada en un punto fijo de una estación del tren.',
  intro: [],
  outro: [],
  groups: seeds as Family[],
  hiddenIds: [],
  pdfDesign: defaultPdfDesign,
};

export const sections: [string, string, string][] = [
  ['power', 'Power banks', 'Energía que va contigo'],
  ['wall', 'Cargadores de pared', 'Más potencia, menos espera'],
  ['wireless', 'Carga inalámbrica', 'Conecta sin cables'],
  ['usb', 'Cables USB y Lightning', 'Cada conexión cuenta'],
  ['av', 'Cables de video y red', 'Imagen y conexión a otro nivel'],
  ['audio', 'Audífonos y audio', 'Tu mundo, a tu ritmo'],
  ['hubs', 'Hubs y adaptadores', 'Amplía tus posibilidades'],
  ['auto', 'Accesorios para auto', 'Tecnología en el camino'],
  ['track', 'Localizadores', 'Cerca de lo que importa'],
  ['access', 'Soportes y accesorios', 'Un espacio a tu medida'],
  ['devices', 'Equipos y almacenamiento', 'Herramientas para cada día'],
];

const knownImages = imageSources as Record<string, string>;

export function imageSource(p: Product): string {
  if (!p.image) return '';
  if (knownImages[p.id] && knownImages[p.id] === p.image) {
    return '/product-images/' + p.id + '.jpg';
  }
  if (/^https?:\/\//i.test(p.image) && p.id) {
    return '/api/image?id=' + encodeURIComponent(p.id);
  }
  return p.image;
}

export function clean(v: unknown): string {
  return String(v || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function norm(s: unknown): string {
  return clean(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export const money = (n: number, symbol = 'S/'): string =>
  `${symbol} ${Number(n || 0).toFixed(2)}`;

export const DEFAULT_EXCHANGE_RATE = 3.75;

export function isUsdCurrency(currencySymbol?: string): boolean {
  const s = (currencySymbol || '').trim().toUpperCase();
  return s === 'US$' || s === 'USD' || s.startsWith('US$');
}

export function resolveExchangeRate(rate?: number): number {
  const n = Number(rate);
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_EXCHANGE_RATE;
  return n;
}

export function convertCatalogPrice(
  pricePen: number,
  cfg?: Pick<PdfDesignSettings, 'currencySymbol' | 'exchangeRate'>
): number {
  const base = Number(pricePen || 0);
  if (isUsdCurrency(cfg?.currencySymbol)) {
    return base / resolveExchangeRate(cfg?.exchangeRate);
  }
  return base;
}

export function formatCatalogPrice(
  pricePen: number,
  cfg?: Pick<PdfDesignSettings, 'currencySymbol' | 'exchangeRate'>
): string {
  const sym = cfg?.currencySymbol || 'S/';
  return money(convertCatalogPrice(pricePen, cfg), sym);
}

export function syncFooterCurrencyText(
  footerText: string | undefined,
  currencySymbol: string
): string {
  const raw =
    typeof footerText === 'string' && footerText.trim().length > 0
      ? footerText
      : defaultPdfDesign.footerCenterText;
  if (isUsdCurrency(currencySymbol)) {
    return raw.replace(
      /Precios en Soles(?:\s*\([^)]*\))?/i,
      'Precios en Dólares (US$)'
    );
  }
  return raw.replace(
    /Precios en D[oó]lares(?:\s*\([^)]*\))?/i,
    'Precios en Soles (S/)'
  );
}

export const productUrl = (p: Product): string =>
  p.slug.startsWith('http')
    ? p.slug
    : 'https://www.tecruta.com/producto/' + encodeURIComponent(p.slug || p.id);

export function whatsapp(n: string, message: string): string {
  let s = n.replace(/\D/g, '');
  if (s.length === 9) s = '51' + s;
  return 'https://wa.me/' + s + '?text=' + encodeURIComponent(message);
}

export function validWhatsapps(list: string[] | undefined | null): string[] {
  if (!Array.isArray(list)) return [];
  return list
    .map((n) => String(n || '').replace(/\D/g, ''))
    .filter((digits) => digits.length >= 3);
}

export function formatPhoneDisplay(n: string): string {
  const digits = n.replace(/\D/g, '').replace(/^51(\d{9})$/, '$1');
  if (digits.length === 9) {
    return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  }
  return digits;
}

export function spec(p: Product, key: string): string {
  const target = norm(key).replace(/:+$/, '').trim();
  return clean(
    p.specifications?.find((s) => norm(s.label).replace(/:+$/, '').trim() === target)?.value
  );
}

function extractColorFromTitle(name: string): string {
  const n = norm(name);
  const colorMap: [RegExp, string][] = [
    [/\b(gris espacial|space gray)\b/, 'Gris espacial'],
    [/\b(gris titanio)\b/, 'Gris titanio'],
    [/\b(gris claro)\b/, 'Gris claro'],
    [/\b(gris plata)\b/, 'Gris plata'],
    [/\b(negro jade)\b/, 'Negro jade'],
    [/\b(blanco plateado)\b/, 'Blanco plateado'],
    [/\b(pink blue|rosa\s*\/\s*azul)\b/, 'Rosa / azul'],
    [/\b(purple|purpura|morado)\b/, 'Púrpura'],
    [/\b(black|negro|negros)\b/, 'Negro'],
    [/\b(white|blanco)\b/, 'Blanco'],
    [/\b(silver|plateado|plata)\b/, 'Plateado'],
    [/\b(gray|grey|gris)\b/, 'Gris'],
    [/\b(pink|rosa|rosado)\b/, 'Rosa'],
    [/\b(blue|azul|celeste)\b/, 'Azul'],
    [/\b(orange|naranja)\b/, 'Naranja'],
    [/\b(beige|tan)\b/, 'Beige'],
  ];
  for (const [re, labelText] of colorMap) {
    if (re.test(n)) return labelText;
  }
  return '';
}

function extractLengthFromTitle(name: string): string {
  const m = clean(name).match(/\b(\d+(?:[.,]\d+)?\s*(?:m|cm|metros?|metro))\b/i);
  if (!m) return '';
  return m[1]
    .replace(/\s+/g, ' ')
    .replace(/metros?/i, 'm')
    .replace(/(\d)(m|cm)$/i, '$1 $2')
    .toLowerCase();
}

export function label(p: Product, labels: Record<string, string> = {}): string {
  if (labels[p.id]) return labels[p.id];
  if (norm(p.name).includes('star rail')) return 'Edición Honkai: Star Rail';
  const color = (spec(p, 'Color') || extractColorFromTitle(p.name))
    .replace(/^Purple$/i, 'Púrpura')
    .replace(/^Space Gray$/i, 'Gris espacial')
    .replace(/^Pink Blue$/i, 'Rosa / azul');
  const len =
    spec(p, 'Longitud del cable') || spec(p, 'Longitud') || extractLengthFromTitle(p.name);
  const parts = [color, len].filter(Boolean);
  return parts.join(' · ') || p.sku || p.name;
}

export function isStandaloneCable(p: Product): boolean {
  const n = norm(p.name || '');
  const head = n.split(/\s+para\s+/)[0] || n;

  // If the product title or head explicitly identifies as a charger, power bank, dock, hub, enclosure, or case/stand, it is NOT a cable!
  if (
    /cargador|charger|power ?bank|bateria|banco de|central portatil|estuche|soporte|docking|hub|adaptador|\bups\b|sistema de alimentacion|memoria|carcasa|enclosure/.test(
      head
    )
  ) {
    return false;
  }

  const withoutBrand = head
    .replace(/^(ugreen|anker|hoco\.?|borofone|cuktech|remax|baseus|xiaomi|redmi)\s+/i, '')
    .trim();

  if (/^cable\b/.test(withoutBrand) || /^cable\b/.test(head)) return true;
  if (/^\d+(?:[.,]\d+)?\s*m\b.*cable\b/.test(withoutBrand)) return true;
  if (/^usb[- ]?[ca]\s+a\s+usb[- ]?[ca].*cable\b/.test(withoutBrand)) return true;
  if (/^redondo\b.*cable\b/.test(withoutBrand)) return true;
  if (/^x\s*honkai:?\s*star\s*rail\s*cable\b/.test(withoutBrand)) return true;

  const sku = norm(p.sku || '');
  if (
    /^(l5\d\d|us\d\d|hd\d\d|dp\d\d|nw\d\d|atc\d|ctc\d|ed\d\d|mm\d\d|a8060|a81f6|bx123)/.test(sku) &&
    !/^us3000/.test(sku)
  ) {
    return true;
  }
  return false;
}

export function classify(p: Product): string {
  if (p.customSection && sections.some((s) => s[0] === p.customSection)) {
    return p.customSection;
  }
  const n = norm(p.name || '');
  // Extract primary subject BEFORE compatibility tail ("para Smartphone, Laptop, PC y Power Bank", "para Auriculares", etc.)
  const head = n.split(/\s+para\s+/)[0] || n;
  const c = norm(p.category || '');
  const sku = norm(p.sku || '');
  const tipo = norm(
    (p.specifications || [])
      .filter((s) => /tipo/i.test(s.label))
      .map((s) => s.value)
      .join(' ')
  );
  const full = `${n} ${tipo}`;

  // 1. Car accessories (Cargadores de auto, soportes de auto/rejilla/ventosa, CarPlay)
  const isCarItem =
    ['electronica-de-automoviles-y-gps', 'cargadores-y-soportes-para-auto'].includes(c) ||
    /cargador.*(auto|coche|carro|mechero)|(auto|coche|carro|mechero).*cargador|para auto|de auto|de coche|del coche|para carro|en el auto|carplay|android auto|mechero|rejilla de aire|ventilacion de coche|portatelefonos.*ventosa/.test(
      full
    ) ||
    (/^ec\d/.test(sku) && !/power ?bank|bateria/.test(n));
  if (isCarItem) return 'auto';

  // 2. Trackers / Smart Finders (Localizadores)
  if (
    ['gps', 'rastreadores', 'localizadores-bluetooth'].includes(c) ||
    /rastreador|localizador|smart finder|finetrack|fine track|smart tag|\bfinder\b|smart cat tracker/.test(
      full
    )
  ) {
    return 'track';
  }

  // 3. Organizer bags, cases, mousepads, mice, stands, tripods, selfie sticks, stylus pens, screwdrivers, webcams, coolers, combos (Soportes y accesorios)
  if (
    /camara web|webcam|mousepad|alfombrilla|palo selfie|selfie stick|tripode|destornillador|destornilladores|refrigerador.*telefono|cooler para celular|puntero laser|combo.*honkai/.test(
      full
    ) ||
    /^(soporte|estuche|bolsa|mochila|mousepad|alfombrilla|mouse|raton|palo selfie|selfie stick|tripode|puntero|lapiz|set de destornilladores|camara web|refrigerador)\b/.test(
      head
    ) ||
    (/^lp\d\d|^bg\d\d|^cy\d\d|^mu\d\d|^m57\d|^ap03|^gm76|^tr-combo/.test(sku) &&
      !/cargador|cable|power ?bank/.test(head))
  ) {
    return 'access';
  }

  // 4. Genuine Standalone Cables (USB/Lightning vs Video/Red) — checked before power banks so cables that say "para ... Power Bank" never leak into Power Banks
  if (isStandaloneCable(p)) {
    return /hdmi|displayport|\bdp\b|vga|dvi|cable de red|cable red |ethernet|rj45|cat ?[678]|fibra optica|auxiliar|3\.5 ?mm|rca|xlr|toslink/.test(
      full
    )
      ? 'av'
      : 'usb';
  }

  // 5. Audio (Audífonos, parlantes, micrófonos)
  const isAudioItem =
    ['auriculares-inalambricos', 'altavoces-bluetooth'].includes(c) ||
    /microfono|audifonos|auriculares|altavoz|parlante|earbuds|hitune|soundcore|fitbuds|clipbuds|\bbuds\b|sound pocket/.test(
      full
    );
  if (
    isAudioItem &&
    !/adaptador|convertidor|receptor|transmisor|audio jack|jack 3[,.]5|3[,.]5\s*mm/.test(full) &&
    !/^adaptador\b/i.test(head)
  ) {
    return 'audio';
  }

  // 6. Power banks / Baterías externas (Baterías portátiles, bancos de energía, centrales portátiles)
  const isPowerBank =
    c === 'baterias-externas' ||
    /bateria (externa|portatil|movil|recargable)|power ?bank|banco de (energia|potencia)|central portatil/.test(
      full
    ) ||
    /bateria externa|power ?bank|bateria portatil|banco de energia/.test(tipo) ||
    /^(bateria|power ?bank|banco de|central portatil|\d+mah)/.test(head) ||
    (/\b(10000|20000|25000|48000)\s*mah\b/.test(n) &&
      !/cargador|charger/.test(head) &&
      !/auricular|audifono/.test(n)) ||
    (/^pb\d|^lpb\d|^wpb\d/.test(sku) && !/^w7\d\d/.test(sku));
  if (isPowerBank) return 'power';

  // 7. Wireless charging (Cargadores inalámbricos de mesa/soporte/inducción)
  const isWirelessItem =
    /cargador inalambrico|estacion de carga inalambrica|cargador magflow|cargador de induccion|cocina de induccion|plataforma de carga inalambrica/.test(
      full
    ) ||
    (/^w7\d\d/.test(sku) && !isPowerBank);
  if (isWirelessItem) return 'wireless';

  // 8. Wall Chargers (Cargadores de pared, estaciones GaN, cubos de carga)
  const isWallCharger =
    c === 'cargadores' ||
    /cargador|charger|enchufe|estacion de carga|adaptador de corriente/.test(full);
  if (isWallCharger) return 'wall';

  // 9. Devices & storage (Carcasas SSD, adaptadores SSD M.2, memorias USB, laptops)
  if (
    ['portatiles', 'tabletas', 'iphone', 'almacenamiento-y-unidades'].includes(c) ||
    /\bups\b|sistema de alimentacion ininterrumpida|carcasa para ssd|caja externa.*ssd|enclosure.*ssd|adaptador.*ssd m\.2|memoria usb|pendrive|tarjeta micro ?sd|^laptop |^tablet |^iphone /.test(
      full
    )
  ) {
    return 'devices';
  }

  // 10. Hubs & adapters (Hubs USB-C, adaptadores USB-C a HDMI/RJ45/Jack 3.5mm, docking, capturadoras)
  if (
    /hub|adaptador|convertidor|lector de tarjetas|switch hdmi|kvm|docking|estacion de acoplamiento|tarjeta de captura|receptor bluetooth|transmisor bluetooth|extensor hdmi|audio jack|jack 3[,.]5|3[,.]5\s*mm/.test(
      full
    ) ||
    /^adaptador\b/i.test(head)
  ) {
    return 'hubs';
  }

  // 11. Accessories fallback (Soportes y accesorios)
  return 'access';
}

export function displayBrand(p: Product): string {
  const n = norm(p.name);
  for (const [key, value] of [
    ['borofone', 'BOROFONE'],
    ['remax', 'REMAX'],
    ['acefast', 'ACEFAST'],
    ['memoria hp', 'HP'],
    ['memoria usb 64gb hp', 'HP'],
    ['redmi', 'Xiaomi'],
  ]) {
    if (n.includes(key)) return value;
  }
  if (n.includes('memoria') && norm(spec(p, 'Fabricante')) === 'hp') return 'HP';
  if (/^arker$/i.test(p.brand) || /\barker\b/i.test(p.name)) return 'Anker';
  if (/^hoco\.?$/i.test(p.brand)) return 'Hoco';
  if (/^cuktech$/i.test(p.brand)) return 'CUKTECH';
  return p.brand || 'TecRuta';
}

function isWeakRelativeDescription(sd: string): boolean {
  const s = norm(sd);
  if (!s || s.length < 48) return true;
  return /^(otra |misma |version |opcion |igual |compatible con |buena potencia|gran capacidad|carga en ambos|cable siempre|maxima capacidad|capacidad compacta|diseno abierto|sonido potente|cancelacion activa)/.test(
    s
  );
}

function buildCleanDescriptionFromFull(p: Product): string {
  const rawFull = clean(p.description || '');
  const rawShort = clean(p.shortDescription || '');
  if (!isWeakRelativeDescription(rawShort)) {
    return rawShort.replace(/\s*\/color\s+\w+$/i, '').trim();
  }
  if (!rawFull) return rawShort || clean(p.name);

  // If full description has bullet points "• Title: Detail", extract a clean 1-2 sentence summary
  if (rawFull.includes('•')) {
    const bullets = rawFull
      .split('•')
      .map((b) => clean(b))
      .filter(Boolean);
    const cleanedParts = bullets.slice(0, 2).map((b) => {
      const colonIdx = b.indexOf(':');
      if (colonIdx > 0 && colonIdx < 45) {
        return b.slice(colonIdx + 1).trim();
      }
      return b;
    });
    const combined = cleanedParts.join(' ').trim();
    if (combined.length >= 45) {
      return combined.length > 230 ? combined.slice(0, 225).replace(/\s+\S*$/, '') + '.' : combined;
    }
  }

  return rawFull.length > readMaxLen()
    ? rawFull.slice(0, 225).replace(/\s+\S*$/, '') + '.'
    : rawFull;
}

function readMaxLen(): number {
  return 230;
}

export function sanitizeProduct(p: Product): Product {
  const brand = displayBrand(p);

  // Clean duplicate words in name like "20000mAh 20000mAh"
  let cleanedName = p.name ? p.name.replace(/\b(20000\s*mAh)\s+\1\b/gi, '$1') : p.name;
  if (cleanedName && /\bArker\b/i.test(cleanedName)) {
    cleanedName = cleanedName.replace(/\bArker\b/gi, 'Anker');
  }
  if (p.sku === 'PB2030MI') {
    cleanedName = cleanedName.replace(/\btan\b/i, 'Tan');
  }
  if (p.sku === 'PB2033') {
    cleanedName = cleanedName.replace(/\bazul\b/i, 'Azul');
  }

  if (
    p.sku === 'X757-25873' &&
    norm(p.name).includes('100') &&
    norm(p.shortDescription || '').includes('30w')
  ) {
    return {
      ...p,
      name: cleanedName,
      brand,
      shortDescription:
        'Cargador de pared UGREEN Nexode Pro X757 de 100W con tecnología GaNInfinity, 3 puertos (2x USB-C + 1x USB-A) y carga rápida para MacBook Pro, laptops, tablets y celulares.',
      specifications: [
        { label: 'Potencia máxima', value: '100W PD 3.0 / PPS' },
        { label: 'Tecnología', value: 'GaNInfinity (nitruro de galio)' },
        { label: 'Puertos', value: '2 × USB-C y 1 × USB-A' },
        { label: 'Carga simultánea', value: 'Hasta 3 dispositivos' },
      ],
    };
  }

  if (
    p.sku === 'BHR08JTGL' ||
    (norm(p.name).includes('buds') && norm(p.shortDescription || '').includes('ugreen x honkai'))
  ) {
    return {
      ...p,
      name: cleanedName,
      brand,
      shortDescription:
        'Audífonos inalámbricos Xiaomi REDMI Buds 8 Active con driver titanizado de 14.2 mm, cancelación de ruido en llamadas por IA con doble micrófono y hasta 37 horas de batería.',
    };
  }

  if (p.sku === 'PB537-95178B' || norm(p.name).includes('pb537')) {
    return {
      ...p,
      name: cleanedName,
      brand,
      shortDescription:
        'Power Bank UGREEN Nexode de 20.000 mAh con potencia de hasta 55W, cable USB-C integrado de alta durabilidad y carga simultánea para 3 dispositivos.',
    };
  }

  if (p.sku === 'PB507-75131B' || norm(p.name).includes('pb507')) {
    return {
      ...p,
      name: cleanedName,
      brand,
      shortDescription:
        'Power bank UGREEN ultracompacto de 10.000 mAh con carga rápida PD de 20W, modo de baja corriente para audífonos y pantalla LED de nivel de batería.',
    };
  }

  let improvedShort = buildCleanDescriptionFromFull(p);
  if (improvedShort) {
    improvedShort = improvedShort.replace(/^['"`\s]+|['"`\s,]+$/g, '').trim();
    improvedShort = improvedShort.replace(/\s*,\s*siendo\.?$/i, '.').trim();
  }

  return {
    ...p,
    name: cleanedName,
    brand,
    shortDescription: improvedShort || p.shortDescription,
  };
}

const SEED_GROUP_MAP = new Map((seeds as Family[]).map((g) => [g.id, g]));
const BANNED_SEED_PRODUCT_IDS: Record<string, Set<string>> = {
  'family-21': new Set(['cmugmowuc003cdq5d5r3983bc']),
  'family-22': new Set(['cmvmygk5w000efxauiwe4j7uu']),
  'family-24': new Set(['cmugmrjdk00omdq5dwyrnajvn']),
  'family-25': new Set(['cmugmriqq00oidq5d75943372']),
};

const DEPRECATED_COLLAPSED_FAMILY_IDS = new Set([
  'family-0',
  'family-1',
  'family-2',
  'family-3',
  'family-4',
  'family-5',
  'family-8',
  'family-29',
]);

/**
 * Sanitizes product families so repurposed API product IDs (e.g. an Anker cable ID
 * inside a UGREEN charger family) are automatically ejected into their own standalone
 * cards in their true category and brand, and color-collapsed families are dismantled
 * so standalone store products each get a dedicated full card.
 */
export function sanitizeGroups(groups: Family[], products: Product[]): Family[] {
  const prodMap = new Map(products.map((p) => [p.id, p]));
  return (groups || [])
    .filter((f) => !DEPRECATED_COLLAPSED_FAMILY_IDS.has(f.id))
    .map((f) => {
    const banned = BANNED_SEED_PRODUCT_IDS[f.id];
    const seedDef = SEED_GROUP_MAP.get(f.id);
    let ids = (f.productIds || []).filter((id) => !banned || !banned.has(id));

    const resolved = ids.map((id) => prodMap.get(id)).filter((p): p is Product => !!p);
    if (resolved.length > 1) {
      const titleNorm = norm(f.title);
      const brandMatch = resolved.find((p) => titleNorm.includes(norm(displayBrand(p))));
      const targetBrand = brandMatch
        ? norm(displayBrand(brandMatch))
        : norm(displayBrand(resolved[0]));

      const primaryProduct =
        resolved.find((p) => norm(displayBrand(p)) === targetBrand) || resolved[0];
      const expectedSection =
        (f.section && sections.some((s) => s[0] === f.section) ? f.section : '') ||
        (seedDef?.section && sections.some((s) => s[0] === seedDef.section)
          ? seedDef.section
          : '') ||
        classify(primaryProduct);

      const coherentIds = ids.filter((id) => {
        const p = prodMap.get(id);
        if (!p) return true;
        const sameBrand = norm(displayBrand(p)) === targetBrand;
        const sameSection = classify(p) === expectedSection;
        return sameBrand && sameSection;
      });

      if (coherentIds.length > 0) {
        ids = coherentIds;
      }
    }

    return {
      ...f,
      productIds: ids,
      description: f.description || seedDef?.description || '',
      section: f.section || seedDef?.section || '',
      labels: { ...(seedDef?.labels || {}), ...(f.labels || {}) },
    };
  });
}

export function cardsFor(
  products: Product[],
  settings: Settings,
  includeOutOfStock = false
): Card[] {
  const available = products
    .filter(
      (p) =>
        (includeOutOfStock ? p.stock >= 0 : p.stock > 0) &&
        p.price > 0 &&
        !settings.hiddenIds.includes(p.id)
    )
    .map((p) => sanitizeProduct(p));
  const map = new Map(available.map((p) => [p.id, p]));
  const used = new Set<string>();
  const cards: Card[] = [];
  const cleanGroups = sanitizeGroups(settings.groups || [], available);

  for (const f of cleanGroups) {
    let variants = f.productIds
      .map((id) => map.get(id))
      .filter((p): p is Product => !!p && !used.has(p.id));
    if (!variants.length) continue;
    variants.forEach((p) => used.add(p.id));
    if (f.deduplicate) variants = [variants.sort((a, b) => b.stock - a.stock)[0]];
    const primary = variants[0];
    const section =
      f.section && sections.some((s) => s[0] === f.section) ? f.section : classify(primary);
    const bestVariantForDesc =
      variants.find((v) => !isWeakRelativeDescription(v.shortDescription || '')) || primary;
    cards.push({
      id: f.id,
      title: variants.length > 1 && f.title ? f.title : clean(primary.name),
      description:
        variants.length > 1 && f.description
          ? f.description
          : clean(bestVariantForDesc.shortDescription || bestVariantForDesc.description),
      section,
      variants,
      labels: f.labels || {},
    });
  }

  for (const p of available) {
    if (!used.has(p.id)) {
      cards.push({
        id: p.id,
        title: clean(p.name),
        description: clean(p.shortDescription || p.description),
        section: classify(p),
        variants: [p],
        labels: {},
      });
    }
  }

  return cards.sort(
    (a, b) =>
      sections.findIndex((x) => x[0] === a.section) -
        sections.findIndex((x) => x[0] === b.section) || a.title.localeCompare(b.title, 'es')
  );
}

export function samePrice(c: Card): boolean {
  return new Set(c.variants.map((p) => Number(p.price).toFixed(2))).size === 1;
}

export function facts(p: Product, maxCount = 3): { label: string; value: string }[] {
  const skip =
    /^(marca|fabricante|modelo|codigo|codigo del fabricante|numero de parte|p\/n|sku|color|longitud|longitud del cable|garantia)$/;
  const results: { label: string; value: string }[] = [];
  const seenLabels = new Set<string>();
  const seenValues = new Set<string>();

  const pushSpec = (labelStr: string, valStr: string) => {
    if (results.length >= maxCount) return;
    let rawLabel = clean(labelStr).replace(/:+$/, '').trim();
    const rawValue = clean(valStr).replace(/^x(\d+\s*W\b)/i, '$1');
    if (!rawLabel || rawValue.length <= 1 || rawValue.length >= 220) return;

    let labelNorm = norm(rawLabel);
    if (skip.test(labelNorm)) return;

    const valueNorm = norm(rawValue);
    if (seenValues.has(valueNorm)) return;

    // Handle duplicate "Tipo de producto" in API where the 2nd entry is actually wattage/power
    if (seenLabels.has(labelNorm)) {
      if (
        labelNorm === 'tipo de producto' &&
        /\d+\s*(w|v|a|mah|gbps|hz)\b/i.test(rawValue)
      ) {
        rawLabel = 'Potencia máxima';
        labelNorm = norm(rawLabel);
      } else {
        return;
      }
    }

    if (seenLabels.has(labelNorm)) return;
    seenLabels.add(labelNorm);
    seenValues.add(valueNorm);
    results.push({ label: rawLabel, value: rawValue });
  };

  for (const s of p.specifications || []) {
    pushSpec(s.label, s.value);
    if (results.length >= maxCount) break;
  }

  // Fallback 1: If API product only had Marca/Modelo/Color in specifications, extract structured bullet specs from p.description
  if (results.length === 0 && p.description && p.description.includes('•')) {
    const bullets = p.description
      .split('•')
      .map((b) => clean(b))
      .filter(Boolean);
    for (const b of bullets) {
      const colonIdx = b.indexOf(':');
      if (colonIdx > 2 && colonIdx <= 48) {
        const rawBLabel = b.slice(0, colonIdx).trim().replace(/^•\s*/, '').replace(/:+$/, '').trim();
        const rawBVal = b.slice(colonIdx + 1).trim();

        // 1. Wattage / Power
        if (
          /potencia|salida|carga|gan/i.test(rawBLabel) &&
          /\b(\d+(?:\.\d+)?\s*W(?:\s*Max)?)\b/i.test(rawBLabel + ' ' + rawBVal)
        ) {
          const w = (rawBLabel + ' ' + rawBVal).match(/\b(\d+(?:\.\d+)?\s*W(?:\s*Max)?)\b/i)![1];
          const isGan = /gan/i.test(rawBLabel) || /gan/i.test(rawBVal);
          const pdMatch = rawBVal.match(/PD\s*3\.[01]/i);
          const pd = pdMatch ? ` (${pdMatch[0]})` : '';
          pushSpec('Potencia máxima', `${w}${isGan ? ' GaN' : ''}${pd}`);
          if (results.length >= maxCount) break;
          continue;
        }

        // 2. Battery Capacity
        if (
          /capacidad|bater[ií]a|powerbank/i.test(rawBLabel) &&
          /\b(\d{4,5}\s*mAh)\b/i.test(rawBLabel + ' ' + rawBVal)
        ) {
          const c = (rawBLabel + ' ' + rawBVal).match(/\b(\d{4,5}\s*mAh)\b/i)![1];
          pushSpec('Capacidad de batería', c);
          if (results.length >= maxCount) break;
          continue;
        }

        // 3. Qi2 / Wireless Charging
        if (/qi2|inal[aá]mbric/i.test(rawBLabel)) {
          const wMatch = (rawBLabel + ' ' + rawBVal).match(/\b(\d+(?:\.\d+)?\s*W)\b/i);
          pushSpec('Carga inalámbrica', `${wMatch ? wMatch[1] + ' ' : ''}Magnética Qi2 / MagSafe`);
          if (results.length >= maxCount) break;
          continue;
        }

        // 4. Integrated / Retractable Cable
        if (/cable.*integrad|cable.*retr[aá]ctil/i.test(rawBLabel)) {
          const lenMatch = (rawBLabel + ' ' + rawBVal).match(/\b(\d+\s*cm)\b/i);
          const isRetract = /retr[aá]ctil/i.test(rawBLabel) || /retr[aá]ctil/i.test(rawBVal);
          pushSpec('Cable integrado', `${lenMatch ? lenMatch[1] + ' ' : ''}${isRetract ? 'Retráctil USB-C' : 'USB-C integrado'}`);
          if (results.length >= maxCount) break;
          continue;
        }

        // 5. Screen / Display
        if (/pantalla|display/i.test(rawBLabel)) {
          if (/liquid retina|super retina|oled|ips|amoled/i.test(rawBLabel + ' ' + rawBVal)) {
            const screenType = (rawBLabel + ' ' + rawBVal).match(/\b(Liquid Retina(?: XDR)?|Super Retina XDR OLED|AMOLED|OLED|IPS)\b/i);
            pushSpec('Pantalla', screenType ? screenType[1] : 'Retina de alta resolución');
          } else if (/tft/i.test(rawBLabel + ' ' + rawBVal)) {
            pushSpec('Pantalla', 'TFT digital a color');
          } else {
            pushSpec('Pantalla', 'LED digital en tiempo real');
          }
          if (results.length >= maxCount) break;
          continue;
        }

        // 6. Aviation / TSA Travel Approval
        if (/aviaci[oó]n|tsa|vuelo/i.test(rawBLabel)) {
          pushSpec('Certificación de viaje', 'Aprobada por TSA para equipaje de mano');
          if (results.length >= maxCount) break;
          continue;
        }

        // 7. Multiport charging (only when ports are mentioned)
        if (
          /puertos|\b\d+\s*en\s*1\b/i.test(rawBLabel) &&
          /puerto|salida|carga|usb|enchufe/i.test(rawBLabel + ' ' + rawBVal)
        ) {
          const pMatch = (rawBLabel + ' ' + rawBVal).match(/\b(\d+\s*en\s*1|\d+\s*puertos)\b/i);
          pushSpec('Puertos de carga', pMatch ? pMatch[1] : 'Múltiples salidas USB');
          if (results.length >= maxCount) break;
          continue;
        }

        // 8. General clean spec: clean label & truncate gracefully at word boundaries without breaking decimals or quotes
        let cleanL = rawBLabel.replace(/\s*\([^)]*\)/g, '').trim();
        if (cleanL.length > 28) cleanL = cleanL.slice(0, 26).replace(/\s+[^\s]*$/, '').trim();

        let cleanV = rawBVal;
        if (cleanV.length > 65) {
          const sentenceEnd = cleanV.search(/\.\s+[A-ZÁÉÍÓÚ]/);
          if (sentenceEnd > 15 && sentenceEnd <= 65) {
            cleanV = cleanV.slice(0, sentenceEnd).trim();
          } else {
            cleanV = cleanV.slice(0, 60).replace(/\s+[^\s]*$/, '').trim();
          }
        }
        cleanV = cleanV.replace(/\s+(?:de|en|un|una|para|con|el|la|los|las|y|o|al|del)$/i, '').trim();
        if (cleanV.includes('(') && !cleanV.includes(')')) cleanV += ')';

        pushSpec(cleanL, cleanV);
        if (results.length >= maxCount) break;
      }
    }
  }

  // Fallback 2: Extract key technical specs from product name / attributes if still empty
  if (results.length === 0) {
    const text = `${p.name} ${p.shortDescription || ''}`;
    const capMatch = text.match(/\b(\d{4,5}\s*mAh)\b/i);
    if (capMatch) pushSpec('Capacidad', capMatch[1]);
    const wattMatch = text.match(/\b(\d{1,3}(?:[.,]\d+)?\s*W(?:\s*Max)?)\b/i);
    if (wattMatch) pushSpec('Potencia máxima', wattMatch[1]);
    const ampMatch = text.match(/\b(\d+(?:[.,]\d+)?\s*A)\b/i);
    if (ampMatch) pushSpec('Corriente máxima', ampMatch[1]);
    const connMatch = text.match(
      /\b(USB-C a USB-C|USB-A a USB-C|USB-A a Lightning|USB-C a Lightning|HDMI 2\.1|DisplayPort a HDMI|Bluetooth\s*\d\.\d)\b/i
    );
    if (connMatch) pushSpec('Interfaz / Conexión', connMatch[1]);
    const lenVal = spec(p, 'Longitud') || extractLengthFromTitle(p.name);
    if (lenVal) pushSpec('Longitud', lenVal);
  }

  return results;
}

export function computeAdaptiveSpecMetrics(
  specs: { label: string; value: string }[],
  specsMaxCount = 3,
  isCompact = false
): {
  visibleSpecs: { label: string; value: string; fullText: string; isLong: boolean }[];
  fontSizePx: number;
  lineHeight: number;
} {
  const visibleSpecs = specs.slice(0, specsMaxCount).map((s) => {
    const fullText = `${clean(s.label)}: ${clean(s.value)}`;
    return {
      label: clean(s.label),
      value: clean(s.value),
      fullText,
      isLong: fullText.length > 38,
    };
  });
  const maxLen = visibleSpecs.reduce((m, s) => Math.max(m, s.fullText.length), 0);
  const count = visibleSpecs.length;

  let fontSizePx = 9.5;
  let lineHeight = 1.28;

  if (isCompact) {
    fontSizePx = maxLen > 50 || count >= 4 ? 7.6 : 8.2;
    lineHeight = 1.2;
  } else if (count >= 5 || maxLen > 65) {
    fontSizePx = 8.2;
    lineHeight = 1.22;
  } else if (count === 4 || maxLen > 42) {
    fontSizePx = 8.7;
    lineHeight = 1.24;
  }

  return { visibleSpecs, fontSizePx, lineHeight };
}

export function formatStockBadgeText(
  totalStock: number,
  cfg: Pick<PdfDesignSettings, 'showStockCount' | 'stockDisplayMode'>
): string | null {
  if (!cfg.showStockCount) return null;
  if (totalStock <= 0) return 'BAJO PEDIDO';
  if (cfg.stockDisplayMode === 'available_only') return 'DISPONIBLE EN STOCK';
  if (cfg.stockDisplayMode === 'low_stock_alert') {
    return totalStock <= 3 ? `¡ÚLTIMAS ${totalStock} UNID.!` : 'DISPONIBLE EN STOCK';
  }
  return `EN STOCK (${totalStock} unid.)`;
}

export function pickCoverShowcaseProducts(
  cards: Card[],
  allProducts: Product[] = [],
  customIds: string[] = []
): Product[] {
  const chosen: Product[] = [];
  const seen = new Set<string>();
  const scopedIds = new Set(cards.flatMap((c) => c.variants.map((v) => v.id)));

  for (const id of customIds) {
    const found = allProducts.find(
      (p) => p.id === id && p.image && (scopedIds.size === 0 || scopedIds.has(p.id))
    );
    if (found && !seen.has(found.id)) {
      chosen.push(found);
      seen.add(found.id);
    }
    if (chosen.length >= 4) return chosen;
  }

  // Pick diverse flagship products from different sections with images
  const preferredSections = ['power', 'audio', 'usb', 'wall', 'wireless', 'hubs'];
  for (const sec of preferredSections) {
    const card = cards.find(
      (c) => c.section === sec && c.variants[0]?.image && !seen.has(c.variants[0].id)
    );
    if (card) {
      chosen.push(card.variants[0]);
      seen.add(card.variants[0].id);
    }
    if (chosen.length >= 4) return chosen;
  }

  for (const c of cards) {
    const v = c.variants[0];
    if (v && v.image && !seen.has(v.id)) {
      chosen.push(v);
      seen.add(v.id);
    }
    if (chosen.length >= 4) break;
  }

  return chosen.slice(0, 4);
}

export function availableBrandsFor(
  cards: Card[]
): { brand: string; cardCount: number; variantCount: number }[] {
  const map = new Map<string, { brand: string; cardCount: number; variantCount: number }>();
  for (const c of cards) {
    const brandsInCard = new Set<string>();
    for (const v of c.variants) {
      const b = displayBrand(v);
      brandsInCard.add(b);
      const entry = map.get(b) || { brand: b, cardCount: 0, variantCount: 0 };
      entry.variantCount += 1;
      map.set(b, entry);
    }
    for (const b of brandsInCard) {
      const entry = map.get(b);
      if (entry) entry.cardCount += 1;
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => b.cardCount - a.cardCount || a.brand.localeCompare(b.brand, 'es')
  );
}

export function filterCardsByScope(
  allCards: Card[],
  cfg: Pick<
    PdfDesignSettings,
    'scopeMode' | 'includedBrands' | 'includedSections' | 'includedProductIds'
  >
): Card[] {
  const mode = cfg.scopeMode || 'all';
  const brands = Array.isArray(cfg.includedBrands) ? cfg.includedBrands : [];
  const secs = Array.isArray(cfg.includedSections) ? cfg.includedSections : [];
  const prodIds = Array.isArray(cfg.includedProductIds) ? cfg.includedProductIds : [];

  const sortBySection = (list: Card[]) =>
    list.sort(
      (a, b) =>
        sections.findIndex((x) => x[0] === a.section) -
          sections.findIndex((x) => x[0] === b.section) || a.title.localeCompare(b.title, 'es')
    );

  if (mode === 'brand' && brands.length > 0) {
    const normBrands = new Set(brands.map((b) => norm(b)));
    const filtered = allCards
      .map((c) => {
        const matchingVariants = c.variants.filter((v) =>
          normBrands.has(norm(displayBrand(v)))
        );
        if (matchingVariants.length === 0) return null;
        if (matchingVariants.length === c.variants.length) return c;
        const primary = matchingVariants[0];
        return {
          ...c,
          title: matchingVariants.length === 1 ? clean(primary.name) : c.title,
          description: clean(primary.shortDescription || primary.description) || c.description,
          section: classify(primary),
          variants: matchingVariants,
        };
      })
      .filter((c): c is Card => c !== null);
    return sortBySection(filtered);
  }

  if (mode === 'category' && secs.length > 0) {
    return allCards.filter((c) => secs.includes(c.section));
  }

  if (mode === 'products' && prodIds.length > 0) {
    const idSet = new Set(prodIds);
    const filtered = allCards
      .map((c) => {
        if (idSet.has(c.id)) return c;
        const matchingVariants = c.variants.filter((v) => idSet.has(v.id));
        if (matchingVariants.length === 0) return null;
        const primary = matchingVariants[0];
        return {
          ...c,
          title: matchingVariants.length === 1 ? clean(primary.name) : c.title,
          description:
            matchingVariants.length === 1
              ? clean(primary.shortDescription || primary.description) || c.description
              : c.description,
          section: classify(primary),
          variants: matchingVariants,
        };
      })
      .filter((c): c is Card => c !== null);
    return sortBySection(filtered);
  }

  // When mode is 'all', always return all cards without filtering by any leftover sections or brands
  return allCards;
}

export function resolveEffectiveCoverCopy(
  cfg: PdfDesignSettings,
  scopedCards: Card[]
): {
  line1: string;
  line2: string;
  badge: string;
  description: string;
  fileSlug: string;
  scopeSummary: string;
} {
  const mode = cfg.scopeMode || 'all';
  const brands = Array.isArray(cfg.includedBrands) ? cfg.includedBrands : [];
  const secs = Array.isArray(cfg.includedSections) ? cfg.includedSections : [];
  const prodIds = Array.isArray(cfg.includedProductIds) ? cfg.includedProductIds : [];
  const auto = cfg.autoAdaptTitleByScope !== false;

  const baseLine1 = (cfg.coverTitleLine1 || '').trim() || 'CATÁLOGO';
  const rawLine2 = (cfg.coverTitleLine2 || '').trim();
  const baseLine2 =
    !rawLine2 || rawLine2.toUpperCase() === 'DISPONIBLES'
      ? 'Productos disponibles'
      : rawLine2;
  const baseBadge = cfg.coverBadge || 'TECNOLOGÍA PARA TU DÍA A DÍA';
  const baseDesc =
    cfg.coverDescription ||
    'Power banks, carga rápida, audio, conectividad y accesorios para equipar tu día.';

  if (mode === 'brand' && brands.length > 0) {
    const primaryBrand = brands[0];
    const slugBrand = brands
      .slice(0, 2)
      .map((b) => b.replace(/[^a-zA-Z0-9]+/g, ''))
      .join('-');
    const summary =
      brands.length === 1
        ? `Marca: ${primaryBrand} (${scopedCards.length} fichas)`
        : `Marcas: ${brands.join(', ')} (${scopedCards.length} fichas)`;

    if (!auto) {
      return {
        line1: baseLine1,
        line2: baseLine2,
        badge: baseBadge,
        description: baseDesc,
        fileSlug: `TecRuta-Catalogo-${slugBrand}.pdf`,
        scopeSummary: summary,
      };
    }

    if (brands.length === 1) {
      return {
        line1: 'CATÁLOGO DE',
        line2: primaryBrand.toUpperCase(),
        badge: `LÍNEA OFICIAL · ${primaryBrand.toUpperCase()}`,
        description: `Todos los productos, modelos y presentaciones disponibles de la marca ${primaryBrand} con stock verificado.`,
        fileSlug: `TecRuta-Catalogo-${slugBrand}.pdf`,
        scopeSummary: summary,
      };
    }

    return {
      line1: 'CATÁLOGO DE',
      line2: brands.slice(0, 2).join(' · ').toUpperCase(),
      badge: `SELECCIÓN POR MARCAS (${brands.length})`,
      description: `Selección especializada de productos originales ${brands.join(', ')} disponibles para entrega inmediata.`,
      fileSlug: `TecRuta-Catalogo-${slugBrand}.pdf`,
      scopeSummary: summary,
    };
  }

  if (mode === 'category' && secs.length > 0) {
    const matchedSecs = sections.filter((s) => secs.includes(s[0]));
    const secTitles = matchedSecs.map((s) => s[1]);
    const primaryTitle = secTitles[0] || 'Productos';
    const slugCat = norm(secTitles.slice(0, 2).join('-')).replace(/[^a-z0-9]+/g, '-');
    const summary =
      secTitles.length === 1
        ? `Categoría: ${primaryTitle} (${scopedCards.length} fichas)`
        : `Categorías: ${secTitles.join(', ')} (${scopedCards.length} fichas)`;

    if (!auto) {
      return {
        line1: baseLine1,
        line2: baseLine2,
        badge: baseBadge,
        description: baseDesc,
        fileSlug: `TecRuta-Catalogo-${slugCat}.pdf`,
        scopeSummary: summary,
      };
    }

    if (secTitles.length === 1) {
      return {
        line1: 'CATÁLOGO DE',
        line2: primaryTitle.toUpperCase(),
        badge: (matchedSecs[0]?.[2] || 'ESPECIAL POR CATEGORÍA').toUpperCase(),
        description: `Modelos, capacidades y presentaciones disponibles en ${primaryTitle.toLowerCase()} listos para envío.`,
        fileSlug: `TecRuta-Catalogo-${slugCat}.pdf`,
        scopeSummary: summary,
      };
    }

    const shortCombined = secTitles
      .slice(0, 2)
      .map((t) => t.split(' ')[0].toUpperCase())
      .join(' Y ');
    return {
      line1: 'CATÁLOGO DE',
      line2: shortCombined,
      badge: `ESPECIAL DE ${secTitles.length} CATEGORÍAS`,
      description: `Selección filtrada de ${secTitles.join(', ').toLowerCase()} con stock verificado.`,
      fileSlug: `TecRuta-Catalogo-${slugCat}.pdf`,
      scopeSummary: summary,
    };
  }

  if (mode === 'products' && prodIds.length > 0 && scopedCards.length > 0) {
    if (scopedCards.length === 1) {
      const firstCard = scopedCards[0];
      const firstProd = firstCard.variants[0];
      const cleanSku = (firstProd?.sku || firstCard.id).replace(/[^a-zA-Z0-9-]+/g, '-');
      const summary = `1 Producto: ${firstCard.title}`;
      if (!auto) {
        return {
          line1: baseLine1,
          line2: baseLine2,
          badge: baseBadge,
          description: baseDesc,
          fileSlug: `TecRuta-Ficha-${cleanSku}.pdf`,
          scopeSummary: summary,
        };
      }
      return {
        line1: `FICHA ${(firstProd?.brand || 'OFICIAL').toUpperCase()}`,
        line2: (firstProd?.sku || 'DISPONIBLE').toUpperCase(),
        badge: 'FICHA TÉCNICA Y COMERCIAL',
        description: firstCard.title,
        fileSlug: `TecRuta-Ficha-${cleanSku}.pdf`,
        scopeSummary: summary,
      };
    }

    const summary = `Selección: ${scopedCards.length} productos específicos`;
    if (!auto) {
      return {
        line1: baseLine1,
        line2: baseLine2,
        badge: baseBadge,
        description: baseDesc,
        fileSlug: `TecRuta-Seleccion-${scopedCards.length}-Productos.pdf`,
        scopeSummary: summary,
      };
    }
    return {
      line1: 'CATÁLOGO',
      line2: 'SELECCIÓN ESPECIAL',
      badge: `${scopedCards.length} PRODUCTOS SELECCIONADOS`,
      description: `Selección personalizada de ${scopedCards.length} fichas técnicas disponibles para entrega inmediata.`,
      fileSlug: `TecRuta-Seleccion-${scopedCards.length}-Productos.pdf`,
      scopeSummary: summary,
    };
  }

  return {
    line1: baseLine1,
    line2: baseLine2,
    badge: baseBadge,
    description: baseDesc,
    fileSlug: 'TecRuta-Catalogo-Disponible.pdf',
    scopeSummary: `Catálogo Completo (${scopedCards.length} fichas)`,
  };
}

/**
 * Resolves the 1 to 4 product cards to render in the PNG image export.
 * Supports up to 4 products maximum.
 */
export function resolveImageExportCards(
  allCards: Card[],
  scopedCards: Card[],
  imageProductIds?: string[]
): Card[] {
  const customIds = Array.isArray(imageProductIds) ? imageProductIds.filter(Boolean) : [];
  if (customIds.length > 0) {
    const picked: Card[] = [];
    const seen = new Set<string>();
    for (const id of customIds) {
      const card =
        allCards.find((c) => c.id === id || c.variants.some((v) => v.id === id)) ||
        scopedCards.find((c) => c.id === id || c.variants.some((v) => v.id === id));
      if (card && !seen.has(card.id)) {
        picked.push(card);
        seen.add(card.id);
      }
      if (picked.length >= 4) break;
    }
    if (picked.length > 0) return picked;
  }

  if (scopedCards.length >= 1 && scopedCards.length <= 4) {
    return scopedCards.slice(0, 4);
  }
  if (scopedCards.length > 0) {
    return [scopedCards[0]];
  }
  return allCards.length > 0 ? [allCards[0]] : [];
}

/**
 * Returns the description and specifications for a product card:
 * - ONLY when `isMultiProductImage === true` (2 to 4 products in PNG image format):
 *   returns a compact, specific description (first key sentence/clause without mid-word cutoffs)
 *   and up to 2–3 core specs so all 2–4 products fit cleanly.
 * - In ALL OTHER CASES (1 product in PNG image OR any PDF catalog page):
 *   returns the 100% complete description (`fullDescription`) and complete specs as required.
 */
export function resolveCardDescriptionAndSpecs(
  card: Card,
  opts: { isMultiProductImage: boolean; specsMaxCount?: number }
): {
  description: string;
  specs: { label: string; value: string }[];
  isCompactMode: boolean;
} {
  const p = card.variants[0];
  const fullDesc = clean(card.description || p?.shortDescription || p?.description || '');
  const maxSpecs = opts.specsMaxCount || 3;

  if (!opts.isMultiProductImage) {
    return {
      description: fullDesc,
      specs: p ? facts(p, maxSpecs) : [],
      isCompactMode: false,
    };
  }

  // Multi-product PNG image mode (2, 3, or 4 products): compact & specific description
  const compactSpecs = p ? facts(p, Math.min(maxSpecs, 2)) : [];
  let compactDesc = fullDesc;

  if (fullDesc.length > 105) {
    // Extract first sentence if it is concise
    const firstSentence = fullDesc.split(/(?<=[.!?])\s+/)[0] || fullDesc;
    if (firstSentence.length <= 115) {
      compactDesc = firstSentence;
    } else {
      // Cut cleanly at a comma, semicolon, or space boundary before 105 chars
      const slice = fullDesc.slice(0, 105);
      const lastPunct = Math.max(slice.lastIndexOf(','), slice.lastIndexOf(';'));
      const lastSpace = slice.lastIndexOf(' ');
      const cutIdx = lastPunct > 55 ? lastPunct : lastSpace > 40 ? lastSpace : 105;
      compactDesc = slice.slice(0, cutIdx).replace(/[,;:\s]+$/, '') + '.';
    }
  } else if (!compactDesc && compactSpecs.length > 0) {
    compactDesc = compactSpecs.map((s) => `${s.label}: ${s.value}`).join(' · ');
  }

  return {
    description: compactDesc,
    specs: compactSpecs,
    isCompactMode: true,
  };
}

const REDUNDANT_API_SPEC_KEY_RE = /^(marca|fabricante|modelo)$/;

/**
 * Cleans technical specifications coming from the external TecRuta API:
 * - Strips trailing colons (:) and extra whitespace from labels
 * - Removes redundant Marca / Fabricante / Modelo keys (already shown in product metadata)
 * - Deduplicates repeated normalized specification keys while preserving order
 */
export function cleanApiSpecifications(
  specs: Product['specifications']
): { label: string; value: string }[] {
  if (!Array.isArray(specs) || specs.length === 0) return [];
  const cleaned: { label: string; value: string }[] = [];
  const seenLabels = new Set<string>();

  for (const item of specs) {
    if (!item || typeof item !== 'object') continue;
    const rawLabel = clean(item.label).replace(/:+\s*$/, '').trim();
    const rawValue = clean(item.value);
    if (!rawLabel || !rawValue) continue;

    const normalizedKey = norm(rawLabel);
    if (REDUNDANT_API_SPEC_KEY_RE.test(normalizedKey)) continue;
    if (seenLabels.has(normalizedKey)) continue;

    seenLabels.add(normalizedKey);
    cleaned.push({ label: rawLabel, value: rawValue });
  }

  return cleaned;
}

/**
 * Formats a concise Spanish toast summary for a completed API catalog sync.
 */
export function formatSyncSummaryToast(
  summary: SyncSummary | undefined,
  totalProducts: number
): string {
  if (!summary) {
    return `Catálogo sincronizado y guardado (${totalProducts} productos).`;
  }
  const parts: string[] = [];
  parts.push(summary.added === 1 ? '1 producto nuevo' : `${summary.added} productos nuevos`);
  parts.push(
    summary.updated === 1 ? '1 actualizado' : `${summary.updated} actualizados`
  );
  if (summary.stockChanges > 0) {
    parts.push(
      summary.stockChanges === 1
        ? '1 cambio de stock'
        : `${summary.stockChanges} cambios de stock`
    );
  }
  if (summary.preservedManual > 0) {
    parts.push(
      summary.preservedManual === 1
        ? '1 manual conservado'
        : `${summary.preservedManual} manuales conservados`
    );
  }
  return `Sincronización completada (${totalProducts} productos): ${parts.join(', ')}.`;
}

/**
 * Merges fresh products from the external TecRuta API with existing manual products
 * and manually edited overrides so manual work is never lost on API sync.
 */
export function mergeApiWithManualProducts(
  apiProducts: Product[],
  existingProducts: Product[]
): { merged: Product[]; summary: SyncSummary } {
  const existingMap = new Map(existingProducts.map((p) => [p.id, p]));
  const manualOnly = existingProducts.filter((p) => p.isManual);
  let added = 0;
  let updated = 0;
  let preservedManual = manualOnly.length;
  let stockChanges = 0;

  const mergedApi = apiProducts.map((rawIncoming) => {
    const sanitizedIncoming = sanitizeProduct(rawIncoming);
    const incoming: Product = {
      ...sanitizedIncoming,
      specifications: cleanApiSpecifications(sanitizedIncoming.specifications),
    };
    const prev = existingMap.get(incoming.id);
    if (!prev) {
      added++;
      return { ...incoming, isManual: false, isModified: false };
    }
    if (prev.stock !== incoming.stock) {
      stockChanges++;
    }
    if (prev.isModified) {
      preservedManual++;
      return sanitizeProduct({
        ...incoming,
        ...prev,
        isModified: true,
      });
    }
    updated++;
    return {
      ...incoming,
      isManual: false,
      isModified: false,
    };
  });

  const merged = [...manualOnly.map(sanitizeProduct), ...mergedApi];

  return {
    merged,
    summary: {
      added,
      updated,
      preservedManual,
      stockChanges,
      timestamp: new Date().toISOString(),
    },
  };
}

/**
 * Filters cards cleanly by text query (title, brand, SKU, variant names) and optional brand filter.
 */
export function filterCardsForPicker(
  cards: Card[],
  query: string,
  brandFilter = 'all'
): Card[] {
  const q = norm(query.trim());
  const bFilter = brandFilter && brandFilter !== 'all' ? norm(brandFilter) : '';

  return cards.filter((c) => {
    if (bFilter && !c.variants.some((v) => norm(displayBrand(v)) === bFilter)) {
      return false;
    }
    if (!q) return true;
    const haystack = norm(
      [c.title, ...c.variants.map((v) => `${v.name} ${v.sku} ${displayBrand(v)}`)].join(' ')
    );
    return haystack.includes(q);
  });
}

export type SharedCompanyConfig = {
  companyName: string;
  ruc: string;
  addressLine1: string;
  website: string;
  email: string;
  whatsapps: string[];
  defaultSeller: string;
  tagline?: string;
  logo?: string;
  yapePlin?: string;
  bankAccounts?: string;
  warrantyText?: string;
};

export function sanitizeCompanyLogo(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 450_000) return '';
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^\/[a-zA-Z0-9/_.-]+\.(png|jpe?g|webp|svg)$/i.test(trimmed)) {
    return trimmed;
  }
  return '';
}

export function setPrimaryWhatsapp(whatsapps: string[], index: number): string[] {
  const cleaned = validWhatsapps(whatsapps);
  if (index <= 0 || index >= cleaned.length) return cleaned;
  const target = cleaned[index];
  return [target, ...cleaned.filter((_, i) => i !== index)];
}

export function parseWhatsappListInput(raw: string): string[] {
  return validWhatsapps(
    raw
      .split(/[,;\n/]+/)
      .map((item) => item.trim())
      .filter(Boolean)
  );
}

export function formatWhatsappsAsPhoneLine(whatsapps: string[]): string {
  return validWhatsapps(whatsapps)
    .map((p) => formatPhoneDisplay(p))
    .join(' / ');
}

export function extractSharedCompanyConfig(settings: Settings): SharedCompanyConfig {
  const profile = settings.salesNoteProfile;
  const activePhones = validWhatsapps(settings.whatsapps);
  const hasExplicitProfileWebsite = profile !== undefined && profile.addressLine2 !== undefined;
  const rawWebsite = hasExplicitProfileWebsite
    ? profile.addressLine2
    : settings.pdfDesign?.coverWebsite || 'tecruta.com';
  const website = rawWebsite
    .trim()
    .replace(/^https?:\/\//i, '')
    .toLowerCase();
  const tagline =
    profile !== undefined && profile.tagline !== undefined
      ? profile.tagline.trim()
      : DEFAULT_COMPANY_TAGLINE;

  return {
    companyName: (profile?.companyName || 'TECRUTA').trim() || 'TECRUTA',
    tagline,
    ruc: (profile?.ruc || '').trim(),
    addressLine1: (profile?.addressLine1 || '').trim(),
    website,
    email: (profile?.email || '').trim(),
    whatsapps: activePhones,
    defaultSeller: (profile?.defaultSeller || '').trim(),
    logo: sanitizeCompanyLogo(settings.logo),
    yapePlin: (profile?.yapePlin || '').trim(),
    bankAccounts: (profile?.bankAccounts || '').trim(),
    warrantyText: (profile?.warrantyText || '').trim(),
  };
}

export function applySharedCompanySettings(
  currentSettings: Settings,
  input: SharedCompanyConfig
): Settings {
  const cleanedWhatsapps = validWhatsapps(input.whatsapps);
  const cleanedWebsite = input.website.trim().replace(/^https?:\/\//i, '');
  const prevProfile = currentSettings.salesNoteProfile;
  const phoneLine = formatWhatsappsAsPhoneLine(cleanedWhatsapps);
  const nextLogo =
    input.logo !== undefined
      ? sanitizeCompanyLogo(input.logo)
      : sanitizeCompanyLogo(currentSettings.logo);
  const tagline =
    input.tagline !== undefined
      ? input.tagline.trim()
      : prevProfile?.tagline !== undefined
        ? prevProfile.tagline.trim()
        : DEFAULT_COMPANY_TAGLINE;
  const yapePlin =
    input.yapePlin !== undefined
      ? input.yapePlin.trim()
      : (prevProfile?.yapePlin || '').trim();
  const bankAccounts =
    input.bankAccounts !== undefined
      ? input.bankAccounts.trim()
      : (prevProfile?.bankAccounts || '').trim();
  const warrantyText =
    input.warrantyText !== undefined
      ? input.warrantyText.trim()
      : (prevProfile?.warrantyText || '').trim();

  const nextProfile: SalesNoteProfile = {
    companyName: input.companyName.trim() || 'TECRUTA',
    tagline,
    ruc: input.ruc.trim(),
    addressLine1: input.addressLine1.trim(),
    addressLine2: cleanedWebsite ? cleanedWebsite.toUpperCase() : '',
    email: input.email.trim(),
    phone: phoneLine,
    defaultSeller: input.defaultSeller.trim(),
    series: prevProfile?.series || 'NV01',
    correlative: Math.max(1, Math.floor(Number(prevProfile?.correlative) || 1)),
    ...(yapePlin ? { yapePlin } : { yapePlin: '' }),
    ...(bankAccounts ? { bankAccounts } : { bankAccounts: '' }),
    ...(warrantyText ? { warrantyText } : { warrantyText: '' }),
  };

  return {
    ...currentSettings,
    logo: nextLogo,
    whatsapps: cleanedWhatsapps,
    pdfDesign: {
      ...currentSettings.pdfDesign,
      coverWebsite: cleanedWebsite || currentSettings.pdfDesign.coverWebsite || 'tecruta.com',
    },
    salesNoteProfile: nextProfile,
  };
}

export type CatalogMetrics = {
  totalSkus: number;
  inStockSkus: number;
  outOfStockSkus: number;
  hiddenOrPricelessSkus: number;
  inStockCards: number;
  scopedCardsCount: number;
  scopedSkusCount: number;
};

export function computeCatalogMetrics(
  products: Product[],
  settings: Settings,
  scopedCards?: Card[]
): CatalogMetrics {
  const allInStockCards = cardsFor(products, settings, false);
  const inStockSkus = allInStockCards.reduce((sum, c) => sum + c.variants.length, 0);
  const outOfStockSkus = products.filter((p) => (Number(p.stock) || 0) <= 0).length;
  const hiddenSet = new Set(settings.hiddenIds || []);
  const hiddenOrPricelessSkus = products.filter(
    (p) => (Number(p.stock) || 0) > 0 && ((Number(p.price) || 0) <= 0 || hiddenSet.has(p.id))
  ).length;
  const activeScopedCards = scopedCards ?? allInStockCards;
  const scopedSkusCount = activeScopedCards.reduce((sum, c) => sum + c.variants.length, 0);

  return {
    totalSkus: products.length,
    inStockSkus,
    outOfStockSkus,
    hiddenOrPricelessSkus,
    inStockCards: allInStockCards.length,
    scopedCardsCount: activeScopedCards.length,
    scopedSkusCount,
  };
}

export function formatCoverCountBadge(
  cardsCount: number,
  skusCount: number
): {
  primary: string;
  secondary: string;
  inline: string;
} {
  const fichaWord = cardsCount === 1 ? 'ficha' : 'fichas';
  const skuWord = skusCount === 1 ? 'SKU en stock' : 'SKUs en stock';
  return {
    primary: `${cardsCount} ${fichaWord}`,
    secondary: `${skusCount} ${skuWord}`,
    inline: `${cardsCount} ${fichaWord} · ${skusCount} SKUs`,
  };
}

export type PdfStylePresetId = 'standard' | 'compact' | 'presentation';
export type ResolvedPdfStyleId = PdfStylePresetId | 'custom';

export type PdfStylePresetMeta = {
  id: PdfStylePresetId;
  label: string;
  summary: string;
  patch: Partial<PdfDesignSettings>;
};

const BASE_VISUAL_DEFAULTS = {
  theme: defaultPdfDesign.theme,
  showCoverPage: defaultPdfDesign.showCoverPage,
  coverStyle: defaultPdfDesign.coverStyle,
  showCoverWhatsappPills: defaultPdfDesign.showCoverWhatsappPills,
  showCoverShippingCard: defaultPdfDesign.showCoverShippingCard,
  showCoverProductLabels: defaultPdfDesign.showCoverProductLabels,
  showStockCount: defaultPdfDesign.showStockCount,
  stockDisplayMode: defaultPdfDesign.stockDisplayMode,
  showVariantStock: defaultPdfDesign.showVariantStock,
  includeOutOfStock: defaultPdfDesign.includeOutOfStock,
  showBrandBadge: defaultPdfDesign.showBrandBadge,
  brandBadgeStyle: defaultPdfDesign.brandBadgeStyle,
  showSku: defaultPdfDesign.showSku,
  skuPlacement: defaultPdfDesign.skuPlacement,
  showDescription: defaultPdfDesign.showDescription,
  showSpecs: defaultPdfDesign.showSpecs,
  showPrices: defaultPdfDesign.showPrices,
  currencySymbol: defaultPdfDesign.currencySymbol,
  showComparePrice: defaultPdfDesign.showComparePrice,
  showDiscountBadge: defaultPdfDesign.showDiscountBadge,
  showVariantsList: defaultPdfDesign.showVariantsList,
  maxVariantsPerCard: defaultPdfDesign.maxVariantsPerCard,
  cardActionTarget: defaultPdfDesign.cardActionTarget,
  showPageFooter: defaultPdfDesign.showPageFooter,
  showFooterWhatsapp: defaultPdfDesign.showFooterWhatsapp,
  showFooterWeb: defaultPdfDesign.showFooterWeb,
  showFooterPageNumbers: defaultPdfDesign.showFooterPageNumbers,
  showClosingPage: defaultPdfDesign.showClosingPage,
  showClosingSteps: defaultPdfDesign.showClosingSteps,
  closingStepStyle: defaultPdfDesign.closingStepStyle,
  showClosingContactBanner: defaultPdfDesign.showClosingContactBanner,
  showClosingWhatsappPills: defaultPdfDesign.showClosingWhatsappPills,
  showClosingPaymentLine: defaultPdfDesign.showClosingPaymentLine,
  showQrCodes: defaultPdfDesign.showQrCodes,
  qrTargetType: defaultPdfDesign.qrTargetType,
} as const;

export const PDF_STYLE_PRESETS: Record<PdfStylePresetId, PdfStylePresetMeta> = {
  standard: {
    id: 'standard',
    label: 'Estándar',
    summary: '2 fichas por hoja',
    patch: {
      ...BASE_VISUAL_DEFAULTS,
      layoutMode: 'two_per_page',
      fontScale: 'large',
      showIndexPage: true,
      showCategoryDividers: true,
      descriptionMaxLines: 3,
      specsMaxCount: 3,
      specsStyle: 'boxed_rows',
      showCardActionButton: true,
    },
  },
  compact: {
    id: 'compact',
    label: 'Compacto',
    summary: '4 fichas · más corto',
    patch: {
      ...BASE_VISUAL_DEFAULTS,
      layoutMode: 'compact_grid_4',
      fontScale: 'normal',
      showIndexPage: false,
      showCategoryDividers: false,
      descriptionMaxLines: 2,
      specsMaxCount: 2,
      specsStyle: 'clean_inline',
      showCardActionButton: false,
    },
  },
  presentation: {
    id: 'presentation',
    label: 'Presentación',
    summary: '1 ficha grande/hoja',
    patch: {
      ...BASE_VISUAL_DEFAULTS,
      layoutMode: 'one_detailed',
      fontScale: 'extra_large',
      showIndexPage: true,
      showCategoryDividers: true,
      descriptionMaxLines: 4,
      specsMaxCount: 5,
      specsStyle: 'boxed_rows',
      showCardActionButton: true,
    },
  },
};

export const PDF_STYLE_PRESET_ORDER: PdfStylePresetId[] = [
  'standard',
  'compact',
  'presentation',
];

export function getPdfStylePresetPatch(presetId: PdfStylePresetId): Partial<PdfDesignSettings> {
  return { ...PDF_STYLE_PRESETS[presetId].patch };
}

export function detectPdfStylePreset(cfg: PdfDesignSettings): ResolvedPdfStyleId {
  for (const presetId of PDF_STYLE_PRESET_ORDER) {
    const patch = PDF_STYLE_PRESETS[presetId].patch;
    let matches = true;
    for (const [key, expected] of Object.entries(patch) as [
      keyof PdfDesignSettings,
      PdfDesignSettings[keyof PdfDesignSettings],
    ][]) {
      if (cfg[key] !== expected) {
        matches = false;
        break;
      }
    }
    if (matches) return presetId;
  }
  return 'custom';
}
