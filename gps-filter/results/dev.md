Dataset: `tier0/v0/dev` · ★ = no other row beats it on both p95 error and lag

| Filter | Group | Median error (m) | p95 error (m) | Lag (s) | Distance error | Stop precision | Stop recall | False jumps | Recovery (s) |
|---|---|--:|--:|--:|--:|--:|--:|--:|--:|
| ★ raw | baseline | 6.2 | 37.1 | 0.14 | 297.9 % | – | – | 384 | 0.0 |
| moving-average-5 | baseline | 9.6 | 29.2 | 5.89 | 43.8 % | 0.76 | 0.25 | 131 | 80.7 |
| kalman-plain | baseline | 7.0 | 29.6 | 0.61 | 116.2 % | 0.41 | 0.21 | 256 | 14.6 |
| ★ kalman | baseline | 6.2 | 22.3 | 0.58 | 73.3 % | 0.46 | 0.27 | 138 | 11.5 |
| kalman+gate | baseline | 7.7 | 94.9 | 0.46 (4 stuck) | 27.8 % | 0.47 | 0.30 | 12 | 138.7 |
| kalman+gate −accuracy weighting | ablation | 11.1 | 92.7 | 0.52 (4 stuck) | 27.5 % | 0.44 | 0.30 | 9 | 132.3 |
| kalman+gate −accuracy cut-off | ablation | 7.7 | 94.8 | 0.42 (4 stuck) | 28.8 % | 0.48 | 0.32 | 11 | 138.7 |

p95 error (m) by scenario:

| Filter | open-sky | standing-still | stop-and-go | tram-ride | urban-canyon |
|---|--:|--:|--:|--:|--:|
| raw | 5.3 | 20.4 | 37.3 | 27.9 | 94.4 |
| moving-average-5 | 10.7 | 21.6 | 28.0 | 48.8 | 36.9 |
| kalman-plain | 5.0 | 27.9 | 33.7 | 28.0 | 53.4 |
| kalman | 4.8 | 16.2 | 19.1 | 23.4 | 47.9 |
| kalman+gate | 4.8 | 10.8 | 11.2 | 430.9 | 16.9 |
| kalman+gate −accuracy weighting | 5.0 | 10.8 | 11.4 | 419.7 | 16.7 |
| kalman+gate −accuracy cut-off | 4.8 | 10.9 | 11.1 | 429.8 | 17.4 |
