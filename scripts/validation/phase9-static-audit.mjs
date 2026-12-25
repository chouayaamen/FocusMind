/**
 * Phase 9 static privacy / dependency / CSP audit (evidence for PRIVACY_AUDIT.md / LICENSE_AUDIT.md).
 * Read-only scan; writes research/technical-discovery/evidence/phase9/static-audit.json.
 */
import { readFileSync, readdirSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT_DIR = join(ROOT, 'research', 'technical-discovery', 'evidence', 'phase9');

function walk(dir, result = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) walk(full, result);
    else result.push(full);
  }
  return result;
}

function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function scan(files, regex, allowlist = []) {
  const hits = [];
  for (const file of files) {
    const rel = relative(ROOT, file).replace(/\\/g, '/');
    if (allowlist.some((entry) => rel === entry || rel.startsWith(entry))) continue;
    const lines = readFileSync(file, 'utf8').split(/\r?\n/);
    lines.forEach((line, index) => {
      if (regex.test(line))
        hits.push({ file: rel, line: index + 1, snippet: line.trim().slice(0, 180) });
      regex.lastIndex = 0;
    });
  }
  return hits;
}

const srcFiles = walk(join(ROOT, 'src')).filter(
  (file) => !file.includes(`${join('src', 'test')}`) && !/\.test\./.test(file),
);
const appFiles = srcFiles.filter((file) => /\.(ts|tsx)$/.test(file));
const codeWithoutComments = new Map(
  appFiles.map((file) => [file, stripComments(readFileSync(file, 'utf8'))]),
);

