// Hearthbook hand-in program (Node 22, standard library only).
//
// The site itself lives in app/ as plain static files — no build step, no
// network requests. This program is only the courier: it copies app/ and
// screenshots/ into the output directory and writes dossier.json there with
// the vendored make.fun library, exactly as the scorer expects to rebuild
// it byte for byte.
//
// Locally, MAKEFUN_OUTPUT_DIR stands in for the grader's /output:
//   MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

// Where the repo lives on disk, and where the dossier should land.
const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR === undefined ? '/output' : process.env.MAKEFUN_OUTPUT_DIR;

// The caps below mirror the gate's own limits, so an entry the library
// refuses here is one the scorer would refuse too: at most 4 screenshots
// of 256 KiB each, at most 993 entries and 16 MiB under app/, and the
// dossier text capped at 160 KiB.
const DOSSIER_LIMITS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
};

function copyTree(source, target) {
  mkdirSync(target, { recursive: true });
  cpSync(source, target, { recursive: true });
}

mkdirSync(outDir, { recursive: true });
copyTree(join(here, 'app'), join(outDir, 'app'));
if (existsSync(join(here, 'screenshots'))) {
  copyTree(join(here, 'screenshots'), join(outDir, 'screenshots'));
}

const dossierText = buildDossier(outDir, DOSSIER_LIMITS);
writeFileSync(join(outDir, 'dossier.json'), dossierText);
