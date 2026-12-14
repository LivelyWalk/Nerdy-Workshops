// Every filter the runner knows, and the named variants that make up the
// results table. Add yours here.
import type { FilterSpec } from '../src/filter';
import { kalman } from './kalman';
import { movingAverage } from './movingAverage';
import { raw } from './raw';

export const FILTERS: FilterSpec<any>[] = [raw, movingAverage, kalman];

/** A filter with a fixed parameter set, as it appears in the results table. */
export type Entry = { label: string; filter: string; params: Record<string, unknown>; group: 'baseline' | 'ablation' };

export const ENTRIES: Entry[] = [
  { label: 'raw', filter: 'raw', params: {}, group: 'baseline' },
  { label: 'moving-average-5', filter: 'moving-average', params: { window: 5 }, group: 'baseline' },
  { label: 'kalman-plain', filter: 'kalman', params: { useAccuracy: false, maxAccuracy: 500 }, group: 'baseline' },
  { label: 'kalman', filter: 'kalman', params: {}, group: 'baseline' },
  { label: 'kalman+gate', filter: 'kalman', params: { gateSpeed: 3 }, group: 'baseline' },
  // Ablations: the gated Kalman with one part switched off at a time.
  { label: 'kalman+gate −accuracy weighting', filter: 'kalman', params: { gateSpeed: 3, useAccuracy: false }, group: 'ablation' },
  { label: 'kalman+gate −accuracy cut-off', filter: 'kalman', params: { gateSpeed: 3, maxAccuracy: 500 }, group: 'ablation' },
  // LivelyWalk's own smoother joins here once it is published (see docs/livelywalk-smoother.md).
];

export function findFilter(id: string): FilterSpec<any> {
  const f = FILTERS.find((x) => x.id === id);
  if (!f) throw new Error(`No filter "${id}". Known: ${FILTERS.map((x) => x.id).join(', ')}`);
  return f;
}
