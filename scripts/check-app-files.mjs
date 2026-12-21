// Golden check for src/lib/manifest/appFiles.ts (no test runner in this repo):
//  1. January 2027: Studio's real Publish download -> both files exactly as shipped (fixtures).
//  2. CDN: November 2026 (last Kotlin month) background rotation, and every background URL exists.
// Run: npm run check:app-files
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ts from 'typescript';

const src = readFileSync(new URL('../src/lib/manifest/appFiles.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const mod = join(mkdtempSync(join(tmpdir(), 'app-files-')), 'appFiles.mjs');
writeFileSync(mod, js);
const { buildAppFiles, BG_URLS } = await import(mod);

let failed = 0;
function expectSame(label, got, want) {
  if (got === want) return console.log(`ok   ${label}`);
  failed++;
  const i = [...got].findIndex((ch, k) => ch !== want[k]);
  console.log(`FAIL ${label} first difference at char ${i}:\n  got:  ${JSON.stringify(got.slice(i - 80, i + 80))}\n  want: ${JSON.stringify(want.slice(i - 80, i + 80))}`);
}

const fx = (name) => readFileSync(new URL(`./fixtures/app-files/${name}`, import.meta.url), 'utf8');
const [jan1, jan2] = buildAppFiles(2027, 1, JSON.parse(fx('2027_01_studio.json')));
expectSame('2027-01 en_exp_2.json from Studio download', jan1.json, fx('2027_01_en_exp_2.json'));
expectSame('2027-01 v2 en.json from Studio download', jan2.json, fx('2027_01_v2_en.json'));

const CDN = 'https://static.gratefulness.me/gratitude-daily-zen';
try {
  // November 2026 was the last month the Kotlin tool made: background rotation must match it.
  const nov = await fetch(`${CDN}/2026/11/en_exp_2.json`).then((r) => r.json());
  const [o1] = buildAppFiles(2026, 11, nov);
  const bg = (m) => Object.keys(m).sort().flatMap((d) => m[d].map((c) => c.bgImageUrl.replace(/\.jpe?g$/, ''))).join('\n'); // Kotlin used .jpeg for 34/35
  expectSame('2026-11 background rotation matches Kotlin (CDN)', bg(JSON.parse(o1.json)), bg(nov));
  // Every background the rotation can pick must exist.
  const bad = [];
  for (const u of BG_URLS) if ((await fetch(u, { method: 'HEAD' })).status !== 200) bad.push(u);
  expectSame('all 36 background URLs return 200', bad.join('\n'), '');
} catch (e) {
  console.log(`skip CDN checks (unreachable: ${e.message})`);
}
process.exit(failed ? 1 : 0);
