import path from 'node:path';
import type { Catalog } from './catalog.ts';

export const ALLOWED_IMAGE_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.svg',
  '.avif',
  '.ico',
]);

export type AuthorizedImageTarget =
  | { kind: 'local'; filePath: string }
  | { kind: 'remote'; url: string }
  | { kind: 'denied'; status: 400 | 403 | 404; message: string };

/**
 * Resolves a requested local path strictly inside `publicDir` and enforces
 * an allowlisted image file extension to prevent path traversal or reading
 * non-image files.
 */
export function resolveSafePublicImagePath(
  publicDir: string,
  requestedPath: string
): string | null {
  if (!requestedPath || typeof requestedPath !== 'string') return null;
  if (!requestedPath.startsWith('/') || requestedPath.startsWith('//')) return null;
  if (requestedPath.includes('\0') || requestedPath.includes('\\')) return null;

  let decoded: string;
  try {
    decoded = decodeURIComponent(requestedPath);
  } catch {
    return null;
  }

  if (!decoded.startsWith('/') || decoded.startsWith('//')) return null;
  if (decoded.includes('\0') || decoded.includes('\\')) return null;

  const baseDir = path.resolve(publicDir);
  const relativePath = decoded.replace(/^\/+/, '');
  if (!relativePath) return null;

  const resolved = path.resolve(baseDir, relativePath);
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }

  const ext = path.extname(resolved).toLowerCase();
  if (!ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
    return null;
  }

  return resolved;
}

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map((part) => Number(part));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
  if (a === 192 && b === 168) return true; // RFC1918
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  return false;
}

/**
 * Returns true if the hostname points to loopback, private, link-local,
 * metadata, or non-routable internal addresses.
 */
export function isPrivateOrLoopbackHost(rawHostname: string): boolean {
  const host = String(rawHostname || '')
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, '');

  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal' ||
    host === '::1' ||
    host === '::' ||
    host === '0.0.0.0'
  ) {
    return true;
  }

  // Pure numeric / hex / octal single-integer IPv4 bypasses (e.g. 2130706433 or 0x7f000001)
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    return true;
  }

  // Dotted IPv4 (including octal-prefixed octets like 0177.0.0.1)
  if (/^[0-9.]+$/.test(host)) {
    if (host.split('.').some((seg) => seg.length > 1 && seg.startsWith('0'))) {
      return true;
    }
    return isPrivateIpv4(host);
  }

  // IPv6 private / link-local / IPv4-mapped IPv6
  if (host.includes(':')) {
    if (host.startsWith('::ffff:')) {
      const mapped = host.slice('::ffff:'.length);
      if (isPrivateIpv4(mapped)) return true;
      // Hex IPv4-mapped form e.g. ::ffff:7f00:1
      if (/^[0-9a-f]{1,4}:[0-9a-f]{1,4}$/i.test(mapped)) {
        const [hi, lo] = mapped.split(':').map((h) => parseInt(h, 16));
        const ip = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
        return isPrivateIpv4(ip);
      }
    }
    if (
      host.startsWith('fe80:') ||
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host === '0:0:0:0:0:0:0:1' ||
      host === '0:0:0:0:0:0:0:0'
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Validates that a remote URL uses http/https, has no embedded credentials,
 * and targets a public host (blocking loopback/private/metadata SSRF).
 */
export function isSafeExternalImageUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (parsed.username || parsed.password) return false;
    if (isPrivateOrLoopbackHost(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

function collectRegisteredImages(catalog: Catalog): Set<string> {
  const registered = new Set<string>();
  for (const p of catalog.products || []) {
    if (p.image) registered.add(p.image.trim());
  }
  if (catalog.settings?.logo) {
    registered.add(catalog.settings.logo.trim());
  }
  for (const block of [...(catalog.settings?.intro || []), ...(catalog.settings?.outro || [])]) {
    if (block.image) registered.add(block.image.trim());
  }
  return registered;
}

/**
 * Authorizes an `/api/image` request strictly against:
 * 1. Registered product images looked up by `id` (ignoring any arbitrary `url` override), OR
 * 2. Valid local image paths strictly inside `publicDir`, OR
 * 3. External URLs that exactly match an image registered in the catalog store.
 */
export function resolveAuthorizedImageTarget(params: {
  id?: string;
  url?: string;
  catalog: Catalog;
  publicDir: string;
}): AuthorizedImageTarget {
  const id = String(params.id || '').trim();
  const rawUrl = String(params.url || '').trim();

  if (id) {
    const product = (params.catalog.products || []).find((p) => p.id === id);
    const productImage = product?.image?.trim();
    if (!product || !productImage) {
      return { kind: 'denied', status: 404, message: 'Imagen no disponible' };
    }
    if (productImage.startsWith('/')) {
      const safeLocal = resolveSafePublicImagePath(params.publicDir, productImage);
      if (!safeLocal) {
        return { kind: 'denied', status: 403, message: 'Ruta de imagen no permitida' };
      }
      return { kind: 'local', filePath: safeLocal };
    }
    if (!isSafeExternalImageUrl(productImage)) {
      return { kind: 'denied', status: 403, message: 'URL de imagen no permitida' };
    }
    return { kind: 'remote', url: productImage };
  }

  if (!rawUrl) {
    return { kind: 'denied', status: 400, message: 'Parámetro de imagen requerido' };
  }

  // Local path requested via ?url=/... -> must resolve strictly inside public/ with image ext
  if (rawUrl.startsWith('/')) {
    const safeLocal = resolveSafePublicImagePath(params.publicDir, rawUrl);
    if (!safeLocal) {
      return { kind: 'denied', status: 403, message: 'Ruta fuera de public/ no permitida' };
    }
    return { kind: 'local', filePath: safeLocal };
  }

  // External URL via ?url=... -> allowed ONLY if registered in catalog AND passes SSRF checks
  const registeredImages = collectRegisteredImages(params.catalog);
  if (!registeredImages.has(rawUrl)) {
    return { kind: 'denied', status: 403, message: 'URL externa no registrada' };
  }

  if (!isSafeExternalImageUrl(rawUrl)) {
    return { kind: 'denied', status: 403, message: 'URL externa no permitida' };
  }

  return { kind: 'remote', url: rawUrl };
}
