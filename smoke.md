## Live smoke test

28/31 checks passed

| Check | Result | Note |
|---|---|---|
| Listings API returns homes | pass | 7 homes |
| GET / | pass | status 200 |
| GET /stays/pune | pass | status 200 |
| GET /rooms/p1 | pass | status 200 |
| GET /my-bookings | pass | status 200 |
| GET /saved-homes | pass | status 200 |
| GET /login | pass | status 200 |
| GET /about | pass | status 200 |
| GET /faq | pass | status 200 |
| GET /host-plan | pass | status 200 |
| GET /sitemap.xml | pass | status 200 |
| GET /robots.txt | pass | status 200 |
| GET /api/status | pass | status 200 |
| GET /api/pricing?propertyId=p1&start=2027-02-10&end=2027-02-12&offer=1 | pass | status 200 |
| GET /api/bookings?availability=p1 | pass | status 200 |
| GET /api/bookings | pass | status 401 |
| GET admin/ | pass | status 200 |
| Home photo loads | pass | 200 image/webp |
| Signed-in request bypasses public cache | pass | private, no-store, max-age=0 |
| Home page renders | pass | 16 images shown, 3820 chars |
| Home page has no script errors | **FAIL** | Error: Minified React error #418; visit https://react.dev/errors/418?args[]=HTML&args[]= for the full message or use the non-minified dev environment for full e |
| Home page has no server errors | pass |  |
| Pune stays page renders | pass | 8 images shown, 5855 chars |
| Pune stays page has no script errors | **FAIL** | Error: Minified React error #418; visit https://react.dev/errors/418?args[]=HTML&args[]= for the full message or use the non-minified dev environment for full e |
| Pune stays page has no server errors | pass |  |
| Property page renders | pass | 12 images shown, 3017 chars |
| Property page has no script errors | **FAIL** | Error: Minified React error #418; visit https://react.dev/errors/418?args[]=HTML&args[]= for the full message or use the non-minified dev environment for full e |
| Property page has no server errors | pass |  |
| Admin login page renders | pass | 2 images shown, 221 chars |
| Admin login page has no script errors | pass |  |
| Admin login page has no server errors | pass |  |