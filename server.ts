import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  defaults,
  mergeApiWithManualProducts,
  sanitizeGroups,
  type Catalog,
  type Product,
} from './src/lib/catalog.ts';
import {
  isValidNoteId,
  mergeImportedSavedNotes,
  sanitizeSaleNoteData,
  sanitizeSavedSaleNote,
  sortSavedNotesNewestFirst,
  validateUniqueNoteNumber,
  type SavedSaleNote,
} from './src/lib/salesNote.ts';
import {
  isSafeExternalImageUrl,
  resolveAuthorizedImageTarget,
} from './src/lib/imageSecurity.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STORE_PATH = path.join(__dirname, '.catalog-store.json');
const SALES_NOTES_STORE_PATH = path.join(__dirname, '.sales-notes-store.json');
const INITIAL_PRODUCTS_PATH = path.join(__dirname, 'src', 'data', 'initial-products.json');
const ZIP_PATH = path.join(
  __dirname,
  'public',
  'assets',
  'aistudio',
  'Codigo_Completo_TecRuta_Catalogo_de744b1a.zip'
);

function ensureAssetsExtracted() {
  try {
    const productImagesDir = path.join(__dirname, 'public', 'product-images');
    const fontsDir = path.join(__dirname, 'public', 'fonts');
    if ((!fs.existsSync(productImagesDir) || !fs.existsSync(fontsDir)) && fs.existsSync(ZIP_PATH)) {
      execSync(
        `mkdir -p /tmp/tecruta && unzip -q -o "${ZIP_PATH}" -d /tmp/tecruta && cp -rn /tmp/tecruta/tecruta-catalogo/public/product-images "${path.join(
          __dirname,
          'public'
        )}/" && cp -rn /tmp/tecruta/tecruta-catalogo/public/fonts "${path.join(
          __dirname,
          'public'
        )}/" && cp -n /tmp/tecruta/tecruta-catalogo/public/favicon.svg "${path.join(
          __dirname,
          'public'
        )}/"`,
        { stdio: 'ignore' }
      );
    }
  } catch (e) {
    console.error('Asset extraction check warning:', e);
  }
}

const FALLBACK_SEED_PRODUCTS: Product[] = [
  {
    id: 'cmvpwjslk002y14lvnsp3ncg1',
    name: 'CUKTECH 10 Mini Power Bank 10000mAh 55W',
    slug: 'cuktech-10-mini-power-bank-10000mah-55w',
    sku: 'PB100P',
    brand: 'CUKTECH',
    category: 'baterias-externas',
    price: 139.9,
    compareAtPrice: 179.9,
    stock: 6,
    image: 'https://cuktech.pe/wp-content/uploads/2026/03/10_MINI_MERCADO_LIBRE_1-removebg-preview-1.png',
    shortDescription: 'Batería portátil ultra compacta de 10000 mAh con carga rápida bidireccional de hasta 55W y pantalla digital LED.',
    specifications: [
      { label: 'Capacidad', value: '10000 mAh' },
      { label: 'Potencia Máxima', value: '55W MAX' },
      { label: 'Puertos', value: '2x USB-C + 1x USB-A' }
    ]
  },
  {
    id: 'cmvnilolo0061yi1xqfjyg3ea',
    name: 'Anker Zolo Power Bank 20000mAh 22.5W con cable USB-C integrado',
    slug: 'anker-zolo-20000mah-22-5w',
    sku: 'A110E',
    brand: 'Anker',
    category: 'baterias-externas',
    price: 133.9,
    stock: 4,
    image: 'https://res.cloudinary.com/u6oy2szr/image/upload/v1792913745/tecruta/products/dqwsduadsnwrsxf1rdlp.png',
    shortDescription: 'Batería portátil Anker Zolo de 20000 mAh con cable USB-C trenzado integrado de 22.5W y pantalla de porcentaje.',
    specifications: [
      { label: 'Capacidad', value: '20000 mAh' },
      { label: 'Potencia', value: '22.5W' },
      { label: 'Cable integrado', value: 'USB-C trenzado' }
    ]
  },
  {
    id: 'cmunov7n1000xuopsrprch86x',
    name: 'UGREEN MagFlow PB773 10000mAh Qi2 25W con cable 30W',
    slug: 'ugreen-magflow-pb773-10000mah-qi2-25w',
    sku: 'PB773',
    brand: 'UGREEN',
    category: 'baterias-externas',
    price: 219.9,
    stock: 5,
    image: 'https://res.cloudinary.com/u6oy2szr/image/upload/v1790748467/tecruta/products/npjxyzv7dz20pofaxoih.png',
    shortDescription: 'Power Bank magnético certificado Qi2 de 25W con cable USB-C integrado de 30W y soporte plegable.',
    specifications: [
      { label: 'Carga inalámbrica', value: 'Qi2 25W' },
      { label: 'Carga por cable', value: 'USB-C 30W' },
      { label: 'Capacidad', value: '10000 mAh' }
    ]
  }
];

