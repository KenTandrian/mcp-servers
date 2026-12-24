import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const bin = resolve(pkgDir, 'node_modules/.bin/tailwindcss');
const input = resolve(pkgDir, 'src/landing.css');
const output = resolve(pkgDir, 'src/landing-css.ts');

const css = execFileSync(bin, ['-i', input, '--minify'], {
  cwd: pkgDir,
  encoding: 'utf8',
});

writeFileSync(output, `export const LANDING_CSS = ${JSON.stringify(css.trim())};\n`, 'utf8');
