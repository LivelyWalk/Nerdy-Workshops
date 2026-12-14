// Walks are short (a few km), so a flat local map in metres around a fixed
// origin is accurate to centimetres and keeps every filter's maths simple.

export const METERS_PER_DEGREE = 111_320;

export type LatLng = { lat: number; lng: number };
export type XY = { x: number; y: number };

/** A local east (x) / north (y) frame in metres, centred on `origin`. */
export class LocalFrame {
  private readonly cosLat: number;

  constructor(readonly origin: LatLng) {
    this.cosLat = Math.cos((origin.lat * Math.PI) / 180);
  }

  toXY(p: LatLng): XY {
    return {
      x: (p.lng - this.origin.lng) * METERS_PER_DEGREE * this.cosLat,
      y: (p.lat - this.origin.lat) * METERS_PER_DEGREE,
    };
  }

  toLatLng(p: XY): LatLng {
    return {
      lat: this.origin.lat + p.y / METERS_PER_DEGREE,
      lng: this.origin.lng + p.x / (METERS_PER_DEGREE * this.cosLat),
    };
  }
}

/** Distance in metres between two nearby points. */
export function metersBetween(a: LatLng, b: LatLng): number {
  const cosLat = Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180);
  return Math.hypot((b.lat - a.lat) * METERS_PER_DEGREE, (b.lng - a.lng) * METERS_PER_DEGREE * cosLat);
}
