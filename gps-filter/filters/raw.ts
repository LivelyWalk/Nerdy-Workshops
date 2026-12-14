// Baseline 0: no filter at all. Every fix is shown as it arrives. Any filter
// that can't beat this on position error isn't worth its lag.
import { defineFilter } from '../src/filter';

export const raw = defineFilter({
  id: 'raw',
  name: 'Raw fixes',
  description: 'Shows every fix exactly as the phone reported it.',
  params: {},
  create: () => ({
    update: (fix) => ({ t: fix.t, lat: fix.lat, lng: fix.lng }),
  }),
});
