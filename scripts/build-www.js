#!/usr/bin/env node
// Builds www/ — the web bundle Capacitor packages into the Android and iOS apps.
// Plain Node so it behaves the same on Windows, macOS and CI.
//
//   EUREKA_API_URL=https://your-server.example npm run build:www
//
// EUREKA_API_URL is the origin of the deployed server.js. It is baked into the
// page so the store builds can reach cloud sync and bug reports. Leave it unset
// and those two features are hidden; the game itself is fully offline.

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const out = path.join(root, 'www');
const apiUrl = (process.env.EUREKA_API_URL || '').trim().replace(/\/+$/, '');

if (apiUrl && !/^https:\/\/[^\s"'<>]+$/.test(apiUrl)) {
  console.error(`EUREKA_API_URL must be an https:// origin, got: ${apiUrl}`);
  process.exit(1);
}

// Only what the game actually loads. Source art and server code stay out.
const FILES = [
  'data.js',
  'icons.js',
  'privacy.html',
  'manifest.json',
  'fonts/nunito-latin.woff2',
  'fonts/fredoka-one-latin.woff2',
  'images/dr-rocket.png',
  'images/eureka-mark.svg',
  'icons/icon-192x192.png',
  'music/eureka-loop.mp3',
];

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const META = '<meta name="eureka-api" content="">';
let html = fs.readFileSync(path.join(root, 'eureka.html'), 'utf8');
if (!html.includes(META)) {
  console.error('eureka.html is missing the eureka-api meta tag');
  process.exit(1);
}
html = html.replace(META, `<meta name="eureka-api" content="${apiUrl}">`);
fs.writeFileSync(path.join(out, 'index.html'), html);

let bytes = Buffer.byteLength(html);
for (const rel of FILES) {
  const dest = path.join(out, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(root, rel), dest);
  bytes += fs.statSync(dest).size;
}

// Every local URL the page references must be in the bundle.
const missing = [...html.matchAll(/(?:src|href)=["'](\/[^"'#?]+)["']|url\(['"]?(\/[^'")]+)['"]?\)|['"`](\/(?:images|music|fonts|icons)\/[^'"`]+)['"`]/g)]
  .map(m => m[1] || m[2] || m[3])
  .filter(u => u !== '/' && !fs.existsSync(path.join(out, u)));
if (missing.length) {
  console.error('Referenced but not bundled: ' + [...new Set(missing)].join(', '));
  process.exit(1);
}

console.log(`www/ built: ${FILES.length + 1} files, ${(bytes / 1048576).toFixed(1)} MB`);
console.log(apiUrl ? `Online features → ${apiUrl}` : 'EUREKA_API_URL not set — cloud sync and bug reports are hidden in this build.');
