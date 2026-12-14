// The scorer. Deterministic: the same walks and the same filter always give the
// same numbers. docs/metrics.md explains each metric and why it is there.
import { resolveParams, type FilterSpec } from '../src/filter';
import { metersBetween, type LatLng } from '../src/geo';
import type { Estimate, Sample } from '../src/types';

/** A step of the output this much longer than the true step counts as a false jump (m). */
export const FALSE_JUMP_M = 15;
/** Recovered: the error is back under this (m) for RECOVERY_FIXES fixes in a row. */
export const RECOVERY_M = 15;
export const RECOVERY_FIXES = 3;
/** The truth moves faster than this (m/s): a fast movement starts. */
export const FAST_SPEED = 3;
/** Lags tried when measuring how far the output trails the truth (s). */
export const MAX_LAG_S = 15;
export const LAG_STEP_S = 0.25;

export type WalkScore = {
  fixes: number;
  medianError: number;
  p95Error: number;
  /**
   * Seconds the output trails the truth while moving. Null if the walker never
   * moves, or if no lag up to MAX_LAG_S explains the output (the filter is stuck).
   */
  lag: number | null;
  /** True when the best lag hit MAX_LAG_S: the output doesn't follow the walk at all. */
  stuck: boolean;
  truthDistance: number;
  /** Output distance minus true distance (m). */
  distanceError: number;
  /** Null if the filter never says whether the walker is still. */
  stopPrecision: number | null;
  stopRecall: number | null;
  falseJumps: number;
  /** Mean seconds to recover after each fast movement starts; null if there is none. */
  recovery: number | null;
};

export function runFilter(spec: FilterSpec<any>, params: Record<string, unknown>, samples: Sample[]): Estimate[] {
  const filter = spec.create(resolveParams(spec.params, params));
  return samples.map((s) => filter.update(s.fix));
}

export function quantile(values: number[], q: number): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

/** The true position at time t, interpolated between samples. */
export function truthAt(samples: Sample[], t: number): LatLng {
  if (t <= samples[0].fix.t) return samples[0].truth;
  for (let i = 1; i < samples.length; i += 1) {
    const b = samples[i];
    if (t <= b.fix.t) {
      const a = samples[i - 1];
      const f = (t - a.fix.t) / (b.fix.t - a.fix.t);
      return { lat: a.truth.lat + f * (b.truth.lat - a.truth.lat), lng: a.truth.lng + f * (b.truth.lng - a.truth.lng) };
    }
  }
  return samples[samples.length - 1].truth;
}

/**
 * Lag: the time shift that best lines the output up with the truth, over the
 * moving part of the walk. A filter that shows where the walker was 4 s ago
 * has a lag of about 4 s.
 */
export function lagOf(samples: Sample[], out: Estimate[]): number | null | 'stuck' {
  const moving = samples.map((s, i) => i).filter((i) => samples[i].truth.moving);
  if (moving.length < 5) return null;
  let best = { lag: 0, err: Infinity };
  for (let lag = 0; lag <= MAX_LAG_S + 1e-9; lag += LAG_STEP_S) {
    let sum = 0;
    for (const i of moving) sum += metersBetween(out[i], truthAt(samples, samples[i].fix.t - lag));
    const err = sum / moving.length;
    if (err < best.err - 1e-9) best = { lag, err };
  }
  return best.lag >= MAX_LAG_S - 1e-9 ? 'stuck' : best.lag;
}

function recoveryOf(samples: Sample[], errors: number[]): number | null {
  const times: number[] = [];
  let wasFast = false;
  for (let i = 1; i < samples.length; i += 1) {
    const dt = samples[i].fix.t - samples[i - 1].fix.t;
    const fast = metersBetween(samples[i].truth, samples[i - 1].truth) / dt > FAST_SPEED;
    if (fast && !wasFast) {
      let run = 0;
      let recoveredAt = samples[samples.length - 1].fix.t;
      for (let j = i; j < samples.length; j += 1) {
        run = errors[j] < RECOVERY_M ? run + 1 : 0;
        if (run === RECOVERY_FIXES) {
          recoveredAt = samples[j - RECOVERY_FIXES + 1].fix.t;
          break;
        }
      }
      times.push(recoveredAt - samples[i].fix.t);
    }
    wasFast = fast;
  }
  return times.length ? times.reduce((a, b) => a + b, 0) / times.length : null;
}

export function scoreWalk(samples: Sample[], out: Estimate[]): WalkScore {
  if (out.length !== samples.length) throw new Error('One estimate per fix is required');
  const errors = samples.map((s, i) => metersBetween(out[i], s.truth));
  let truthDistance = 0;
  let outDistance = 0;
  let falseJumps = 0;
  for (let i = 1; i < samples.length; i += 1) {
    const truthStep = metersBetween(samples[i].truth, samples[i - 1].truth);
    const outStep = metersBetween(out[i], out[i - 1]);
    truthDistance += truthStep;
    outDistance += outStep;
    if (outStep - truthStep > FALSE_JUMP_M) falseJumps += 1;
  }
  let tp = 0, fp = 0, fn = 0, opinions = 0;
  samples.forEach((s, i) => {
    const said = out[i].still;
    if (said === undefined) return;
    opinions += 1;
    const still = !s.truth.moving;
    if (said && still) tp += 1;
    else if (said && !still) fp += 1;
    else if (!said && still) fn += 1;
  });
  const anyStill = samples.some((s) => !s.truth.moving);
  const lag = lagOf(samples, out);
  return {
    fixes: samples.length,
    medianError: quantile(errors, 0.5),
    p95Error: quantile(errors, 0.95),
    lag: lag === 'stuck' ? null : lag,
    stuck: lag === 'stuck',
    truthDistance,
    distanceError: outDistance - truthDistance,
    stopPrecision: opinions === 0 ? null : tp + fp === 0 ? (anyStill ? 0 : 1) : tp / (tp + fp),
    stopRecall: opinions === 0 || !anyStill ? null : tp / (tp + fn),
    falseJumps,
    recovery: recoveryOf(samples, errors),
  };
}

/** Averages walk scores; null entries are left out of each mean. */
export function aggregate(scores: WalkScore[]) {
  const mean = (pick: (s: WalkScore) => number | null) => {
    const vals = scores.map(pick).filter((v): v is number => v !== null && Number.isFinite(v));
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  };
  const truth = scores.reduce((a, s) => a + s.truthDistance, 0);
  return {
    walks: scores.length,
    medianError: mean((s) => s.medianError),
    p95Error: mean((s) => s.p95Error),
    /** Mean lag over the walks where the filter follows the walker at all. */
    lag: mean((s) => s.lag),
    /** Walks where the output got stuck and no lag explains it. */
    stuckWalks: scores.filter((s) => s.stuck).length,
    /** Over all walks: |output distance − true distance| / true distance. */
    distanceErrorPct: truth > 0 ? (100 * scores.reduce((a, s) => a + Math.abs(s.distanceError), 0)) / truth : null,
    stopPrecision: mean((s) => s.stopPrecision),
    stopRecall: mean((s) => s.stopRecall),
    falseJumps: scores.reduce((a, s) => a + s.falseJumps, 0),
    recovery: mean((s) => s.recovery),
  };
}

export type Aggregate = ReturnType<typeof aggregate>;
