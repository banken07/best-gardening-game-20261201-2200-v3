// main.ts — entrypoint: stage game/ + screenshots/ to the output dir, then
// write dossier.json via the kit's buildDossier helper.
// Deterministic: two runs with the same input produce byte-identical output.
// Root is derived from this file's own location (import.meta.url) — NEVER
// from process.cwd(), because the grader runs main.ts from /.
// Output goes only to MAKEFUN_OUTPUT_DIR (fallback /output); the directory
// is created with mkdir, never removed (it is a mount point in the grader).
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || process.argv[2] || '/output');

function fail(msg: string): never {
  console.error('gate: ' + msg);
  process.exit(1);
}

// --- Validation gates (mirror the sealed scorer's caps) ---
const vendorPath = join(root, 'vendor', 'makefun-game.ts');
if (!existsSync(vendorPath)) fail('vendor/makefun-game.ts tidak ada (salinan kit, tanpa diubah)');
const indexPath = join(root, 'game', 'index.html');
if (!existsSync(indexPath)) fail('game/index.html tidak ada');
if (statSync(indexPath).size > 1024 * 1024) fail('game/index.html > 1 MiB');
// Every game source file the page loads must exist under game/.
const indexHtml = readFileSync(indexPath, 'utf8');
const refs = [...indexHtml.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
for (const ref of refs) {
  if (ref.startsWith('data:') || ref.startsWith('#')) continue;
  if (ref.startsWith('http://') || ref.startsWith('https://') || ref.startsWith('//')) fail('game/ memuat URL jaringan: ' + ref);
  if (!existsSync(join(root, 'game', ref))) fail('game/ memuat file yang tidak ada: ' + ref);
}
console.log('refs ok: ' + refs.length + ' file lokal di bawah game/');
// No network reference may hide inside a game script either (the sealed
// scorer's references row parses every reachable module): scan .js/.mjs.
function scanTree(p: string): void {
  for (const e of readdirSync(p, { withFileTypes: true })) {
    const fp = join(p, e.name);
    if (e.isDirectory()) scanTree(fp);
    else if (/\.(js|mjs)$/.test(e.name)) {
      const src = readFileSync(fp, 'utf8');
      if (/https?:\/\//.test(src)) fail('referensi jaringan di ' + fp);
    }
  }
}
scanTree(join(root, 'game'));
console.log('scripts ok: tidak ada referensi jaringan di game/');
// game/ must stay under the sealed scorer's 48 MiB cap (plain files only).
function dirSize(p: string): number {
  let total = 0;
  for (const e of readdirSync(p, { withFileTypes: true })) {
    const fp = join(p, e.name);
    if (e.isDirectory()) total += dirSize(fp);
    else if (e.isFile()) total += statSync(fp).size;
    else fail('game/ berisi bukan file biasa: ' + fp);
  }
  return total;
}
const gameBytes = dirSize(join(root, 'game'));
if (gameBytes > 48 * 1024 * 1024) fail('game/ > 48 MiB: ' + gameBytes + ' byte');
console.log('game/ size ok: ' + gameBytes + ' byte');
const shotDir = join(root, 'screenshots');
if (!existsSync(shotDir)) fail('screenshots/ tidak ada');
const shots = readdirSync(shotDir).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort();
if (shots.length < 3 || shots.length > 4) fail('screenshot harus 3-4, ketemu ' + shots.length);
// No stray non-image files may hide in screenshots/ (they would ship).
for (const f of readdirSync(shotDir)) {
  if (!/\.(jpe?g|png)$/i.test(f)) fail('screenshots/ berisi file bukan gambar: ' + f);
}
for (const s of shots) {
  const sz = statSync(join(shotDir, s)).size;
  console.log('  ' + s + ': ' + sz + ' byte');
  if (sz > 256 * 1024) fail('screenshot ' + s + ' > 256 KiB');
}

// --- Staging: copy game/ + screenshots/ to the output dir ---
// The output dir already exists in the grader (it is a mount point): only
// create it if missing, never remove it.
mkdirSync(outDir, { recursive: true });
cpSync(join(root, 'game'), join(outDir, 'game'), { recursive: true });
cpSync(shotDir, join(outDir, 'screenshots'), { recursive: true });
console.log('staged: ' + shots.length + ' screenshot + game/ -> ' + outDir);

// --- Dossier (deterministic: same input -> same bytes) ---
const dossier = buildDossier(root, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
if (!dossier || dossier.length === 0) fail('dossier kosong');
if (dossier.length > 1536 * 1024) fail('dossier.json > 1.5 MiB: ' + dossier.length + ' byte');
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log('dossier.json: ' + dossier.length + ' byte');
// The written dossier must parse back as JSON before the self-check runs.
// buildDossier returns a Uint8Array, so decode through Buffer — calling
// .toString() on the raw Uint8Array would give comma-joined byte values.
try {
  const parsed = JSON.parse(Buffer.from(dossier).toString('utf8'));
  if (!parsed || typeof parsed !== 'object') fail('dossier.json bukan objek JSON');
} catch (e) {
  fail('dossier.json tidak valid JSON: ' + (e as Error).message);
}
// Self-check: the dossier rebuilt from the STAGED output must be identical
// to the one written (same files, same bytes — determinism proof).
const restaged = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
if (!Buffer.from(dossier).equals(Buffer.from(restaged))) fail('dossier dari out/ tidak identik dengan dossier dari repo/');
console.log('dossier self-check ok: staged == repo');
console.log('done: RAIN-BET GARDEN v3 staged, ' + shots.length + ' screenshots');
