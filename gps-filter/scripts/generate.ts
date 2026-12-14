// Writes the tier 0 dataset.
//   npm run gps:generate                 dev set (public seeds)
//   NW_TEST_SECRET=… npm run gps:generate -- --test   private test set (never committed)
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { SCENARIOS, generate } from '../generator/generate';
import { writeWalk } from '../src/walkFile';
import { DATASET_VERSION, DEV_SEEDS } from '../generator/dataset';

/** Test seeds come from a secret, so nobody can tune parameters to the test walks. */
function testSeeds(secret: string, scenario: string): number[] {
  return [0, 1, 2, 3].map((i) => {
    let h = 2166136261;
    for (const ch of `${secret}:${scenario}:${i}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    return 1000 + (h % 1_000_000);
  });
}

const test = process.argv.includes('--test');
const secret = process.env.NW_TEST_SECRET;
if (test && !secret) throw new Error('The test set needs NW_TEST_SECRET');
const dir = join(import.meta.dirname, '..', 'data', 'tier0', DATASET_VERSION, test ? 'test' : 'dev');
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
let n = 0;
for (const scenario of SCENARIOS) {
  for (const seed of test ? testSeeds(secret!, scenario.name) : DEV_SEEDS) {
    writeWalk(dir, generate(scenario, seed));
    n += 1;
  }
}
console.log(`Wrote ${n} walks to ${dir}`);
