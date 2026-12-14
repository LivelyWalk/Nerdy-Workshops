// Runs every entry of the results table on a dataset and writes
// results/<set>.json, results/<set>.md and results/<set>-error-vs-lag.svg.
//   npm run gps:run                      the dev set
//   npm run gps:run -- --set test        the private test set (maintainers)
//   npm run gps:run -- --readme          also refresh the table in README.md
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { ENTRIES, findFilter } from '../filters';
import { aggregate, runFilter, scoreWalk } from '../scorer/metrics';
import { errorLagSvg, markdownTable, type Row } from '../scorer/report';
import { readWalks } from '../src/walkFile';
import { DATASET_VERSION } from '../generator/dataset';

const { values } = parseArgs({ options: { set: { type: 'string', default: 'dev' }, readme: { type: 'boolean', default: false } } });
const root = join(import.meta.dirname, '..');
const dataset = `tier0/${DATASET_VERSION}/${values.set}`;
const walks = readWalks(join(root, 'data', dataset));
// The results carry no commit hash, so CI can check they are up to date: the
// commit that contains them is the code they were made with.

const rows: Row[] = ENTRIES.map((entry) => {
  const spec = findFilter(entry.filter);
  const scored = walks.map((w) => ({ scenario: w.meta.scenario, score: scoreWalk(w.samples, runFilter(spec, entry.params, w.samples)) }));
  const scenarios = [...new Set(scored.map((s) => s.scenario))];
  return {
    label: entry.label,
    group: entry.group,
    overall: aggregate(scored.map((s) => s.score)),
    byScenario: Object.fromEntries(scenarios.map((sc) => [sc, aggregate(scored.filter((s) => s.scenario === sc).map((s) => s.score))])),
  };
});

const outDir = join(root, 'results');
mkdirSync(outDir, { recursive: true });
const table = markdownTable(rows, dataset);
writeFileSync(join(outDir, `${values.set}.json`), JSON.stringify({ dataset, entries: ENTRIES, rows }, null, 2) + '\n');
writeFileSync(join(outDir, `${values.set}.md`), table);
writeFileSync(join(outDir, `${values.set}-error-vs-lag.svg`), errorLagSvg(rows));
console.log(table);

if (values.readme) {
  const readme = join(root, 'README.md');
  const text = readFileSync(readme, 'utf8');
  const start = '<!-- results:start -->';
  const end = '<!-- results:end -->';
  const i = text.indexOf(start), j = text.indexOf(end);
  if (i < 0 || j < 0) throw new Error('README.md has no results markers');
  writeFileSync(readme, text.slice(0, i + start.length) + '\n' + table + '\n![p95 error against lag](results/dev-error-vs-lag.svg)\n' + text.slice(j));
}
