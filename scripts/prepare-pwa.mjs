import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const indexHtmlPath = path.join(distDir, 'index.html');
const iconSrc = path.join(rootDir, 'assets', 'icon.png');

if (!fs.existsSync(indexHtmlPath)) {
  console.error('dist/index.html not found. Run expo export --platform web first.');
  process.exit(1);
}

// 1. Copy app icon for iOS Home Screen & PWA manifest
if (fs.existsSync(iconSrc)) {
  fs.copyFileSync(iconSrc, path.join(distDir, 'apple-touch-icon.png'));
  fs.copyFileSync(iconSrc, path.join(distDir, 'icon-512.png'));
}

// 2. Write PWA manifest.json
const manifest = {
  name: 'VibeTalk AI — Luyện Nói Tiếng Anh',
  short_name: 'VibeTalk AI',
  description:
    'Trò chuyện tiếng Anh & tiếng Việt với AI có cảm xúc như người thật, sửa lỗi trực tiếp và luyện phản xạ nói trên iPhone.',
  start_url: '/vibetalk-ios/',
  scope: '/vibetalk-ios/',
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#0B1120',
  theme_color: '#0F172A',
  icons: [
    {
      src: '/vibetalk-ios/icon-512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'any maskable',
    },
    {
      src: '/vibetalk-ios/apple-touch-icon.png',
      sizes: '180x180',
      type: 'image/png',
    },
  ],
};

fs.writeFileSync(
  path.join(distDir, 'manifest.json'),
  JSON.stringify(manifest, null, 2)
);

// 3. Create .nojekyll so GitHub Pages serves the _expo/ folder!
fs.writeFileSync(path.join(distDir, '.nojekyll'), '');

// 4. Enhance dist/index.html with iPhone full-screen PWA meta tags & dynamic viewport height
let html = fs.readFileSync(indexHtmlPath, 'utf8');

html = html.replace(
  /<meta name="viewport"[^>]*>/i,
  '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />'
);

const iosPwaHeadTags = `
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <meta name="apple-mobile-web-app-title" content="VibeTalk AI" />
  <link rel="apple-touch-icon" href="/vibetalk-ios/apple-touch-icon.png" />
  <link rel="manifest" href="/vibetalk-ios/manifest.json" />
  <style>
    html, body, #root {
      background-color: #0B1120;
      height: 100%;
      height: 100dvh;
      margin: 0;
      padding: 0;
      overscroll-behavior: none;
      -webkit-tap-highlight-color: transparent;
    }
    body {
      padding-top: env(safe-area-inset-top);
      padding-bottom: env(safe-area-inset-bottom);
      box-sizing: border-box;
    }
  </style>
`;

html = html.replace('</head>', `${iosPwaHeadTags}\n</head>`);
fs.writeFileSync(indexHtmlPath, html, 'utf8');
console.log('PWA assets, .nojekyll, manifest.json, and iOS meta tags injected successfully.');
