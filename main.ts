// Frostbutton Curling Club — Championship Edition entry program.
// Copies game/ + screenshots/ to the output dir and writes dossier.json
// with the vendored make.fun library (Node 22+, stdlib only).
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
if (!existsSync(join(here, 'game', 'index.html'))) {
  console.error('main.ts: game/index.html is missing');
  process.exit(1);
}
const shots = readdirSync(join(here, 'screenshots'))
  .filter((n) => /\.(png|jpe?g)$/i.test(n)).sort();
if (shots.length < 3 || shots.length > 4) {
  console.error(`main.ts: screenshots/ holds ${shots.length} images, want 3 or 4`);
  process.exit(1);
}
for (const n of shots) {
  if (statSync(join(here, 'screenshots', n)).size > 262144) {
    console.error(`main.ts: screenshots/${n} over the 256 KiB cap`);
    process.exit(1);
  }
}
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`Frostbutton Curling Club Championship Edition: game/, ${shots.length} screenshots and dossier.json (${dossier.length} bytes) -> ${out}`);
} catch (err) {
  if (err instanceof DossierError) { console.error(`main.ts: dossier refused: ${err.message}`); process.exitCode = 1; }
  else throw err;
}
