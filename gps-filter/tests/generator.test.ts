import { describe, expect, it } from 'vitest';
import { metersBetween } from '../src/geo';
import { parseWalk, serializeWalk } from '../src/walkFile';
import { SCENARIOS, WALK_SPEED, generate } from '../generator/generate';

describe('tier 0 generator', () => {
  it('is deterministic: same seed, same walk; other seed, other walk', () => {
    const a = serializeWalk(generate(SCENARIOS[2], 5).samples);
    expect(serializeWalk(generate(SCENARIOS[2], 5).samples)).toBe(a);
    expect(serializeWalk(generate(SCENARIOS[2], 6).samples)).not.toBe(a);
  });

  it('round-trips through the file format', () => {
    const w = generate(SCENARIOS[0], 1);
    expect(parseWalk(serializeWalk(w.samples))).toEqual(w.samples);
  });

  it('truth moves at walking pace and holds still during stops', () => {
    const { samples } = generate(SCENARIOS.find((s) => s.name === 'stop-and-go')!, 3);
    for (let i = 1; i < samples.length; i += 1) {
      const speed = metersBetween(samples[i].truth, samples[i - 1].truth) / (samples[i].fix.t - samples[i - 1].fix.t);
      expect(speed).toBeLessThan(WALK_SPEED + 0.05);
      if (!samples[i - 1].truth.moving && !samples[i].truth.moving) expect(speed).toBeLessThan(1e-3);
    }
    expect(samples.some((s) => !s.truth.moving)).toBe(true);
  });

  it('keeps ordinary fixes near the truth', () => {
    const { samples } = generate(SCENARIOS.find((s) => s.name === 'open-sky')!, 2);
    const errors = samples.map((s) => metersBetween(s.fix, s.truth)).sort((a, b) => a - b);
    expect(errors[Math.floor(errors.length / 2)]).toBeLessThan(5);
  });
});
