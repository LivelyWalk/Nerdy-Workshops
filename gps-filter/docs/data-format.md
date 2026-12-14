# Data format

A walk is two files in one folder:

- `<name>.jsonl`: one sample per line, in time order;
- `<name>.meta.json`: what the walk is.

## A sample

```json
{"fix":{"t":5.547,"lat":49.6000313,"lng":6.1300193,"accuracy":7.2},"truth":{"lat":49.6000698,"lng":6.13,"moving":true},"kind":"normal"}
```

| Field | Meaning |
|---|---|
| `fix.t` | Seconds from the start of the walk. Never a date or clock time. |
| `fix.lat`, `fix.lng` | What the phone reported (WGS84 degrees). |
| `fix.accuracy` | The phone's claimed error radius (m), or `null`. |
| `truth.lat`, `truth.lng` | Where the walker really was at `t`. |
| `truth.moving` | `false` while standing still. |
| `kind` | Synthetic walks only: `normal`, `jump` or `poor`. Filters must not read it. |

## Metadata

```json
{ "name": "tram-ride-s1", "tier": 0, "scenario": "tram-ride", "tags": ["walk","ride","urban"], "seed": 1, "sampleInterval": 3 }
```

Real walks (tier 1) also give `device`, `os` and `pace`. They never give a
device id, an account, a name or a date.

## Tiers

| Tier | What | Ground truth |
|---|---|---|
| 0 | Synthetic, from [`generator/generate.ts`](../generator/generate.ts) | Exact |
| 1 | Walks recorded for this workshop on planned public routes (coming) | The planned route, plus checkpoint times |
| 2 | Walks with a survey-grade reference receiver (maybe later) | Centimetre-level |

## Privacy rules for real walks

A GPS trace can identify a person even without a name: where and when a walk
starts and ends often points to a home or a workplace. So real walks in this
dataset are only walks recorded for it, by people who agreed in writing, on
planned routes in public places, with the first and last 200 m cut off and
time made relative.

## Versions

`data/tier0/v0/` is the first, unfrozen version. Frozen versions get a DOI so
papers can cite them. A frozen version never changes; a fix makes a new
version.
