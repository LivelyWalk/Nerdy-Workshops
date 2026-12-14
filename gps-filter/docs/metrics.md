# Metrics

The scorer ([`scorer/metrics.ts`](../scorer/metrics.ts)) runs a filter over a
walk, one estimate per fix, and compares it with the truth. It is
deterministic. Each walk is scored on its own, then the walks are averaged.

| Metric | What it measures | Why it matters |
|---|---|---|
| **Median error** (m) | Distance from estimate to truth at each fix, median over the walk | How far off the dot usually is |
| **p95 error** (m) | The same, 95th percentile | The bad moments people remember |
| **Lag** (s) | The time shift (0–15 s, step 0.25 s) that best lines the estimate up with the truth while the walker moves. If even 15 s doesn't explain the output, the walk counts as **stuck** and is left out of the mean | A smooth dot that is 6 s behind is no use at a corner |
| **Distance error** (%) | \|estimated distance − true distance\| / true distance, over all walks | Distance walked is shown to travellers; jitter inflates it |
| **Stop precision / recall** | When the filter says "standing still", how often is it right, and how many real stops does it catch? Only for filters that say | A stopped guide shouldn't drift on the map |
| **False jumps** | Steps of the estimate at least 15 m longer than the true step. A spike out and back counts twice | Jumps are what users notice first |
| **Recovery** (s) | After the walker starts moving faster than 3 m/s (a tram), seconds until the error is under 15 m for 3 fixes in a row | Filters that refuse fast moves can get stuck |

## Smoothness against responsiveness

No single number ranks filters. A filter can always get smoother by lagging
more. So results are shown as **p95 error against lag**, and a filter is
marked ★ when no other filter beats it on both. We use p95 rather than the
median because the moments a dot is far off are what people notice; the
median hides them. Those ★ filters form the
*Pareto front*; everything else is beaten.

## Honest results

- Tune on the **dev** set only. The **test** set is generated from a secret
  seed and scored by the maintainers.
- A results table names the dataset version; the commit that contains it is
  the code it was made with, and `ENTRIES` in `filters/index.ts` holds the
  parameters.
