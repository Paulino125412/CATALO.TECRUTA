import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {
  isPrivateOrLoopbackHost,
  isSafeExternalImageUrl,
  resolveAuthorizedImageTarget,
  resolveSafePublicImagePath,
} from './imageSecurity';
import { defaults, type Catalog } from './catalog';

const PUBLIC_DIR = path.resolve('/app/applet/public');

const sampleCatalog: Catalog = {
  settings: {
    ...defaults,
    logo: 'https://res.cloudinary.com/u6oy2szr/image/upload/v1/logo.png',
    intro: [
      {
        id: 'intro-1',
        title: 'Promo',
        text: 'Texto',
        image: 'https://res.cloudinary.com/u6oy2szr/image/upload/v1/intro.webp',
        visible: true,
      },
    ],
  },
  revision: 1,
  fetchedAt: '2026-12-13T00:00:00.000Z',
  stale: false,
  products: [
    {
      id: 'prod-remote',
      name: 'Power Bank UGREEN',
      slug: 'power-bank-ugreen',
      sku: 'PB773',
      brand: 'UGREEN',
      category: 'baterias-externas',
      price: 199.9,
      stock: 5,
      image: 'https://res.cloudinary.com/u6oy2szr/image/upload/v1/pb773.png',
    },
    {
      id: 'prod-local',
      name: 'Cable Local',
      slug: 'cable-local',
      sku: 'CB01',
      brand: 'UGREEN',
      category: 'cables',
      price: 25,
      stock: 3,
      image: '/product-images/cb01.jpg',
    },
    {
      id: 'prod-ssrf-bad',
      name: 'Bad URL Product',
      slug: 'bad-url',
      sku: 'BAD1',
      brand: 'Test',
      category: 'cables',
      price: 10,
      stock: 1,
      image: 'http://169.254.169.254/latest/meta-data',
    },
  ],
};

test('resolveSafePublicImagePath allows valid public image paths and blocks traversal or non-images', () => {
  const ok = resolveSafePublicImagePath(PUBLIC_DIR, '/product-images/abc.jpg');
  assert.equal(ok, path.join(PUBLIC_DIR, 'product-images', 'abc.jpg'));

  const okSvg = resolveSafePublicImagePath(PUBLIC_DIR, '/favicon.svg');
  assert.equal(okSvg, path.join(PUBLIC_DIR, 'favicon.svg'));

  // Traversal attempts must be rejected
  assert.equal(resolveSafePublicImagePath(PUBLIC_DIR, '/../server.ts'), null);
  assert.equal(resolveSafePublicImagePath(PUBLIC_DIR, '/../../etc/passwd'), null);
  assert.equal(resolveSafePublicImagePath(PUBLIC_DIR, '/..%2fserver.ts'), null);
  assert.equal(resolveSafePublicImagePath(PUBLIC_DIR, '/product-images/../../package.json'), null);
  assert.equal(resolveSafePublicImagePath(PUBLIC_DIR, '//evil.com/img.jpg'), null);
  assert.equal(resolveSafePublicImagePath(PUBLIC_DIR, '/product-images/test.jpg\0.png'), null);
  // Non-image extension inside public/ must be rejected
  assert.equal(resolveSafePublicImagePath(PUBLIC_DIR, '/assets/secret.json'), null);
});

test('isSafeExternalImageUrl and isPrivateOrLoopbackHost block SSRF targets and allow public https URLs', () => {
  assert.equal(isSafeExternalImageUrl('https://res.cloudinary.com/u6oy2szr/image/upload/a.png'), true);
  assert.equal(isSafeExternalImageUrl('http://localhost:3000/img.png'), false);
  assert.equal(isSafeExternalImageUrl('http://127.0.0.1/img.png'), false);
  assert.equal(isSafeExternalImageUrl('http://169.254.169.254/latest/meta-data'), false);
  assert.equal(isSafeExternalImageUrl('http://10.0.0.1/a.png'), false);
  assert.equal(isSafeExternalImageUrl('http://192.168.1.10/a.png'), false);
  assert.equal(isSafeExternalImageUrl('http://172.16.0.5/a.png'), false);
  assert.equal(isSafeExternalImageUrl('http://[::1]/a.png'), false);
  assert.equal(isSafeExternalImageUrl('http://[::ffff:127.0.0.1]/a.png'), false);
  assert.equal(isSafeExternalImageUrl('http://metadata.google.internal/computeMetadata/v1/'), false);
  assert.equal(isSafeExternalImageUrl('file:///etc/passwd'), false);
  assert.equal(isSafeExternalImageUrl('https://user:pass@example.com/a.png'), false);
  assert.equal(isPrivateOrLoopbackHost('2130706433'), true);
  assert.equal(isPrivateOrLoopbackHost('0177.0.0.1'), true);
});

