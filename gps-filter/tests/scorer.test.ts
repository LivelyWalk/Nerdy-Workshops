import { describe, expect, it } from 'vitest';
import { LocalFrame } from '../src/geo';
import type { Estimate, Sample } from '../src/types';
import { lagOf, quantile, scoreWalk } from '../scorer/metrics';

// A hand-made walk: due east at 1 m/s for 60 s, a fix every second, then 30 s
// standing still. The "phone" is perfect, so every number is known exactly.
const frame = new LocalFrame({ lat: 50, lng: 6 });
function walk(): Sample[] {
  const out: Sample[] = [];
  for (let t = 0; t <= 90; t += 1) {
    const x = Math.min(t, 60);
    const p = frame.toLatLng({ x, y: 0 });
    out.push({ fix: { t, ...p, accuracy: 5 }, truth: { ...p, moving: t < 60 } });
  }
  return out;
}
const at = (t: number, x: number, y = 0, still?: boolean): Estimate => ({ t, ...frame.toLatLng({ x, y }), still });

describe('scorer', () => {
  it('scores a perfect filter as perfect', () => {
    const s = walk();
    const out = s.map((x) => ({ t: x.fix.t, lat: x.truth.lat, lng: x.truth.lng, still: !x.truth.moving }));
    const score = scoreWalk(s, out);
    expect(score.medianError).toBeCloseTo(0, 6);
    expect(score.p95Error).toBeCloseTo(0, 6);
    expect(score.lag).toBe(0);
    expect(score.truthDistance).toBeCloseTo(60, 1);
    expect(score.distanceError).toBeCloseTo(0, 3);
    expect(score.stopPrecision).toBe(1);
    expect(score.stopRecall).toBe(1);
    expect(score.falseJumps).toBe(0);
    expect(score.recovery).toBeNull();
  });

  it('measures lag: an output 3 s behind has a lag of 3 s and 3 m error while walking', () => {
    const s = walk();
    const out = s.map((x) => at(x.fix.t, Math.max(0, Math.min(x.fix.t - 3, 60))));
    expect(lagOf(s, out)).toBe(3);
    const score = scoreWalk(s, out);
    expect(score.medianError).toBeCloseTo(3, 3);
  });

  it('counts a false jump and reports stop precision and recall', () => {
    const s = walk();
    const out = s.map((x, i) => at(x.fix.t, Math.min(x.fix.t, 60), i === 30 ? 40 : 0, x.fix.t >= 50));
    const score = scoreWalk(s, out);
    expect(score.falseJumps).toBe(2); // a spike 40 m off and back is two steps that never happened
    expect(score.stopRecall).toBe(1);
    expect(score.stopPrecision).toBeCloseTo(31 / 41, 6);
  });

  it('marks a filter that never follows the walk as stuck, not as lagging', () => {
    const s = walk();
    const score = scoreWalk(s, s.map((x) => at(x.fix.t, 0)));
    expect(score.lag).toBeNull();
    expect(score.stuck).toBe(true);
  });

  it('gives no stop score to a filter with no opinion', () => {
    const s = walk();
    const score = scoreWalk(s, s.map((x) => ({ t: x.fix.t, lat: x.fix.lat, lng: x.fix.lng })));
    expect(score.stopPrecision).toBeNull();
    expect(score.stopRecall).toBeNull();
  });

  it('measures recovery after a fast movement starts', () => {
    // Stand 10 s, then ride east at 10 m/s. The output stays put for 5 s, then follows exactly.
    const s: Sample[] = [];
    for (let t = 0; t <= 40; t += 1) {
      const x = t <= 10 ? 0 : (t - 10) * 10;
      s.push({ fix: { t, ...frame.toLatLng({ x, y: 0 }), accuracy: 5 }, truth: { ...frame.toLatLng({ x, y: 0 }), moving: t > 10 } });
    }
    const out = s.map((x) => (x.fix.t > 10 && x.fix.t < 16 ? at(x.fix.t, 0) : { t: x.fix.t, lat: x.truth.lat, lng: x.truth.lng }));
    // The ride starts at t = 11. Errors: 10 m at t = 11 (one good fix only), then 20-50 m, then 0 m from t = 16,
    // so three good fixes in a row start at t = 16: recovery is 16 - 11 = 5 s.
    expect(scoreWalk(s, out).recovery).toBe(5);
  });

  it('quantile interpolates', () => {
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(quantile([5], 0.95)).toBe(5);
  });
});