// 1. Forbidden capture/recording/location APIs in app source.
const forbiddenPatterns = {
  MediaRecorder: /\bMediaRecorder\b/,
  canvasToBlob: /\.toBlob\s*\(/,
  canvasToDataURL: /\.toDataURL\s*\(/,
  captureStream: /\.captureStream\s*\(/,
  audioCaptureTrue: /audio\s*:\s*true/,
  getDisplayMedia: /\bgetDisplayMedia\b/,
  geolocation: /navigator\.geolocation/,
  sessionStorage: /\bsessionStorage\b/,
  cookies: /document\.cookie/,
};
const forbiddenApiHits = {};
for (const [name, pattern] of Object.entries(forbiddenPatterns)) {
  forbiddenApiHits[name] = scan(appFiles, pattern);
}

// 2. Storage/network APIs only in their approved modules.
const localStorageHits = scan(appFiles, /\blocalStorage\b/, ['src/application/session-lock.ts']);
const indexedDbHits = scan(appFiles, /\bindexedDB\b/, ['src/adapters/indexeddb-repository.ts']);
const networkApiHits = scan(
  appFiles,
  /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b/,
  ['src/lib/network-guard.ts'],
);
const workerFiles = [join(ROOT, 'public', 'workers', 'vision.worker.js')];
const workerExternalUrls = scan(workerFiles, /https?:\/\//);
const workerRemoteImport = scan(workerFiles, /importScripts\s*\([^)]*https?:/);

// 3. External URL literals in app source (comments stripped) and index.html references.
const externalUrlHits = [];
for (const [file, source] of codeWithoutComments) {
  if (/https?:\/\//.test(source)) {
    externalUrlHits.push({
      file: relative(ROOT, file).replace(/\\/g, '/'),
      snippet: source.match(/https?:\/\/[^\s'"`]+/g),
    });
  }
}
const indexHtml = readFileSync(join(ROOT, 'index.html'), 'utf8');
const indexExternalRefs = [
  ...indexHtml.matchAll(/(?:src|href)\s*=\s*["'](https?:\/\/[^"']+)/g),
].map((match) => match[1]);

// 4. CSP header audit from vite.config.ts STRICT_CSP block.
const viteConfig = readFileSync(join(ROOT, 'vite.config.ts'), 'utf8');
const strictBlock = /const STRICT_CSP = \[([\s\S]*?)\]\.join/.exec(viteConfig)?.[1] ?? '';
const cspChecks = {
  defaultSelf: strictBlock.includes("default-src 'self'"),
  connectSelf: strictBlock.includes("connect-src 'self'"),
  workerSelf: strictBlock.includes("worker-src 'self'"),
  objectNone: strictBlock.includes("object-src 'none'"),
  frameAncestorsNone: strictBlock.includes("frame-ancestors 'none'"),
  baseUriSelf: strictBlock.includes("base-uri 'self'"),
  formActionNone: strictBlock.includes("form-action 'none'"),
  scriptSelfWasm: strictBlock.includes("script-src 'self' 'wasm-unsafe-eval'"),
  noUnsafeEval: !strictBlock.includes("'unsafe-eval'"),
  coopCoep: /Cross-Origin-Opener-Policy/.test(viteConfig) && /require-corp/.test(viteConfig),
};

// 5. Dependency license inventory.
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const lock = JSON.parse(readFileSync(join(ROOT, 'package-lock.json'), 'utf8'));
const lockPackages = Object.entries(lock.packages)
  .filter(([key]) => key.startsWith('node_modules/'))
  .map(([key, value]) => ({
    name: key.replace(/^node_modules\//, ''),
    version: value.version,
    license: value.license || 'MISSING',
    dev: Boolean(value.dev),
  }));
const prodPackages = lockPackages.filter((entry) => !entry.dev);
const devPackages = lockPackages.filter((entry) => entry.dev);
function countLicenses(entries) {
  const counts = {};
  for (const entry of entries) counts[entry.license] = (counts[entry.license] || 0) + 1;
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
}
const copyleftRegex = /\b(AGPL|GPL|LGPL|SSPL|UNLICENSED|MPL)\b|MISSING/i;
const flaggedProd = prodPackages.filter((entry) => copyleftRegex.test(entry.license));
const flaggedDev = devPackages.filter((entry) => copyleftRegex.test(entry.license));
const missingLicenses = lockPackages.filter((entry) => entry.license === 'MISSING');
const directProduction = Object.fromEntries(
  Object.keys(pkg.dependencies).map((name) => [
    name,
    (
      lockPackages.find(
        (entry) => entry.name === name || entry.name.endsWith(`/node_modules/${name}`),
      ) || { license: 'MISSING', version: '?' }
    ).license,
  ]),
);

const report = {
  date: new Date().toISOString(),
  appVersion: pkg.version,
  staticAudit: {
    sourceFileCount: appFiles.length,
    forbiddenApiHits,
    storageApis: {
      localStorageOutsideLock: localStorageHits,
      indexedDbOutsideAdapter: indexedDbHits,
    },
    networkApisOutsideGuard: networkApiHits,
    workerExternalUrls,
    workerRemoteImport,
    externalUrlLiteralsInAppSource: externalUrlHits,
    indexExternalRefs,
  },
  csp: cspChecks,
  dependencies: {
    directProduction,
    lockPackageCount: lockPackages.length,
    productionPackageCount: prodPackages.length,
    devPackageCount: devPackages.length,
    productionLicenses: countLicenses(prodPackages),
    devLicenses: countLicenses(devPackages),
    flaggedProd,
    flaggedDev: flaggedDev.map((entry) => `${entry.name}@${entry.version} (${entry.license})`),
    missingLicenses,
  },
};

const forbiddenCount = Object.values(forbiddenApiHits).reduce((sum, hits) => sum + hits.length, 0);
const staticViolations =
  forbiddenCount +
  localStorageHits.length +
  indexedDbHits.length +
  networkApiHits.length +
  workerExternalUrls.length +
  workerRemoteImport.length +
  externalUrlHits.length +
  indexExternalRefs.length;
const cspViolations = Object.entries(cspChecks).filter(([, value]) => !value).length;
const prodLicenseViolations = flaggedProd.length + missingLicenses.length;

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(join(OUT_DIR, 'static-audit.json'), JSON.stringify(report, null, 2));
console.log('Static privacy audit:', report.staticAudit);
console.log('CSP checks:', report.csp);
console.log('Dependencies:', {
  directProduction,
  lockPackageCount: report.dependencies.lockPackageCount,
  productionPackageCount: report.dependencies.productionPackageCount,
  devPackageCount: report.dependencies.devPackageCount,
  productionLicenses: report.dependencies.productionLicenses,
  devLicenses: report.dependencies.devLicenses,
  flaggedProd: report.dependencies.flaggedProd.length,
  flaggedDevCount: report.dependencies.flaggedDev.length,
  missingLicenses: report.dependencies.missingLicenses.length,
});
console.log({ staticViolations, cspViolations, prodLicenseViolations });
if (staticViolations > 0 || cspViolations > 0 || prodLicenseViolations > 0) process.exitCode = 1;
