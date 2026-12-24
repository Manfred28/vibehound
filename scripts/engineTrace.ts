import { readFileSync, writeFileSync } from 'node:fs';
import {
  buildStandardTraceCases,
  runHeadlessTraceCase,
  type HeadlessTraceResult,
} from './lib/headlessEngine';

function parseArg(flag: string): string | null {
  const idx = process.argv.indexOf(flag);
  if (idx >= 0 && process.argv[idx + 1]) return process.argv[idx + 1];
  return null;
}

const outPath = parseArg('--out');
const comparePath = parseArg('--compare');

const cases = buildStandardTraceCases();
const results: HeadlessTraceResult[] = cases.map((c) => runHeadlessTraceCase(c));

let failed = false;
console.log('=== Winghound Roguelike Engine Trace ===');
for (const r of results) {
  console.log(
    `${r.id.padEnd(24)} frames=${r.framesStepped} shots=${r.rootShotsFired} dashes=${r.dashesUsed} dmg=${r.damageDealt} kills=${r.kills} nan=${r.hadNaN}`
  );
  if (r.hadNaN || r.rootShotsFired <= 0) {
    failed = true;
  }
}

if (outPath) {
  writeFileSync(outPath, JSON.stringify(results, null, 2));
  console.log(`Wrote trace baseline to ${outPath}`);
}

if (comparePath) {
  const baseline = JSON.parse(readFileSync(comparePath, 'utf-8')) as HeadlessTraceResult[];
  const diffs: string[] = [];
  for (let i = 0; i < results.length; i += 1) {
    const a = JSON.stringify(baseline[i]);
    const b = JSON.stringify(results[i]);
    if (a !== b) {
      diffs.push(`Diff in ${results[i].id}:\n  before: ${a}\n  after:  ${b}`);
    }
  }
  if (diffs.length > 0) {
    console.error(diffs.join('\n'));
    process.exit(1);
  }
  console.log('Exact trace parity confirmed against baseline.');
}

if (failed) {
  console.error('Engine trace failed health assertions (NaN or 0 shots).');
  process.exit(1);
}
