// Scores one filter with one parameter file on one folder of walks.
//   npm run gps:score -- --filter kalman --params my.json --data gps-filter/data/tier0/v0/dev
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { findFilter } from '../filters';
import { aggregate, runFilter, scoreWalk } from '../scorer/metrics';
import { readWalks } from '../src/walkFile';

const { values } = parseArgs({
  options: {
    filter: { type: 'string' },
    params: { type: 'string' },
    data: { type: 'string', default: 'gps-filter/data/tier0/v0/dev' },
    walks: { type: 'boolean', default: false },
  },
});
if (!values.filter) throw new Error('--filter is required');
const spec = findFilter(values.filter);
const params = values.params ? JSON.parse(readFileSync(values.params, 'utf8')) : {};
const walks = readWalks(values.data!);
const scores = walks.map((w) => ({ walk: w.meta.name, ...scoreWalk(w.samples, runFilter(spec, params, w.samples)) }));
console.log(JSON.stringify({ filter: spec.id, params, data: values.data, overall: aggregate(scores), ...(values.walks ? { walks: scores } : {}) }, null, 2));
