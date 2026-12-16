// Snapshots the website dictionaries' devotee / Pandit sections into src/i18n/web/*.ts so the app
// shares the site's exact wording (the mobile bundle cannot import apps/web).
// Usage (from apps/mobile): npm run i18n:sync   — needs Node 22.18+ (TypeScript type stripping).
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = resolve(here, '../../web/lib/i18n/dictionaries');
const OUT = resolve(here, '../src/i18n/web');
const SECTIONS = [
  'common', 'brand', 'home', 'panchang', 'geo', 'catalog', 'pooja', 'price', 'samagri', 'orders', 'checkout',
  'address', 'auth', 'role', 'dashboard', 'booking', 'tracker', 'stepper', 'chat', 'priestCard', 'payment',
  'profile', 'priest', 'priestForm', 'gate', 'media', 'privacy', 'stock', 'account', 'earnings', 'map', 'helpline', 'offers', 'upi',
  'calendar', 'stotras', 'jathakam', 'japa', 'share', 'matching', 'muhuratFinder', 'family', 'notifyUi',
];

// Copy to a temp folder first so a half-saved file in apps/web can't be imported mid-edit twice.
const tmp = mkdtempSync(join(tmpdir(), 'yagnika-dicts-'));
for (const f of ['en.ts', 'te.ts', 'hi.ts']) copyFileSync(join(SRC, f), join(tmp, f));
const load = async (l) => (await import(pathToFileURL(join(tmp, `${l}.ts`)).href))[l];
const dicts = { en: await load('en'), te: await load('te'), hi: await load('hi') };
rmSync(tmp, { recursive: true, force: true });

const missing = SECTIONS.filter((s) => !dicts.en[s] || !dicts.te[s] || !dicts.hi[s]);
if (missing.length) throw new Error(`missing sections: ${missing.join(', ')}`);
const pick = (d) => Object.fromEntries(SECTIONS.map((s) => [s, d[s]]));
const names = { en: 'English', te: 'Telugu', hi: 'Hindi' };
const header = (l) =>
  `/**\n * ${names[l]} strings shared with the website — a verbatim snapshot of the devotee / Pandit\n * sections of apps/web/lib/i18n/dictionaries/${l}.ts (the mobile bundle cannot import apps/web).\n * Regenerate after the website wording changes; mobile-only strings live in ../app/${l}.ts.\n */\n`;

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'en.ts'), `${header('en')}export const webEn = ${JSON.stringify(pick(dicts.en), null, 2)};\n\nexport type WebDictionary = typeof webEn;\n`);
for (const l of ['te', 'hi']) {
  writeFileSync(
    join(OUT, `${l}.ts`),
    `${header(l)}import type { WebDictionary } from './en';\n\nexport const web${l[0].toUpperCase()}${l[1]}: WebDictionary = ${JSON.stringify(pick(dicts[l]), null, 2)};\n`,
  );
}
console.log(`Synced ${SECTIONS.length} sections into ${OUT}`);
