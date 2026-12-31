## GOMZO perf: before

| Endpoint | Status | TTFB median ms | TTFB p90 | Server ms | DB queries / ms | Size raw → sent | Cache | ETag / 304 |
|---|---|---|---|---|---|---|---|---|
| Listings API | 200 | 748 | 2321 | 684 | 13 / 2958 | 9.2 → 2.7 KB (br) | – 0/8 | no |
| Pricing API | 200 | 1170 | 2451 | 1120 | 7 / 1776 | 0.4 → 0.2 KB (br) | – 0/8 | no |
| Availability API | 200 | 989 | 2183 | 908 | 7 / 1586 | 0.1 → 0.0 KB (br) | – 0/8 | no |
| Reviews API | 400 | 52 | 250 | 0 | 0 / 0 | 0.0 → 0.0 KB (none) | – 0/8 | no |
| Home page | 200 | 69 | 166 | – | – / – | 83.8 → 14.6 KB (br) | HIT 7/8 | no |
| Pune stays page | 200 | 55 | 436 | – | – / – | 95.2 → 13.3 KB (br) | HIT 7/8 | no |
| Property page | 200 | 361 | 469 | – | – / – | 81.1 → 14.3 KB (br) | – 0/8 | no |

| Page | TTFB | FCP | LCP | Load | Requests | KB | Images (KB) |
|---|---|---|---|---|---|---|---|
| Home page | 47 | 232 | 308 | 255 | 55 | 353 | 3 (121) |
| Pune stays page | 46 | 184 | 1056 | 200 | 43 | 213 | 8 (11) |
| Property page | 271 | 404 | 424 | 436 | 54 | 353 | 3 (121) |