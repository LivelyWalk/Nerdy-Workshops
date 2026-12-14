// Baseline 1: the average of the last N fixes. Smooth, but it trails a moving
// walker by about half the window, and one wild fix drags it for N fixes.
import { defineFilter } from '../src/filter';
import { LocalFrame, type XY } from '../src/geo';

export const movingAverage = defineFilter({
  id: 'moving-average',
  name: 'Moving average',
  description: 'The plain average of the last N fixes.',
  params: {
    window: { type: 'number', default: 5, min: 1, max: 30, step: 1, unit: 'fixes', description: 'How many recent fixes to average.' },
    stillSpeed: { type: 'number', default: 0.4, min: 0, max: 2, step: 0.05, unit: 'm/s', description: 'Below this speed across the window, report standing still.' },
  },
  create: ({ window, stillSpeed }) => {
    let frame: LocalFrame | undefined;
    const recent: Array<XY & { t: number }> = [];
    return {
      update(fix) {
        frame ??= new LocalFrame(fix);
        recent.push({ ...frame.toXY(fix), t: fix.t });
        while (recent.length > Math.round(window)) recent.shift();
        const x = recent.reduce((s, p) => s + p.x, 0) / recent.length;
        const y = recent.reduce((s, p) => s + p.y, 0) / recent.length;
        const first = recent[0];
        const last = recent[recent.length - 1];
        const span = last.t - first.t;
        const still = span > 0 ? Math.hypot(last.x - first.x, last.y - first.y) / span < stillSpeed : undefined;
        return { t: fix.t, ...frame.toLatLng({ x, y }), still };
      },
    };
  },
});
