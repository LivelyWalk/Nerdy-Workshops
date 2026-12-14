import { describe, expect, it } from 'vitest';
import { FILTERS, ENTRIES, findFilter } from '../filters';
import { defaults, resolveParams } from '../src/filter';
import { LocalFrame, metersBetween } from '../src/geo';
import { SCENARIOS, generate } from '../generator/generate';
import { aggregate, runFilter, scoreWalk } from '../scorer/metrics';

describe('plug-in interface', () => {
  it('every filter runs with its defaults and returns one estimate per fix', () => {
    const walk = generate(SCENARIOS[1], 1);
    for (const spec of FILTERS) {
      const out = runFilter(spec, {}, walk.samples);
      expect(out).toHaveLength(walk.samples.length);
      for (const e of out) expect(Number.isFinite(e.lat) && Number.isFinite(e.lng)).toBe(true);
    }
  });

  it('every results-table entry names a real filter with valid parameters', () => {
    for (const e of ENTRIES) expect(() => resolveParams(findFilter(e.filter).params, e.params)).not.toThrow();
  });

  it('rejects unknown, mistyped and out-of-range parameters', () => {
    const { params } = findFilter('kalman');
    expect(() => resolveParams(params, { nope: 1 })).toThrow(/Unknown/);
    expect(() => resolveParams(params, { useAccuracy: 'yes' })).toThrow(/true or false/);
    expect(() => resolveParams(params, { gateSpeed: -1 })).toThrow(/between/);
    expect(resolveParams(params, {})).toEqual(defaults(params));
  });
});

describe('baselines', () => {
  const frame = new LocalFrame({ lat: 50, lng: 6 });
  const straight = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ t: i * 3, ...frame.toLatLng({ x: i * 3 * 1.4, y: 0 }), accuracy: 5 }));

  it('the Kalman filter follows a clean straight walk closely and learns its speed', () => {
    const filter = findFilter('kalman').create(defaults(findFilter('kalman').params));
    const fixes = straight(40);
    let last;
    for (const f of fixes) last = filter.update(f);
    expect(metersBetween(last!, fixes.at(-1)!)).toBeLessThan(0.5);
    expect(last!.still).toBe(false);
  });

  it('the moving average trails a walk by about half its window', () => {
    const filter = findFilter('moving-average').create({ window: 5, stillSpeed: 0.4 });
    const fixes = straight(20);
    let last;
    for (const f of fixes) last = filter.update(f);
    expect(metersBetween(last!, fixes.at(-1)!)).toBeCloseTo(2 * 3 * 1.4, 3);
  });

  it('accuracy weighting helps on the urban dev walks', () => {
    const walks = [1, 2, 3, 4].map((s) => generate(SCENARIOS.find((x) => x.name === 'urban-canyon')!, s));
    const score = (params: Record<string, unknown>) =>
      aggregate(walks.map((w) => scoreWalk(w.samples, runFilter(findFilter('kalman'), params, w.samples)))).p95Error!;
    expect(score({ useAccuracy: true })).toBeLessThan(score({ useAccuracy: false }));
  });
});
