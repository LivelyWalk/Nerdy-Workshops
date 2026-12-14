// Tier 0: synthetic walks with exact ground truth. A walker follows a city-grid
// route made of legs (walk, stand still, ride), and a phone reports a fix
// every few seconds. The phone's error is modelled from what phone GPS does in
// a city:
// - a slowly wandering error (an Ornstein-Uhlenbeck process): consecutive
//   fixes are wrong in the same direction for tens of seconds;
// - independent noise on top of it;
// - rare "jumps": a fix tens of metres off that still claims good accuracy;
// - "poor" fixes that admit a large error.
// Everything is driven by one seed, so the same seed always gives the same walk.
import { LocalFrame, type XY } from '../src/geo';
import type { Sample, WalkMeta } from '../src/types';
import type { Walk } from '../src/walkFile';

/** A neutral origin for synthetic walks. Only the local metres matter. */
const ORIGIN = { lat: 49.6, lng: 6.13 };

export type Leg =
  | { kind: 'walk'; meters: number; speed?: number }
  | { kind: 'stop'; seconds: number }
  | { kind: 'ride'; meters: number; speed: number };

export type Noise = {
  /** Standard deviation of the wandering error (m). */
  driftSigma: number;
  /** How long the wandering error takes to change, in seconds. */
  driftTau: number;
  /** Standard deviation of the independent noise per fix (m). */
  whiteSigma: number;
  /** Share of fixes that are wild jumps. */
  jumpRate: number;
  /** Size range of a jump (m). */
  jumpMeters: [number, number];
  /** Share of fixes that report poor accuracy. */
  poorRate: number;
  /** Accuracy range a normal fix reports (m). */
  accuracy: [number, number];
};

export type Scenario = { name: string; description: string; tags: string[]; legs: Leg[]; noise: Noise; sampleInterval: number };

const CITY: Noise = { driftSigma: 4, driftTau: 30, whiteSigma: 3, jumpRate: 0.03, jumpMeters: [40, 150], poorRate: 0.04, accuracy: [6, 14] };

export const SCENARIOS: Scenario[] = [
  {
    name: 'open-sky',
    description: 'A steady walk in a park. Good fixes, no jumps.',
    tags: ['walk', 'open-sky'],
    legs: [{ kind: 'walk', meters: 800 }],
    noise: { driftSigma: 1.5, driftTau: 40, whiteSigma: 1.5, jumpRate: 0, jumpMeters: [0, 0], poorRate: 0, accuracy: [3, 6] },
    sampleInterval: 3,
  },
  {
    name: 'urban-canyon',
    description: 'A walk between tall buildings: wandering error, jumps and poor fixes.',
    tags: ['walk', 'urban'],
    legs: [{ kind: 'walk', meters: 800 }],
    noise: { ...CITY, driftSigma: 7, whiteSigma: 4, jumpRate: 0.06, poorRate: 0.08 },
    sampleInterval: 3,
  },
  {
    name: 'stop-and-go',
    description: 'A city walk with a two-minute stop to tell a story, then on again.',
    tags: ['walk', 'stop', 'urban'],
    legs: [{ kind: 'walk', meters: 300 }, { kind: 'stop', seconds: 120 }, { kind: 'walk', meters: 300 }],
    noise: CITY,
    sampleInterval: 3,
  },
  {
    name: 'standing-still',
    description: 'Five minutes standing in one place, for example waiting at the meeting point.',
    tags: ['stop', 'urban'],
    legs: [{ kind: 'stop', seconds: 300 }],
    noise: CITY,
    sampleInterval: 3,
  },
  {
    name: 'tram-ride',
    description: 'Walk to a stop, ride a tram at 8 m/s, walk on. Tests recovery from fast movement.',
    tags: ['walk', 'ride', 'urban'],
    legs: [{ kind: 'walk', meters: 150 }, { kind: 'stop', seconds: 30 }, { kind: 'ride', meters: 600, speed: 8 }, { kind: 'walk', meters: 150 }],
    noise: CITY,
    sampleInterval: 3,
  },
];

export const WALK_SPEED = 1.4;

/** Small, fast, seedable PRNG (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(r: () => number) {
  return Math.sqrt(-2 * Math.log(r() || 1e-12)) * Math.cos(2 * Math.PI * r());
}

/** A city-grid route: blocks east and north, turning at random, long enough for `meters`. */
function gridRoute(r: () => number, meters: number): XY[] {
  const pts: XY[] = [{ x: 0, y: 0 }];
  let total = 0;
  let heading = r() < 0.5 ? 0 : 1; // 0 east, 1 north
  while (total < meters + 1) {
    const len = 60 + 120 * r();
    const last = pts[pts.length - 1];
    pts.push(heading === 0 ? { x: last.x + len, y: last.y } : { x: last.x, y: last.y + len });
    total += len;
    heading = 1 - heading;
  }
  return pts;
}