test('resolveAuthorizedImageTarget allows only registered products, registered catalog URLs, and safe public paths', () => {
  // 1. Registered product by id (remote) — ignores any injected arbitrary ?url=
  const byIdRemote = resolveAuthorizedImageTarget({
    id: 'prod-remote',
    url: 'https://evil.example/steal.png',
    catalog: sampleCatalog,
    publicDir: PUBLIC_DIR,
  });
  assert.deepEqual(byIdRemote, {
    kind: 'remote',
    url: 'https://res.cloudinary.com/u6oy2szr/image/upload/v1/pb773.png',
  });

  // 2. Registered product by id (local inside public/)
  const byIdLocal = resolveAuthorizedImageTarget({
    id: 'prod-local',
    catalog: sampleCatalog,
    publicDir: PUBLIC_DIR,
  });
  assert.deepEqual(byIdLocal, {
    kind: 'local',
    filePath: path.join(PUBLIC_DIR, 'product-images', 'cb01.jpg'),
  });

  // 3. Registered product with unsafe metadata IP is still blocked
  const byIdUnsafe = resolveAuthorizedImageTarget({
    id: 'prod-ssrf-bad',
    catalog: sampleCatalog,
    publicDir: PUBLIC_DIR,
  });
  assert.equal(byIdUnsafe.kind, 'denied');
  assert.equal(byIdUnsafe.status, 403);

  // 4. Unknown product id -> 404
  const unknownId = resolveAuthorizedImageTarget({
    id: 'does-not-exist',
    catalog: sampleCatalog,
    publicDir: PUBLIC_DIR,
  });
  assert.equal(unknownId.kind, 'denied');
  assert.equal(unknownId.status, 404);

  // 5. Direct ?url= for a valid local public image -> allowed
  const safeLocalUrl = resolveAuthorizedImageTarget({
    url: '/product-images/cb01.jpg',
    catalog: sampleCatalog,
    publicDir: PUBLIC_DIR,
  });
  assert.deepEqual(safeLocalUrl, {
    kind: 'local',
    filePath: path.join(PUBLIC_DIR, 'product-images', 'cb01.jpg'),
  });

  // 6. Direct ?url= traversal outside public/ -> denied 403
  const traversalUrl = resolveAuthorizedImageTarget({
    url: '/../../server.ts',
    catalog: sampleCatalog,
    publicDir: PUBLIC_DIR,
  });
  assert.equal(traversalUrl.kind, 'denied');
  assert.equal(traversalUrl.status, 403);

  // 7. Arbitrary external URL not in catalog -> denied 403
  const arbitraryExternal = resolveAuthorizedImageTarget({
    url: 'https://arbitrary-unregistered.example.com/photo.jpg',
    catalog: sampleCatalog,
    publicDir: PUBLIC_DIR,
  });
  assert.equal(arbitraryExternal.kind, 'denied');
  assert.equal(arbitraryExternal.status, 403);

  // 8. Registered external URL from catalog settings -> allowed
  const registeredSettingsUrl = resolveAuthorizedImageTarget({
    url: 'https://res.cloudinary.com/u6oy2szr/image/upload/v1/intro.webp',
    catalog: sampleCatalog,
    publicDir: PUBLIC_DIR,
  });
  assert.deepEqual(registeredSettingsUrl, {
    kind: 'remote',
    url: 'https://res.cloudinary.com/u6oy2szr/image/upload/v1/intro.webp',
  });
});
