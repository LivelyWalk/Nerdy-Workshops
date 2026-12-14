# Contributing

Thank you for helping! Every workshop here is a small, self-contained problem
with a fixed dataset and a fixed scorer, so you can show that your change is
better, and by how much.

## Set up

```bash
npm ci
npm test
npm run gps:run
```

Node 20 or newer. No other tools.

## Add a filter (GPS workshop)

1. Create `gps-filter/filters/<yourFilter>.ts` with `defineFilter(...)`: an id,
   a name, a parameter schema and `create(params)`. `filters/movingAverage.ts`
   is a short example.
2. Register it in `gps-filter/filters/index.ts`, in `FILTERS`, and add one or
   more rows to `ENTRIES` with the parameters you want in the table.
3. Run `npm run gps:run -- --readme` and commit the updated `results/` and
   README table.
4. Open a pull request. CI runs the tests and the scorer and shows the numbers.

Rules:
- Tune only on the **dev** set. Maintainers score the private test set.
- A filter sees fixes one at a time, in order, and never the truth or `kind`.
- Keep filters pure TypeScript with no runtime dependencies, so they also run in
  the browser and on the phone.

## Licences

By contributing you agree that your code is licensed under Apache-2.0 and any
data under CC BY 4.0, as in `LICENSE` and `gps-filter/data/LICENSE`.
