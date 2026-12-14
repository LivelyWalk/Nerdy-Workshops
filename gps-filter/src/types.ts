// The shared vocabulary of the GPS workshop: what a phone reports, what really
// happened, and what a filter returns.

/** One position report from the phone, as its location API gives it. */
export type Fix = {
  /** Seconds from the start of the walk. Real walks never carry a date. */
  t: number;
  lat: number;
  lng: number;
  /** The phone's own claim of its error radius in metres (often optimistic). Null when unknown. */
  accuracy: number | null;
};

/** Where the walker really was at a fix's time. */
export type Truth = {
  lat: number;
  lng: number;
  /** False while the walker stands still. */
  moving: boolean;
};

/** One line of a walk file: the fix, the truth at the same moment, and what kind of fix the generator made. */
export type Sample = {
  fix: Fix;
  truth: Truth;
  /** Synthetic walks only: 'normal', 'jump' (a wild fix that still claims good accuracy) or 'poor' (a fix that admits large error). */
  kind?: 'normal' | 'jump' | 'poor';
};

/** Describes one walk file. Sits next to it as `<name>.meta.json`. */
export type WalkMeta = {
  name: string;
  /** 0 synthetic, 1 controlled real walk, 2 with a reference receiver. */
  tier: 0 | 1 | 2;
  scenario: string;
  tags: string[];
  /** Synthetic walks: the generator seed. */
  seed?: number;
  /** Real walks: phone model and OS. */
  device?: string;
  os?: string;
  /** Roughly how often the phone reported, in seconds. */
  sampleInterval: number;
  /** Real walks: the walker's usual pace in m/s. */
  pace?: number;
};

/** What a filter believes after a fix. */
export type Estimate = {
  t: number;
  lat: number;
  lng: number;
  /** True if the filter thinks the walker is standing still. Leave it out if the filter has no opinion. */
  still?: boolean;
};
