/**
 * Phase 10 clean-install reproducibility check.
 * Copies the repository (excluding node_modules/dist/.git/prototypes/prepared vision binaries) to a
 * temporary directory, runs `npm ci`, `npm run prepare-assets`, typecheck, lint, format check, tests
 * and production build, then compares the clean `dist/` against the working tree `dist/`.
 *
 * Writes research/technical-discovery/evidence/phase10/clean-install.json.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT_DIR = join(ROOT, 'research', 'technical-discovery', 'evidence', 'phase10');
const CLEAN_DIR = join(ROOT, '..', 'FocusMind-clean-install-check');
const isWindows = process.platform === 'win32';

function run(command, cwd, timeout = 300000) {
  const started = Date.now();
  const result = spawnSync(command, {
    cwd,
    shell: true,
    encoding: 'utf8',
    timeout,
    maxBuffer: 30 * 1024 * 1024,
    env: { ...process.env, CI: '1' },
  });
  const output = `${result.stdout || ''}\n${result.stderr || ''}`.trim();
  return {
    command,
    status: result.status,
    ok: result.status === 0,
    durationMs: Date.now() - started,
    outputTail: output.slice(-1800),
  };
}

function listDist(dir) {
  if (!existsSync(dir)) return {};
  const files = {};
  const walk = (current) => {
    for (const entry of readdirSync(current)) {
      const full = join(current, entry);
      const stat = statSync(full);
      if (stat.isDirectory()) walk(full);
      else {
        const rel = relative(dir, full).replace(/\\/g, '/');
        files[rel] = {
          size: stat.size,
          sha256: createHash('sha256').update(readFileSync(full)).digest('hex'),
        };
      }
    }
  };
  walk(dir);
  return files;
}

function copyRepository(destination) {
  rmSync(destination, { recursive: true, force: true });
  cpSync(ROOT, destination, {
    recursive: true,
    filter: (source) => {
      const rel = relative(ROOT, source).replace(/\\/g, '/');
      if (!rel) return true;
      const first = rel.split('/')[0];
      if (['node_modules', 'dist', '.git', 'prototypes'].includes(first)) return false;
      if (rel === 'public/wasm' || rel.startsWith('public/wasm/')) return false;
      if (rel === 'public/models') return true;
      if (rel === 'public/models/manifest.json') return true;
      if (rel.startsWith('public/models/')) return false;
      return true;
    },
  });
}

mkdirSync(OUT_DIR, { recursive: true });
console.log(`Copying repository to clean temp directory: ${CLEAN_DIR}`);
copyRepository(CLEAN_DIR);

const commands = [];
const steps = [
  ['npm ci --no-audit --no-fund', 300000],
  ['npm run prepare-assets', 300000],
  ['npm run typecheck', 180000],
  ['npm run lint', 180000],
  ['npm run format:check', 180000],
  ['npm run test', 300000],
  ['npm run build', 180000],
];
let aborted = false;
for (const [command, timeout] of steps) {
  process.stdout.write(`clean install: ${command} ...\n`);
  const result = run(command, CLEAN_DIR, timeout);
  commands.push(result);
  console.log(`  status=${result.status} durationMs=${result.durationMs}`);
  if (!result.ok) {
    console.error(result.outputTail);
    aborted = true;
    break;
  }
}

const rootDist = listDist(join(ROOT, 'dist'));
const cleanDist = listDist(join(CLEAN_DIR, 'dist'));
const allKeys = [...new Set([...Object.keys(rootDist), ...Object.keys(cleanDist)])].sort();
const differences = [];
for (const key of allKeys) {
  if (key === 'models/manifest.json') continue; // contains per-run preparedAt timestamp
  if (!rootDist[key]) differences.push({ file: key, issue: 'missing in root dist' });
  else if (!cleanDist[key]) differences.push({ file: key, issue: 'missing in clean dist' });
  else if (rootDist[key].sha256 !== cleanDist[key].sha256) {
    differences.push({
      file: key,
      issue: 'sha256 mismatch',
      root: rootDist[key].sha256,
      clean: cleanDist[key].sha256,
    });
  }
}
const manifestPath = join(ROOT, 'public', 'models', 'manifest.json');
const cleanManifestPath = join(CLEAN_DIR, 'public', 'models', 'manifest.json');
const cleanManifest = existsSync(cleanManifestPath)
  ? JSON.parse(readFileSync(cleanManifestPath, 'utf8'))
  : null;

const report = {
  date: new Date().toISOString(),
  appVersion: JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version,
  environment: {
    platform: process.platform,
    node: process.version,
    npm: run('npm --version', ROOT, 30000).outputTail,
    cleanDir: CLEAN_DIR,
  },
  aborted,
  commands,
  prepareAssets: {
    modelsDownloadedInCleanDir: cleanManifest
      ? cleanManifest.models?.map((model) => ({
          name: model.name,
          size: model.size,
          sha256: model.sha256,
          downloadedNow: model.downloadedNow,
        }))
      : null,
    manifestMatchesRoot:
      existsSync(manifestPath) && existsSync(cleanManifestPath)
        ? JSON.stringify(
            (() => {
              const m = JSON.parse(readFileSync(manifestPath, 'utf8'));
              return {
                mediapipeWasm: m.mediapipeWasm,
                models: m.models?.map((model) => ({
                  name: model.name,
                  size: model.size,
                  sha256: model.sha256,
                })),
              };
            })(),
          ) ===
          JSON.stringify({
            mediapipeWasm: cleanManifest?.mediapipeWasm,
            models: cleanManifest?.models?.map((model) => ({
              name: model.name,
              size: model.size,
              sha256: model.sha256,
            })),
          })
        : false,
  },
  distComparison: {
    rootFileCount: Object.keys(rootDist).length,
    cleanFileCount: Object.keys(cleanDist).length,
    identical: differences.length === 0 && Object.keys(rootDist).length > 0,
    differences,
  },
};
writeFileSync(join(OUT_DIR, 'clean-install.json'), JSON.stringify(report, null, 2));
console.log(
  JSON.stringify(
    {
      aborted,
      commands: commands.map((entry) => ({
        command: entry.command,
        status: entry.status,
        ok: entry.ok,
        durationMs: entry.durationMs,
      })),
      prepareAssets: report.prepareAssets,
      distComparison: report.distComparison,
    },
    null,
    2,
  ),
);
if (!aborted) {
  rmSync(CLEAN_DIR, { recursive: true, force: true });
} else {
  console.log(`Clean dir kept for inspection: ${CLEAN_DIR}`);
  process.exitCode = 1;
}
if (!report.distComparison.identical) process.exitCode = 1;
