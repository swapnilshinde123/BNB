## GOMZO perf: after2

| Endpoint | Status | TTFB median ms | TTFB p90 | Server ms | DB queries / ms | Size raw → sent | Cache | ETag / 304 |
|---|---|---|---|---|---|---|---|---|
| Listings API | 200 | 222 | 327 | 27 | 0 / 0 | 9.2 → 2.7 KB (br) | HIT 8/8 | yes, 304 |
| Pricing API | 200 | 123 | 1905 | 16 | 0 / 0 | 0.4 → 0.2 KB (br) | HIT 7/8 | yes, 304 |
| Availability API | 200 | 113 | 1417 | 15 | 0 / 0 | 0.1 → 0.0 KB (br) | HIT 7/8 | yes, 304 |
| Reviews API | 400 | 98 | 120 | 0 | 0 / 0 | 0.0 → 0.0 KB (none) | – 0/8 | no |
| Home page | 200 | 112 | 256 | – | – / – | 83.8 → 14.7 KB (br) | HIT 7/8 | no |
| Pune stays page | 200 | 100 | 436 | – | – / – | 95.2 → 13.4 KB (br) | HIT 7/8 | no |
| Property page | 200 | 108 | 471 | – | – / – | 81.5 → 14.8 KB (br) | HIT 7/8 | no |

| Page | TTFB | FCP | LCP | Load | Requests | KB | Images (KB) |
|---|---|---|---|---|---|---|---|
| Home page | 98 | 288 | 352 | 370 | 62 | 353 | 10 (121) |
| Pune stays page | 104 | 252 | 1040 | 336 | 43 | 213 | 8 (11) |
| Property page | 62 | 204 | 836 | 295 | 68 | 503 | 12 (271) |