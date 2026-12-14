// The one plug-in interface. Every filter in the workshop, the baselines and
// LivelyWalk's own smoother included, implements it. The scorer, the command
// line runner and (later) the browser playground only ever talk to this.
import type { Estimate, Fix } from './types';

/** One tunable parameter, described well enough to draw a slider or a checkbox for it. */
export type ParamSpec =
  | { type: 'number'; default: number; min: number; max: number; step?: number; unit?: string; description: string }
  | { type: 'boolean'; default: boolean; description: string };

export type ParamSchema = Record<string, ParamSpec>;

/** The parameter values a schema describes. */
export type ParamValues<S extends ParamSchema> = {
  [K in keyof S]: S[K] extends { type: 'number' } ? number : boolean;
};

/** A running filter for one walk. Fixes arrive in time order. */
export interface GpsFilter {
  /** Takes the next raw fix and returns the position to show for it. */
  update(fix: Fix): Estimate;
  /**
   * Optional: start from a known position, for example several fixes averaged
   * while the walker waited at the meeting point.
   */
  seed?(start: Fix): void;
}

/** A filter design: its name, its parameters, and how to make one. */
export type FilterSpec<S extends ParamSchema = ParamSchema> = {
  /** Short, stable id used on the command line and in results tables. */
  id: string;
  name: string;
  description: string;
  params: S;
  create(params: ParamValues<S>): GpsFilter;
};

/** Defines a filter with full type checking of its parameters. */
export function defineFilter<S extends ParamSchema>(spec: FilterSpec<S>): FilterSpec<S> {
  return spec;
}

/** The default value of every parameter. */
export function defaults<S extends ParamSchema>(schema: S): ParamValues<S> {
  return Object.fromEntries(Object.entries(schema).map(([k, p]) => [k, p.default])) as ParamValues<S>;
}

/**
 * Fills in defaults and checks a parameter set (for example one loaded from a
 * JSON file). Throws on unknown names, wrong types and values out of range.
 */
export function resolveParams<S extends ParamSchema>(schema: S, given: Record<string, unknown> = {}): ParamValues<S> {
  for (const key of Object.keys(given)) {
    if (!(key in schema)) throw new Error(`Unknown parameter "${key}". Known: ${Object.keys(schema).join(', ')}`);
  }
  const out: Record<string, number | boolean> = {};
  for (const [key, spec] of Object.entries(schema)) {
    const value = given[key] ?? spec.default;
    if (spec.type === 'boolean') {
      if (typeof value !== 'boolean') throw new Error(`Parameter "${key}" must be true or false`);
    } else {
      if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`Parameter "${key}" must be a number`);
      if (value < spec.min || value > spec.max) throw new Error(`Parameter "${key}" must be between ${spec.min} and ${spec.max}`);
    }
    out[key] = value as number | boolean;
  }
  return out as ParamValues<S>;
}