function loadStore(): Catalog {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(STORE_PATH, 'utf-8')) as Catalog;
      if (Array.isArray(raw.products) && raw.products.length > 0) {
        const savedPdf = raw.settings?.pdfDesign || ({} as Partial<typeof defaults.pdfDesign>);
        const isLegacyBadge =
          savedPdf.coverBadge === 'CATÁLOGO OFICIAL · STOCK EN TIEMPO REAL';
        const rawGroups = Array.isArray(raw.settings?.groups)
          ? raw.settings.groups
          : defaults.groups;
        return {
          ...raw,
          settings: {
            ...defaults,
            ...raw.settings,
            groups: sanitizeGroups(rawGroups, raw.products),
            pdfDesign: {
              ...defaults.pdfDesign,
              ...savedPdf,
              ...(isLegacyBadge
                ? {
                    theme: 'tecruta_signature',
                    coverBadge: 'TECNOLOGÍA PARA TU DÍA A DÍA',
                  }
                : {}),
            },
          },
        };
      }
    }
  } catch (e) {
    console.error('Error reading .catalog-store.json:', e);
  }

  let initialProducts: Product[] = [];
  try {
    if (fs.existsSync(INITIAL_PRODUCTS_PATH)) {
      initialProducts = JSON.parse(fs.readFileSync(INITIAL_PRODUCTS_PATH, 'utf-8')) as Product[];
    }
  } catch (e) {
    console.error('Error loading initial-products.json:', e);
  }

  if (!initialProducts.length) {
    initialProducts = FALLBACK_SEED_PRODUCTS;
  }

  const baseSettings = structuredClone(defaults);
  baseSettings.groups = sanitizeGroups(baseSettings.groups, initialProducts);

  const initialCatalog: Catalog = {
    settings: baseSettings,
    revision: 1,
    products: initialProducts,
    fetchedAt: new Date().toISOString(),
    stale: false,
  };

  saveStore(initialCatalog);
  return initialCatalog;
}

function saveStore(catalog: Catalog) {
  try {
    fs.writeFileSync(STORE_PATH, JSON.stringify(catalog, null, 2), 'utf-8');
  } catch (e) {
    console.error('Error saving .catalog-store.json:', e);
  }
}

function loadSalesNotesStore(): SavedSaleNote[] {
  try {
    if (!fs.existsSync(SALES_NOTES_STORE_PATH)) return [];
    const parsed = JSON.parse(fs.readFileSync(SALES_NOTES_STORE_PATH, 'utf-8'));
    if (!Array.isArray(parsed)) return [];
    const list: SavedSaleNote[] = [];
    for (const item of parsed) {
      const sanitized = sanitizeSavedSaleNote(item);
      if (sanitized) list.push(sanitized);
    }
    return sortSavedNotesNewestFirst(list);
  } catch (e) {
    console.error('Error reading .sales-notes-store.json:', e);
    return [];
  }
}

