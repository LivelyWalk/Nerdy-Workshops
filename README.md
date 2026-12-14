# Nerdy-Workshops

Open workshops on the algorithms behind [LivelyWalk](https://livelywalk.com),
live guided walks through a city you want to see. Each workshop is a real problem
from the product, with a dataset, a scorer, baselines and the maths explained,
so students and researchers can study it, benchmark it and improve it.

| Workshop | Problem | Status |
|---|---|---|
| [GPS filter](gps-filter/) | Show where a walking guide really is, from noisy phone GPS | Baselines, scorer and synthetic data ready |

## Quick start

```bash
npm ci
npm test
npm run gps:run      # scores every filter on the dev set
```

See [CONTRIBUTING.md](CONTRIBUTING.md) to add your own.

## Authors

Nerdy-Workshops is a collaboration between [LivelyWalk](https://github.com/LivelyWalk)
and [Arsham Mostaani](https://github.com/a-mostaani), who created it and
maintains it. To cite it, use [CITATION.cff](CITATION.cff) (GitHub's "Cite this
repository" button).

## Licences

Code: [Apache-2.0](LICENSE). Data: [CC BY 4.0](gps-filter/data/LICENSE).
