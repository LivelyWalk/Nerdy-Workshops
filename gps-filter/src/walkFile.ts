// Reading and writing walk files: one JSON object per line (JSONL), plus a
// `<name>.meta.json` next to it. See docs/data-format.md.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import type { Sample, WalkMeta } from './types';

export type Walk = { meta: WalkMeta; samples: Sample[] };

export function parseWalk(jsonl: string): Sample[] {
  const samples = jsonl
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line, i) => {
      const s = JSON.parse(line) as Sample;
      if (typeof s.fix?.t !== 'number' || typeof s.truth?.lat !== 'number') throw new Error(`Line ${i + 1} is not a sample`);
      return s;
    });
  for (let i = 1; i < samples.length; i += 1) {
    if (samples[i].fix.t <= samples[i - 1].fix.t) throw new Error(`Line ${i + 1}: fixes must be in increasing time order`);
  }
  return samples;
}

export function serializeWalk(samples: Sample[]): string {
  return samples.map((s) => JSON.stringify(s)).join('\n') + '\n';
}

export function writeWalk(dir: string, walk: Walk) {
  writeFileSync(join(dir, `${walk.meta.name}.jsonl`), serializeWalk(walk.samples));
  writeFileSync(join(dir, `${walk.meta.name}.meta.json`), JSON.stringify(walk.meta, null, 2) + '\n');
}

/** Every walk in a folder, sorted by name. */
export function readWalks(dir: string): Walk[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.jsonl'))
    .sort()
    .map((f) => {
      const name = basename(f, '.jsonl');
      const meta = JSON.parse(readFileSync(join(dir, `${name}.meta.json`), 'utf8')) as WalkMeta;
      return { meta, samples: parseWalk(readFileSync(join(dir, f), 'utf8')) };
    });
}
