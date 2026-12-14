// Baseline 2: a textbook constant-velocity Kalman filter, one independent
// filter for the east axis and one for the north axis. docs/kalman.md walks
// through every line of `predictAndCorrect`.
//
// Two switches make it a small ablation study on its own:
// - useAccuracy: trust each fix according to its reported accuracy, or treat
//   every fix as equally good (fixedSigma).
// - gateSpeed: ignore a fix that would mean moving faster than this, beyond
//   the fix's own claimed error. 0 turns the gate off.
import { defineFilter } from '../src/filter';
import { LocalFrame } from '../src/geo';

/** State of one axis: position p (m), velocity v (m/s), and their covariance. */
export type AxisState = { p: number; v: number; Ppp: number; Ppv: number; Pvv: number };

/**
 * One Kalman step on one axis.
 * Predict: the walker keeps their velocity for dt seconds, give or take a
 * random acceleration of strength q (m/s²)². Correct: blend in a measured
 * position whose error has standard deviation sigma (m).
 */
export function predictAndCorrect(s: AxisState, dt: number, q: number, measured: number, sigma: number): AxisState {
  // Predict: x' = F x, P' = F P Fᵀ + Q, with F = [[1, dt], [0, 1]] and Q from
  // white-noise acceleration.
  const p = s.p + s.v * dt;
  const v = s.v;
  const Ppp = s.Ppp + 2 * dt * s.Ppv + dt * dt * s.Pvv + (q * dt ** 3) / 3;
  const Ppv = s.Ppv + dt * s.Pvv + (q * dt ** 2) / 2;
  const Pvv = s.Pvv + q * dt;
  // Correct: we measure position only, H = [1, 0].
  const S = Ppp + sigma * sigma; // variance of the innovation
  const Kp = Ppp / S; // Kalman gain for position
  const Kv = Ppv / S; // ... and for velocity
  const innovation = measured - p;
  return {
    p: p + Kp * innovation,
    v: v + Kv * innovation,
    Ppp: (1 - Kp) * Ppp,
    Ppv: (1 - Kp) * Ppv,
    Pvv: Pvv - Kv * Ppv,
  };
}

export const kalman = defineFilter({
  id: 'kalman',
  name: 'Constant-velocity Kalman',
  description: 'A textbook constant-velocity Kalman filter per axis, with optional accuracy weighting and a speed gate.',
  params: {
    accelerationNoise: { type: 'number', default: 0.5, min: 0.01, max: 5, step: 0.01, unit: 'm/s²', description: 'How quickly the walking velocity may change. Higher follows turns faster but smooths less.' },
    useAccuracy: { type: 'boolean', default: true, description: "Weight each fix by the phone's reported accuracy." },
    minSigma: { type: 'number', default: 3, min: 0.5, max: 30, step: 0.5, unit: 'm', description: 'Never trust a fix more than this, whatever accuracy it claims.' },
    fixedSigma: { type: 'number', default: 10, min: 1, max: 50, step: 1, unit: 'm', description: 'The error assumed for every fix when useAccuracy is off.' },
    maxAccuracy: { type: 'number', default: 50, min: 5, max: 500, step: 5, unit: 'm', description: 'Fixes reporting worse accuracy than this are ignored.' },
    gateSpeed: { type: 'number', default: 0, min: 0, max: 50, step: 0.5, unit: 'm/s', description: 'Ignore fixes that imply moving faster than this. 0 turns the gate off.' },
    stillSpeed: { type: 'number', default: 0.3, min: 0, max: 2, step: 0.05, unit: 'm/s', description: 'Below this estimated speed, report standing still.' },
  },
  create: (cfg) => {
    let frame: LocalFrame | undefined;
    let east: AxisState | undefined;
    let north: AxisState | undefined;
    let lastT = 0;
    const q = cfg.accelerationNoise ** 2;
    const sigmaOf = (accuracy: number | null) =>
      cfg.useAccuracy ? Math.max(cfg.minSigma, accuracy ?? cfg.maxAccuracy) : cfg.fixedSigma;
    const estimate = (t: number) => {
      const pos = frame!.toLatLng({ x: east!.p, y: north!.p });
      return { t, ...pos, still: Math.hypot(east!.v, north!.v) < cfg.stillSpeed };
    };
    return {
      update(fix) {
        if (!frame || !east || !north) {
          frame = new LocalFrame(fix);
          const s = sigmaOf(fix.accuracy);
          // Position known to the fix's error; velocity unknown, walking pace or so.
          east = { p: 0, v: 0, Ppp: s * s, Ppv: 0, Pvv: 2 };
          north = { ...east };
          lastT = fix.t;
          return estimate(fix.t);
        }
        const dt = fix.t - lastT;
        const accuracy = fix.accuracy ?? cfg.maxAccuracy;
        if (dt <= 0 || accuracy > cfg.maxAccuracy) return estimate(fix.t);
        const m = frame.toXY(fix);
        if (cfg.gateSpeed > 0) {
          const ex = east.p + east.v * dt;
          const ey = north.p + north.v * dt;
          const unexplained = Math.max(0, Math.hypot(m.x - ex, m.y - ey) - accuracy);
          if (unexplained / dt > cfg.gateSpeed) return estimate(fix.t);
        }
        const sigma = sigmaOf(fix.accuracy);
        east = predictAndCorrect(east, dt, q, m.x, sigma);
        north = predictAndCorrect(north, dt, q, m.y, sigma);
        lastT = fix.t;
        return estimate(fix.t);
      },
    };
  },
});