function saveSalesNotesStore(notes: SavedSaleNote[]) {
  try {
    const tmpPath = `${SALES_NOTES_STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(notes, null, 2), 'utf-8');
    fs.renameSync(tmpPath, SALES_NOTES_STORE_PATH);
  } catch (e) {
    console.error('Error saving .sales-notes-store.json:', e);
  }
}

// Manual-only upstream sync guard: prevents accidental concurrent duplicate calls to TecRuta API.
let activeManualSyncPromise: Promise<Catalog & { error?: string }> | null = null;

async function runManualUpstreamSync(): Promise<Catalog & { error?: string }> {
  const current = loadStore();
  try {
    const r = await fetch('https://tecruta.onrender.com/api/products', {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(40000),
    });
    if (!r.ok) {
      throw new Error(`El servidor de TecRuta respondió con estado ${r.status}`);
    }
    const apiProducts = (await r.json()) as Product[];
    if (!Array.isArray(apiProducts) || apiProducts.length === 0) {
      throw new Error('La API devolvió un formato inesperado.');
    }

    const { merged, summary } = mergeApiWithManualProducts(apiProducts, current.products);
    const sanitizedGroups = sanitizeGroups(current.settings.groups, merged);
    const updated: Catalog = {
      ...current,
      settings: {
        ...current.settings,
        groups: sanitizedGroups,
      },
      products: merged,
      fetchedAt: summary.timestamp,
      revision: current.revision + 1,
      stale: false,
      error: undefined,
      lastSyncSummary: summary,
    };
    saveStore(updated);
    try {
      fs.mkdirSync(path.dirname(INITIAL_PRODUCTS_PATH), { recursive: true });
      fs.writeFileSync(INITIAL_PRODUCTS_PATH, JSON.stringify(merged), 'utf-8');
    } catch {
      // ignore
    }
    return updated;
  } catch (e) {
    return {
      ...current,
      stale: false,
      error: `No se pudo conectar en vivo (${(e as Error).message}). Se mantiene tu copia local verificada sin pérdida de datos.`,
    };
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/catalog', (_req, res) => {
    const store = loadStore();
    res.setHeader('Cache-Control', 'no-store');
    res.json(store);
  });

  app.get('/api/catalog/version', (_req, res) => {
    const store = loadStore();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      revision: store.revision,
      fetchedAt: store.fetchedAt,
      productCount: store.products.length,
      lastSyncSummary: store.lastSyncSummary || null,
    });
  });

  app.put('/api/catalog', (req, res) => {
    try {
      const current = loadStore();
      const body = req.body as Partial<Catalog>;
      const nextProducts = Array.isArray(body.products) ? body.products : current.products;
      const mergedSettings = body.settings
        ? {
            ...current.settings,
            ...body.settings,
            pdfDesign: {
              ...current.settings.pdfDesign,
              ...(body.settings.pdfDesign || {}),
            },
          }
        : current.settings;

      mergedSettings.groups = sanitizeGroups(
        mergedSettings.groups || current.settings.groups,
        nextProducts
      );

      const updated: Catalog = {
        ...current,
        settings: mergedSettings,
        products: nextProducts,
        revision: current.revision + 1,
        fetchedAt: body.fetchedAt || current.fetchedAt,
        stale: false,
      };
      saveStore(updated);
      if (Array.isArray(body.products) && body.products.length > 5) {
        try {
          fs.writeFileSync(INITIAL_PRODUCTS_PATH, JSON.stringify(nextProducts), 'utf-8');
        } catch {
          // ignore
        }
      }
      res.json(updated);
    } catch (e) {
      res.status(400).json({ error: (e as Error).message });
    }
  });

  app.post('/api/catalog/sync', async (_req, res) => {
    if (!activeManualSyncPromise) {
      activeManualSyncPromise = runManualUpstreamSync().finally(() => {
        activeManualSyncPromise = null;
      });
    }
    const result = await activeManualSyncPromise;
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(result);
  });

  // Sales Notes (Notas de Venta / Pedido) Persistent CRUD API
  app.get('/api/sales-notes', (_req, res) => {
    const notes = loadSalesNotesStore();
    res.setHeader('Cache-Control', 'no-store');
    res.json({ notes });
  });

  app.post('/api/sales-notes', (req, res) => {
    try {
      const body = req.body as { id?: unknown; data?: unknown };
      const sanitizedData = sanitizeSaleNoteData(body?.data ?? body);
      if (!sanitizedData) {
        res.status(400).json({ error: 'Datos de la nota de venta inválidos.' });
        return;
      }

      const notes = loadSalesNotesStore();
      const nowIso = new Date().toISOString();
      const id = isValidNoteId(body?.id)
        ? body.id
        : `sn_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

      const uniqueCheck = validateUniqueNoteNumber(notes, {
        id,
        series: sanitizedData.series,
        correlative: sanitizedData.correlative,
      });
      if (!uniqueCheck.ok) {
        res.status(409).json({ error: uniqueCheck.error, docNumber: uniqueCheck.docNumber });
        return;
      }

      const existing = notes.find((n) => n.id === id);
      const saved: SavedSaleNote = {
        id,
        createdAt: existing ? existing.createdAt : nowIso,
        updatedAt: nowIso,
        data: sanitizedData,
      };

      const nextList = sortSavedNotesNewestFirst(
        existing ? notes.map((n) => (n.id === id ? saved : n)) : [saved, ...notes]
      );
      saveSalesNotesStore(nextList);

      res.setHeader('Cache-Control', 'no-store');
      res.status(existing ? 200 : 201).json({ note: saved, notes: nextList });
    } catch (e) {
      res.status(400).json({ error: (e as Error).message || 'No se pudo guardar la nota.' });
    }
  });

  app.put('/api/sales-notes/:id', (req, res) => {
    try {
      const { id } = req.params;
      if (!isValidNoteId(id)) {
        res.status(400).json({ error: 'Identificador de nota inválido.' });
        return;
      }

      const body = req.body as { data?: unknown };
      const sanitizedData = sanitizeSaleNoteData(body?.data ?? body);
      if (!sanitizedData) {
        res.status(400).json({ error: 'Datos de la nota de venta inválidos.' });
        return;
      }

      const notes = loadSalesNotesStore();
      const uniqueCheck = validateUniqueNoteNumber(notes, {
        id,
        series: sanitizedData.series,
        correlative: sanitizedData.correlative,
      });
      if (!uniqueCheck.ok) {
        res.status(409).json({ error: uniqueCheck.error, docNumber: uniqueCheck.docNumber });
        return;
      }

      const existing = notes.find((n) => n.id === id);
      const nowIso = new Date().toISOString();
      const updated: SavedSaleNote = {
        id,
        createdAt: existing ? existing.createdAt : nowIso,
        updatedAt: nowIso,
        data: sanitizedData,
      };

      const nextList = sortSavedNotesNewestFirst(
        existing ? notes.map((n) => (n.id === id ? updated : n)) : [updated, ...notes]
      );
      saveSalesNotesStore(nextList);

      res.setHeader('Cache-Control', 'no-store');
      res.json({ note: updated, notes: nextList });
    } catch (e) {
      res.status(400).json({ error: (e as Error).message || 'No se pudo actualizar la nota.' });
    }
  });

  app.delete('/api/sales-notes/:id', (req, res) => {
    try {
      const { id } = req.params;
      if (!isValidNoteId(id)) {
        res.status(400).json({ error: 'Identificador de nota inválido.' });
        return;
      }

      const notes = loadSalesNotesStore();
      const exists = notes.some((n) => n.id === id);
      if (!exists) {
        res.status(404).json({ error: 'La nota de venta no existe o ya fue eliminada.' });
        return;
      }

      const nextList = notes.filter((n) => n.id !== id);
      saveSalesNotesStore(nextList);

      res.setHeader('Cache-Control', 'no-store');
      res.json({ deletedId: id, notes: nextList });
    } catch (e) {
      res.status(400).json({ error: (e as Error).message || 'No se pudo eliminar la nota.' });
    }
  });

  app.post('/api/sales-notes/import', (req, res) => {
    try {
      const body = req.body as { notes?: unknown };
      if (!Array.isArray(body?.notes) || body.notes.length === 0) {
        res.status(400).json({ error: 'Debes enviar una lista válida de notas para importar.' });
        return;
      }

      const existing = loadSalesNotesStore();
      const nowIso = new Date().toISOString();
      const sanitizedIncoming: SavedSaleNote[] = [];
      let skipped = 0;

      for (const rawEntry of body.notes.slice(0, 500)) {
        const direct = sanitizeSavedSaleNote(rawEntry);
        if (direct) {
          sanitizedIncoming.push(direct);
          continue;
        }
        if (rawEntry && typeof rawEntry === 'object' && !Array.isArray(rawEntry)) {
          const obj = rawEntry as Record<string, unknown>;
          const data = sanitizeSaleNoteData(obj.data ?? obj);
          if (data) {
            sanitizedIncoming.push({
              id: `sn_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
              createdAt: nowIso,
              updatedAt: nowIso,
              data,
            });
            continue;
          }
        }
        skipped += 1;
      }

      if (sanitizedIncoming.length === 0) {
        res.status(400).json({ error: 'Ninguna nota del respaldo pasó la validación.' });
        return;
      }

      const { merged, added, updated, duplicateSkipped } = mergeImportedSavedNotes(
        existing,
        sanitizedIncoming
      );
      saveSalesNotesStore(merged);

      res.setHeader('Cache-Control', 'no-store');
      res.json({ notes: merged, added, updated, skipped, duplicateSkipped });
    } catch (e) {
      res.status(400).json({ error: (e as Error).message || 'No se pudo importar el respaldo.' });
    }
  });

  const MAX_REMOTE_IMAGE_BYTES = 15 * 1024 * 1024;
  const MAX_IMAGE_REDIRECTS = 3;

  async function fetchSafeRemoteImage(initialUrl: string): Promise<Response | null> {
    let currentUrl = initialUrl;
    for (let hop = 0; hop <= MAX_IMAGE_REDIRECTS; hop++) {
      if (!isSafeExternalImageUrl(currentUrl)) return null;
      const response = await fetch(currentUrl, {
        redirect: 'manual',
        signal: AbortSignal.timeout(15000),
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) return null;
        currentUrl = new URL(location, currentUrl).toString();
        continue;
      }
      return response;
    }
    return null;
  }

  app.get('/api/image', async (req, res) => {
    try {
      const id = String(req.query.id || '').trim();
      const directUrl = String(req.query.url || '').trim();
      const store = loadStore();
      const publicDir = path.resolve(__dirname, 'public');

      const authorized = resolveAuthorizedImageTarget({
        id,
        url: directUrl,
        catalog: store,
        publicDir,
      });

      if (authorized.kind === 'denied') {
        res.status(authorized.status).send(authorized.message);
        return;
      }

      res.setHeader('X-Content-Type-Options', 'nosniff');

      if (authorized.kind === 'local') {
        if (!fs.existsSync(authorized.filePath)) {
          res.status(404).send('Imagen no disponible');
          return;
        }
        const realPublicDir = fs.realpathSync(publicDir);
        const realFilePath = fs.realpathSync(authorized.filePath);
        if (
          !realFilePath.startsWith(realPublicDir + path.sep) ||
          !fs.statSync(realFilePath).isFile()
        ) {
          res.status(403).send('Ruta fuera de public/ no permitida');
          return;
        }
        res.setHeader('Cache-Control', 'public, max-age=3600');
        res.sendFile(realFilePath);
        return;
      }

      const upstream = await fetchSafeRemoteImage(authorized.url);
      if (!upstream || !upstream.ok) {
        res.status(502).send('Imagen no disponible');
        return;
      }

      const rawContentType = (upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (rawContentType && !rawContentType.startsWith('image/')) {
        res.status(415).send('El recurso solicitado no es una imagen válida');
        return;
      }

      const contentLength = Number(upstream.headers.get('content-length') || 0);
      if (contentLength > MAX_REMOTE_IMAGE_BYTES) {
        res.status(413).send('Imagen demasiado grande');
        return;
      }

      const arrayBuf = await upstream.arrayBuffer();
      if (arrayBuf.byteLength > MAX_REMOTE_IMAGE_BYTES) {
        res.status(413).send('Imagen demasiado grande');
        return;
      }

      res.setHeader('Content-Type', rawContentType || 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(Buffer.from(arrayBuf));
    } catch {
      res.status(502).send('Imagen no disponible');
    }
  });

  const distPath = path.join(__dirname, 'dist');
  const publicPath = path.join(__dirname, 'public');
  const isDevLifecycle = process.env.npm_lifecycle_event === 'dev' || process.env.NODE_ENV === 'development';
  const hasBuiltDist = fs.existsSync(path.join(distPath, 'index.html'));

  if ((process.env.NODE_ENV === 'production' || !isDevLifecycle) && hasBuiltDist) {
    app.use(express.static(distPath));
    app.use(express.static(publicPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`TecRuta Unified Server running at http://localhost:${port}`);
    setImmediate(() => {
      ensureAssetsExtracted();
    });
  });
}

startServer();
