// Candy Cane Grand Prix — make.fun entrypoint.
//
// Assembles the submission bundle in the output directory: a fresh copy of
// game/ (the playable static site) and screenshots/ (the cover renders),
// then a dossier.json describing exactly those two trees. The dossier is
// produced by the vendored make.fun library with this bounty's caps, so
// what we hand in is byte-for-byte what the scorer recomputes.
//
// Run it from the repository root:
//   MAKEFUN_OUTPUT_DIR=out node main.ts
// Without MAKEFUN_OUTPUT_DIR it writes to /output, where the grader looks.

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The caps this bounty is scored under. text_max_bytes shapes how much
// source text the dossier carries; the rest only refuse oversized input,
// so passing them all means a local run fails exactly where scoring would.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// game/ and screenshots/ live beside this file, wherever it is invoked
// from; the output directory, when given relatively, is relative to the
// caller's working directory, which is how the local check drives it.
const repoRoot: string = dirname(fileURLToPath(import.meta.url));
const outputDir: string = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

if (outputDir === repoRoot) {
  throw new Error('output directory must not be the repository root itself');
}

mkdirSync(outputDir, { recursive: true });

// Replace, never merge: a stale file left in the output from an earlier
// run would otherwise sneak into the dossier and the graded bundle.
for (const name of ['game', 'screenshots']) {
  const destination = join(outputDir, name);
  rmSync(destination, { recursive: true, force: true });
  cpSync(join(repoRoot, name), destination, { recursive: true });
}

const dossier: Uint8Array = buildDossier(outputDir, CAPS);
writeFileSync(join(outputDir, 'dossier.json'), dossier);

console.log(`dossier.json written to ${outputDir} (${dossier.length} bytes)`);
