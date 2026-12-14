# The Kalman filter, on this code

This note explains the constant-velocity Kalman filter in
[`filters/kalman.ts`](../filters/kalman.ts), line by line. You need first-year
linear algebra and the idea of a variance. Nothing else.

## 1. The problem

A phone reports a position every few seconds. Each report (a *fix*) is wrong
by a few metres in a city, sometimes by much more. We want to show where the
walker really is: not jumping around, and not trailing behind.

Two simple ideas both fail:

- **Show every fix (`raw`).** No lag, but the dot jumps around, and the
  distance walked comes out far too long: every jitter adds metres. On the dev
  set it is about 3× the true distance.
- **Average the last few fixes (`moving-average`).** Smooth, but it trails a
  moving walker by about half the window: 5 fixes, 3 s apart, is 6 s behind.

The Kalman filter combines a **model** of how a walker moves with the
**measurements**, and weighs each by how much it can be trusted.

## 2. The state

We work in a flat local map in metres (`src/geo.ts`): `x` east, `y` north.
The two axes are filtered independently, so everything below is for one axis.

The filter's belief about one axis is a Gaussian over two numbers:

- `p`, the position (m), and `v`, the velocity (m/s);
- the covariance matrix `P = [[Ppp, Ppv], [Ppv, Pvv]]`: how unsure we are
  about each, and how the two errors are related.

`AxisState` in the code holds exactly these five numbers.

## 3. Predict: the motion model

Between two fixes, `dt` seconds apart, we assume the walker keeps their
velocity:

```
p ← p + v·dt
v ← v
```

In matrix form the state `s = [p, v]` becomes `F s` with
`F = [[1, dt], [0, 1]]`. The uncertainty grows: `P ← F P Fᵀ + Q`.

`Q` is the part we don't model: a walker speeds up, slows down and turns. We
treat that as a random acceleration with spectral density `q` (the parameter
`accelerationNoise`, squared). Integrating it over `dt` gives

```
Q = q · [[dt³/3, dt²/2],
         [dt²/2, dt   ]]
```

Expand `F P Fᵀ + Q` by hand and you get exactly the three lines for `Ppp`,
`Ppv` and `Pvv` in `predictAndCorrect`. Try it: it is a good exercise.

**What `q` means in practice.** Small `q`: the filter believes the walker moves
in straight lines at a steady pace. Very smooth, but slow to follow a turn or
a stop. Large `q`: it believes anything can happen, so it follows the fixes,
noise included. This one number is the smoothness-against-lag trade-off.

## 4. Correct: blending in a fix

A fix measures position only: `H = [1, 0]`. Its error has standard deviation
`sigma`. The *innovation* is how far the fix is from where we predicted:
`measured − p`. Its variance is `S = Ppp + sigma²`, our uncertainty plus the
fix's.

The Kalman gain decides how far to move towards the fix:

```
Kp = Ppp / S        Kv = Ppv / S
p ← p + Kp · innovation
v ← v + Kv · innovation
```

If we are very unsure (`Ppp` large) and the fix is good (`sigma` small), `Kp`
is near 1 and we jump to the fix. If we are sure and the fix is poor, `Kp` is
near 0 and we barely move. The velocity is corrected too, through `Ppv`: a
fix that is consistently ahead of us means we are going faster than we
thought.

Finally the uncertainty shrinks: `P ← (I − K H) P`, which is the last three
lines of the function.

## 5. Where `sigma` comes from: accuracy weighting

Phones report an accuracy radius with every fix. With `useAccuracy` on, each
fix's `sigma` is that radius (never below `minSigma`, because phones are
optimistic between buildings). A fix claiming 30 m then moves the estimate
much less than one claiming 5 m. With it off, every fix gets the same
`fixedSigma`.

On the dev set, using the reported accuracy cuts the p95 error substantially:
compare `kalman-plain` (which ignores accuracy entirely: no weighting and no
cut-off for poor fixes) with `kalman`. The ablation rows separate the two
parts.

## 6. What a Kalman filter can't do alone

The Kalman filter assumes Gaussian errors. City GPS has **jumps**: a fix 100 m
off that still claims 8 m accuracy. The filter trusts it and swings towards
it. That is the false-jump count in the table.

A **gate** (`gateSpeed`) refuses fixes that would mean moving impossibly fast.
It removes almost all false jumps. But look at the `tram-ride` column: when the
walker *really* moves fast, the gate refuses every fix and the filter is stuck
at the tram stop, hundreds of metres behind (the table marks those walks as
"stuck"). A gate needs a way to let go.

That is where LivelyWalk's own smoother adds its parts: it resets after a run
of refused fixes that agree with each other, and it has a standing-still mode
so the position doesn't drift while the walker waits. It will join this
workshop as its own filter, with switches to turn each part off.

## 7. Exercises

1. Set `accelerationNoise` to 0.1 and then to 3. Run
   `npm run gps:score -- --filter kalman --params my.json` for each and plot
   median error against lag. Where is the best trade-off for a walking tour?
2. Derive the `Q` matrix above from a white-noise acceleration.
3. The two axes are independent here. When is that wrong? What would a
   4-state filter (x, y, vx, vy) with one covariance matrix change?
4. Make the gate let go: after N refused fixes that follow on from each other,
   restart the filter at the newest one. Does `tram-ride` recover?
