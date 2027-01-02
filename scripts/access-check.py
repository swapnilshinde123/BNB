#!/usr/bin/env python3
"""Cross-account check on the local site (npm run dev on 127.0.0.1:5173).

Adds a second signed-in user ("intruder") to the local database, then tries another guest's
booking and home on every API. Exits 1 if any answer leaks the other guest's data."""
import glob, hashlib, json, sqlite3, sys, time, urllib.request

B = 'http://127.0.0.1:5173'
T = 'intruderTokenAAAAAAAAAAAAAAAAAAAAAAAAAAAA1'
files = [f for f in glob.glob('.wrangler/state/v3/d1/**/*.sqlite', recursive=True) if 'metadata' not in f]
if not files: sys.exit('No local database yet: start npm run dev and open the site once.')
c = sqlite3.connect(files[0])
now = int(time.time() * 1000)
c.execute("CREATE TABLE IF NOT EXISTS user_sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,email TEXT NOT NULL,name TEXT NOT NULL,picture TEXT,created_at INTEGER NOT NULL,last_seen INTEGER NOT NULL)")
c.execute("INSERT OR REPLACE INTO user_sessions VALUES(?,?,?,?,?,?,?)", (hashlib.sha256(T.encode()).hexdigest(), 'intruder-1', 'intruder@evil.test', 'Intruder', None, now, now))
c.commit()
rows = c.execute("SELECT id,user_id,email,property_id FROM bookings WHERE user_id!='intruder-1' ORDER BY created_at DESC LIMIT 2").fetchall()
if len(rows) < 1: sys.exit('Make one booking on the local site first, then run this again.')
BK, OWNER_ID, OWNER_EMAIL, P = rows[0]
BK2 = rows[1][0] if len(rows) > 1 else BK
leaks = []

def call(m, path, body=None):
    req = urllib.request.Request(B + path, method=m, data=json.dumps(body).encode() if body is not None else None,
                                 headers={'Authorization': 'Bearer ' + T, 'Content-Type': 'application/json', 'Origin': B})
    try:
        r = urllib.request.urlopen(req, timeout=20); code = r.status; txt = r.read().decode('utf8', 'replace')
    except urllib.error.HTTPError as e:
        code = e.code; txt = e.read().decode('utf8', 'replace')
    except Exception as e:
        code = 'ERR'; txt = str(e)
    leak = code == 200 and any(k and k in txt for k in [OWNER_EMAIL, BK, BK2, OWNER_ID])
    if leak: leaks.append(f'{m} {path}')
    print(f"{'LEAK!' if leak else '':6} {code} {m:6} {path[:70]:70} {txt[:80].replace(chr(10), ' ')}")

for m,p,b in [
 ('GET','/api/bookings',None),('GET',f'/api/bookings?id={BK}',None),('GET',f'/api/bookings?booking={BK}',None),
 ('PATCH','/api/bookings',{'id':BK,'status':'cancelled'}),('PATCH','/api/bookings',{'id':BK,'action':'confirm'}),
 ('GET',f'/api/messages?booking={BK}',None),('GET',f'/api/messages?booking={BK}&as=host',None),('POST','/api/messages',{'booking':BK,'body':'hi','as':'guest'}),('POST','/api/messages',{'booking':BK,'body':'hi','as':'host'}),
 ('GET',f'/api/bookings/invoice?id={BK}',None),('GET',f'/api/bookings/invoice?booking={BK}',None),
 ('POST','/api/bookings/payment',{'id':BK2,'paid':True,'utr':'412345678901'}),('POST','/api/bookings/payment',{'booking':BK2,'cancel':True}),('POST','/api/bookings/payment',{'id':BK2,'cancel':True}),
 ('GET',f'/api/bookings/offline?id={BK}',None),('POST','/api/bookings/offline',{'id':BK}),
 ('GET',f'/api/guest-id?booking={BK}',None),('GET',f'/api/guest-id/file?booking={BK}',None),
 ('POST','/api/reviews',{'bookingId':BK,'rating':5,'text':'x'}),('GET',f'/api/claims?booking={BK}',None),
 ('GET',f'/api/pricing?admin=1&propertyId={P}',None),('GET','/api/properties?admin=1',None),('PUT','/api/properties',{'id':P,'name':'hacked'}),
 ('GET',f'/api/accounts?propertyId={P}',None),('GET','/api/accounts',None),('GET',f'/api/availability?propertyId={P}',None),('POST','/api/availability',{'propertyId':P,'dates':['2027-09-01']}),
 ('GET',f'/api/channels?propertyId={P}',None),('GET','/api/channels/reservations',None),('GET','/api/team',None),('GET','/api/company',None),('GET','/api/payment-settings',None),
 ('GET','/api/payments/payout-account',None),('GET','/api/host-setup',None),('GET',f'/api/tv?propertyId={P}',None),('GET','/api/host-requests',None),('GET','/api/activity',None),('GET','/api/activity-map',None),('GET','/api/email',None),('GET','/api/host-directory',None),('GET','/api/contact',None),
 ('GET',f'/api/payments/gateway?booking={BK2}',None),('POST','/api/payments/gateway',{'booking':BK2}),('GET','/api/push',None),('GET','/api/tv/sync-key',None),('GET','/api/community',None),('GET','/api/whatsapp',None),('GET','/api/properties/review',None),('GET','/api/photos/hd',None),('GET','/api/pricing/suggest?propertyId='+P,None),('GET','/api/listing-preview',None),('GET','/api/geocode?q=pune',None)]:
    call(m,p,b)

call('POST', '/api/reviews', {'bookingId': BK, 'rating': 5, 'comment': 'Lovely stay, great host and clean rooms.'})
print()
if leaks:
    print('Another guest\'s data was returned by:', *leaks, sep='\n - ')
    sys.exit(1)
print('No cross-account access: every request for another guest\'s booking or home was refused or empty.')
