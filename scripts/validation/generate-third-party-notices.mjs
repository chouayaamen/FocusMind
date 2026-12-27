/**
 * Generates docs/legal/THIRD_PARTY_NOTICES.md from package-lock.json + installed packages and
 * public/models/manifest.json. Run after npm ci/prepare-assets: node scripts/validation/generate-third-party-notices.mjs
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'docs', 'legal', 'THIRD_PARTY_NOTICES.md');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const lock = JSON.parse(readFileSync(join(ROOT, 'package-lock.json'), 'utf8'));
const manifestPath = join(ROOT, 'public', 'models', 'manifest.json');
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : null;

function readPackageMeta(lockKey, lockEntry) {
  const name = lockKey.replace(/^node_modules\//, '');
  let meta = {};
  const pkgPath = join(ROOT, lockKey, 'package.json');
  if (existsSync(pkgPath)) {
    try {
      meta = JSON.parse(readFileSync(pkgPath, 'utf8'));
    } catch {
      meta = {};
    }
  }
  const repository =
    typeof meta.repository === 'string'
      ? meta.repository
      : meta.repository && typeof meta.repository.url === 'string'
        ? meta.repository.url
        : null;
  return {
    name,
    version: lockEntry.version || meta.version || '',
    license: lockEntry.license || meta.license || 'UNKNOWN',
    dev: Boolean(lockEntry.dev),
    homepage: meta.homepage || null,
    repository,
  };
}

const packages = Object.entries(lock.packages)
  .filter(([key]) => key.startsWith('node_modules/'))
  .map(([key, entry]) => ({ key, ...readPackageMeta(key, entry) }))
  .sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));

const production = packages.filter((entry) => !entry.dev);
const devOnly = packages.filter((entry) => entry.dev);
const directProd = Object.keys(pkg.dependencies || {});

function licenseCounts(entries) {
  const counts = {};
  for (const entry of entries) counts[entry.license] = (counts[entry.license] || 0) + 1;
  return Object.entries(counts).sort(([a], [b]) => a.localeCompare(b));
}

function licenseCandidateFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => /^(licen[cs]e|copying|notice)(\.(md|txt|markdown))?$/i.test(name))
    .sort();
}

const notices = [];
const missingLicenseFiles = [];
for (const entry of production) {
  const dir = join(ROOT, entry.key);
  const candidates = licenseCandidateFiles(dir);
  if (candidates.length === 0) {
    missingLicenseFiles.push(`${entry.name}@${entry.version}`);
    continue;
  }
  const contents = candidates
    .map((name) => {
      const text = readFileSync(join(dir, name), 'utf8').replace(/\r\n/g, '\n').trim();
      return `#### ${name}\n\n\`\`\`text\n${text}\n\`\`\``;
    })
    .join('\n\n');
  notices.push(`### ${entry.name}@${entry.version} — ${entry.license}\n\n${contents}`);
}

const lines = [];
lines.push('# FocusMind AI — Third-Party Notices');
lines.push('');
lines.push(`- Application version: ${pkg.version}`);
lines.push(`- Generated: ${new Date().toISOString()}`);
lines.push(
  '- Scope: production dependencies bundled/served by the app, plus the complete lockfile inventory (including build/test devDependencies that are not shipped in the web bundle).',
);
lines.push(
  '- Project license (`OQ-04`) is still undecided; these notices cover third-party components only.',
);
lines.push('');
lines.push('## Summary');
lines.push('');
lines.push(`- Direct production dependencies (${directProd.length}): ${directProd.join(', ')}.`);
lines.push(
  `- Production packages in lockfile (${production.length}): ${licenseCounts(production)
    .map(([license, count]) => `${license}: ${count}`)
    .join('; ')}.`,
);
lines.push(
  `- Dev-only packages in lockfile (${devOnly.length}): ${licenseCounts(devOnly)
    .map(([license, count]) => `${license}: ${count}`)
    .join('; ')}.`,
);
lines.push(
  '- Production license families: MIT, ISC, BSD-3-Clause, Apache-2.0, and one MIT/ISC/BSD-3-Clause compound entry — all permissive.',
);
lines.push(
  '- Dev-only notes: MPL-2.0 entries are the `lightningcss` platform binaries used at build time (not shipped in the app bundle); `caniuse-lite` is CC-BY-4.0 data used at build time; BlueOak-1.0.0/0BSD are permissive.',
);
lines.push('');
lines.push('## Bundled/local vision assets');
lines.push('');
if (manifest) {
  lines.push('- `@mediapipe/tasks-vision` WASM files (copied to `/wasm/mediapipe/`):');
  for (const file of manifest.mediapipeWasm || []) {
    lines.push(`  - ${file.file}: ${file.size} bytes, SHA-256 \`${file.sha256}\``);
  }
  lines.push('- Models (self-hosted in `/models/`, verified SHA-256 at preparation):');
  for (const model of manifest.models || []) {
    lines.push(
      `  - ${model.name}: ${model.licenseNote}; source ${model.sourceUrl}; SHA-256 \`${model.sha256}\``,
    );
  }
} else {
  lines.push('- Model manifest not found at generation time; run `npm run prepare-assets` first.');
}
lines.push(
  '- Phase 2/5/9 evaluation fixture images/Y4M files are local-only test inputs and are not shipped in the application bundle or `dist/`.',
);
lines.push(
  '- Alert tones are synthesized locally with Web Audio (no audio assets). Icons are from the `lucide-react` package (ISC).',
);
lines.push('');
lines.push('## Bundled fonts (landing page)');
lines.push('');
lines.push(
  'The landing page self-hosts two variable fonts in `/fonts/` under the SIL Open Font License 1.1. License texts are also stored in `docs/legal/licenses/`.',
);
lines.push('');
const bundledFonts = [
  {
    name: 'Fredoka',
    file: 'public/fonts/fredoka.woff2',
    licenseFile: 'docs/legal/licenses/fredoka-OFL.txt',
    copyright:
      'Copyright 2016 The Fredoka Project Authors (https://github.com/hafontia/Fredoka-One)',
  },
  {
    name: 'DM Sans',
    file: 'public/fonts/dm-sans.woff2',
    licenseFile: 'docs/legal/licenses/dm-sans-OFL.txt',
    copyright: 'Copyright 2014 The DM Sans Project Authors (https://github.com/googlefonts/dm-fonts)',
  },
];
for (const font of bundledFonts) {
  if (!existsSync(join(ROOT, font.file))) continue;
  lines.push(
    `- \`${font.name}\` (\`${font.file}\`): ${font.copyright}. SIL Open Font License 1.1.`,
  );
  const licensePath = join(ROOT, font.licenseFile);
  if (existsSync(licensePath)) {
    lines.push('');
    lines.push('```text');
    lines.push(readFileSync(licensePath, 'utf8').trim());
    lines.push('```');
  }
}
lines.push('');
lines.push('## Production dependency license texts');
lines.push('');
if (missingLicenseFiles.length > 0) {
  lines.push(
    `Missing license file in node_modules for: ${missingLicenseFiles.join(', ')}. See package metadata/license field and upstream repository.`,
  );
  lines.push('');
}
lines.push(notices.join('\n\n'));
lines.push('');
lines.push('## Complete lockfile inventory');
lines.push('');
lines.push('| Package | Version | License | Scope |');
lines.push('| --- | --- | --- | --- |');
for (const entry of packages) {
  lines.push(
    `| ${entry.name.replace(/\|/g, '\\|')} | ${entry.version} | ${String(entry.license).replace(/\|/g, '\\|')} | ${entry.dev ? 'dev' : 'production'} |`,
  );
}
lines.push('');

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, lines.join('\n'), 'utf8');
console.log(
  JSON.stringify(
    {
      out: OUT,
      productionPackages: production.length,
      devPackages: devOnly.length,
      directProduction: directProd.length,
      productionLicenseFilesMissing: missingLicenseFiles,
      bytes: Buffer.byteLength(lines.join('\n'), 'utf8'),
    },
    null,
    2,
  ),
);
