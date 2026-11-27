#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rawUrl = process.argv[2]?.trim();

if (!rawUrl) {
  console.error('Uso: node scripts/qr.mjs <URL>');
  console.error('Ejemplo: node scripts/qr.mjs https://bus-point.onrender.com');
  process.exit(1);
}

let parsedUrl;
try {
  parsedUrl = new URL(rawUrl);
  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new Error('Protocolo no soportado');
  }
} catch {
  console.error(`URL inválida: "${rawUrl}". Debe iniciar con http:// o https://`);
  process.exit(1);
}

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputPath = path.join(repoRoot, 'docs', 'qr-bus-point.png');
mkdirSync(path.dirname(outputPath), { recursive: true });

const npxCommand = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const result = spawnSync(
  npxCommand,
  ['--yes', 'qrcode', '-t', 'png', '-w', '600', '-q', '2', '-o', outputPath, parsedUrl.toString()],
  { stdio: 'inherit' }
);

if (result.error) {
  console.error(`Error al ejecutar npx qrcode: ${result.error.message}`);
  process.exit(1);
}

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

console.log(`QR generado en ${path.relative(repoRoot, outputPath)} para ${parsedUrl.toString()}`);