function pointAt(route: XY[], meters: number): XY {
  let left = meters;
  for (let i = 1; i < route.length; i += 1) {
    const a = route[i - 1];
    const b = route[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (left <= len) return { x: a.x + ((b.x - a.x) * left) / len, y: a.y + ((b.y - a.y) * left) / len };
    left -= len;
  }
  return route[route.length - 1];
}

/** When each leg starts and ends, in time and in metres along the route. */
function schedule(legs: Leg[]) {
  let t = 0;
  let d = 0;
  return legs.map((leg) => {
    const t0 = t;
    const d0 = d;
    if (leg.kind === 'stop') t += leg.seconds;
    else {
      t += leg.meters / (leg.speed ?? WALK_SPEED);
      d += leg.meters;
    }
    return { leg, t0, t1: t, d0, d1: d };
  });
}

/** Generates one synthetic walk. */
export function generate(scenario: Scenario, seed: number): Walk {
  const r = rng(seed);
  const plan = schedule(scenario.legs);
  const totalMeters = plan[plan.length - 1].d1;
  const duration = plan[plan.length - 1].t1;
  const route = gridRoute(r, totalMeters);
  const frame = new LocalFrame(ORIGIN);
  const n = scenario.noise;
  const samples: Sample[] = [];
  let driftX = n.driftSigma * gauss(r);
  let driftY = n.driftSigma * gauss(r);
  let t = 0;
  let lastT = 0;
  while (t <= duration) {
    const part = plan.find((p) => t <= p.t1) ?? plan[plan.length - 1];
    const along = part.leg.kind === 'stop' ? part.d0 : part.d0 + ((t - part.t0) / (part.t1 - part.t0)) * (part.d1 - part.d0);
    const truthXY = pointAt(route, along);
    // Ornstein-Uhlenbeck update: keep some of the old error, add fresh error.
    const keep = Math.exp(-(t - lastT) / n.driftTau);
    const fresh = Math.sqrt(1 - keep * keep) * n.driftSigma;
    driftX = keep * driftX + fresh * gauss(r);
    driftY = keep * driftY + fresh * gauss(r);
    lastT = t;
    let ex = driftX + n.whiteSigma * gauss(r);
    let ey = driftY + n.whiteSigma * gauss(r);
    let accuracy = n.accuracy[0] + (n.accuracy[1] - n.accuracy[0]) * r();
    let kind: Sample['kind'] = 'normal';
    const roll = r();
    // The first fixes are clean, so every filter starts from a fair position.
    if (samples.length >= 3 && roll < n.jumpRate) {
      kind = 'jump';
      const angle = 2 * Math.PI * r();
      const size = n.jumpMeters[0] + (n.jumpMeters[1] - n.jumpMeters[0]) * r();
      ex = size * Math.cos(angle);
      ey = size * Math.sin(angle);
    } else if (samples.length >= 3 && roll < n.jumpRate + n.poorRate) {
      kind = 'poor';
      accuracy = 60 + 40 * r();
      ex = 0.6 * accuracy * gauss(r);
      ey = 0.6 * accuracy * gauss(r);
    }
    samples.push({
      fix: { t: round(t, 3), ...roundLL(frame.toLatLng({ x: truthXY.x + ex, y: truthXY.y + ey })), accuracy: round(accuracy, 1) },
      truth: { ...roundLL(frame.toLatLng(truthXY)), moving: part.leg.kind !== 'stop' },
      kind,
    });
    // Phones don't report on a perfect clock.
    t += scenario.sampleInterval * (0.85 + 0.3 * r());
  }
  const meta: WalkMeta = {
    name: `${scenario.name}-s${seed}`,
    tier: 0,
    scenario: scenario.name,
    tags: scenario.tags,
    seed,
    sampleInterval: scenario.sampleInterval,
  };
  return { meta, samples };
}

function round(x: number, digits: number) {
  const f = 10 ** digits;
  return Math.round(x * f) / f;
}

// 7 decimals of a degree is about 1 cm: plenty, and keeps files small.
function roundLL(p: { lat: number; lng: number }) {
  return { lat: round(p.lat, 7), lng: round(p.lng, 7) };
}
