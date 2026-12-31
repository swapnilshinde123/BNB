## GOMZO perf: after

| Endpoint | Status | TTFB median ms | TTFB p90 | Server ms | DB queries / ms | Size raw → sent | Cache | ETag / 304 |
|---|---|---|---|---|---|---|---|---|
| Listings API | 200 | 216 | 2482 | 25 | 0 / 0 | 9.2 → 2.7 KB (br) | HIT 7/8 | yes, 304 |
| Pricing API | 200 | 88 | 2257 | 14 | 0 / 0 | 0.4 → 0.2 KB (br) | HIT 6/8 | yes, 304 |
| Availability API | 200 | 86 | 324 | 8 | 0 / 0 | 0.1 → 0.0 KB (br) | HIT 7/8 | yes, 304 |
| Reviews API | 400 | 71 | 91 | 0 | 0 / 0 | 0.0 → 0.0 KB (none) | – 0/8 | no |
| Home page | 200 | 87 | 184 | – | – / – | 83.8 → 14.8 KB (br) | HIT 7/8 | no |
| Pune stays page | 200 | 66 | 1508 | – | – / – | 95.2 → 13.5 KB (br) | HIT 7/8 | no |
| Property page | 200 | 65 | 505 | – | – / – | 81.1 → 14.5 KB (br) | HIT 7/8 | no |

| Page | TTFB | FCP | LCP | Load | Requests | KB | Images (KB) |
|---|---|---|---|---|---|---|---|
| Home page | 67 | 244 | 328 | 269 | 62 | 353 | 10 (121) |
| Pune stays page | 71 | 248 | 1084 | 304 | 43 | 213 | 8 (11) |
| Property page | 40 | 228 | 1492 | 261 | 68 | 503 | 12 (271) |