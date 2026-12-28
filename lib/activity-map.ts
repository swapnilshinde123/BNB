import {database} from './server';
import {locationContext} from './activity-location';

let ready = false;
async function activityDB(){
  const db = database();
  if (!ready) {
    await db.prepare(`CREATE TABLE IF NOT EXISTS city_activity(
      day INTEGER, city TEXT, region TEXT, country TEXT, lat REAL, lng REAL,
      added INTEGER, clicks INTEGER, logins INTEGER,
      PRIMARY KEY(day,city,region,country))`).run();
    await db.prepare(`CREATE TABLE IF NOT EXISTS postal_activity(
      day INTEGER, city TEXT, region TEXT, country TEXT, pin TEXT, lat REAL, lng REAL,
      added INTEGER, clicks INTEGER, logins INTEGER,
      PRIMARY KEY(day,city,region,country,pin))`).run();
    await db.prepare(`CREATE TABLE IF NOT EXISTS activity_daily(
      day INTEGER, city TEXT, region TEXT, country TEXT, pin TEXT, lat REAL, lng REAL,
      added INTEGER, clicks INTEGER, logins INTEGER, views INTEGER,
      PRIMARY KEY(day,city,region,country,pin))`).run();
    ready = true;
  }
  return db;
}

const today = () => Math.floor((Date.now()+19800000)/86400000);

export async function countActivity(event:'view'|'click'|'login'|'signup'){
  const place = locationContext.getStore();
  if (!place) return;
  const db = await activityDB();
  await db.prepare(`INSERT INTO activity_daily VALUES(?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(day,city,region,country,pin) DO UPDATE SET
    added=added+excluded.added, clicks=clicks+excluded.clicks, logins=logins+excluded.logins, views=views+excluded.views`)
    .bind(today(),place.city,place.region,place.country,place.pin,place.lat,place.lng,
      Number(event==='signup'),Number(event==='click'),Number(event==='signup'||event==='login'),Number(event==='view')).run();
}

export async function cityTotals(){
  const db = await activityDB();
  const start = today()-29;
  await db.prepare('DELETE FROM city_activity WHERE day < ?').bind(start).run();
  await db.prepare('DELETE FROM postal_activity WHERE day < ?').bind(start).run();
  await db.prepare('DELETE FROM activity_daily WHERE day < ?').bind(start).run();
  const {results} = await db.prepare(`SELECT city,region,country,pin,avg(lat) lat,avg(lng) lng,
    sum(added) added,sum(clicks) clicks,sum(logins) logins,sum(views) views FROM (
      SELECT city,region,country,'' pin,lat,lng,added,clicks,logins,0 views FROM city_activity WHERE day>=?
      UNION ALL
      SELECT city,region,country,pin,lat,lng,added,clicks,logins,0 views FROM postal_activity WHERE day>=?
      UNION ALL
      SELECT city,region,country,pin,lat,lng,added,clicks,logins,views FROM activity_daily WHERE day>=?
    ) GROUP BY city,region,country,pin`).bind(start,start,start).all<{
      city:string;region:string;country:string;pin:string;lat:number;lng:number;
      added:number;clicks:number;logins:number;views:number;
    }>();
  type Area = typeof results[number];
  const cities = new Map<string,Area & {areas:Area[]}>();
  for (const row of results) {
    const id = JSON.stringify([row.city,row.region,row.country]);
    const city = cities.get(id) ?? {...row,pin:'',added:0,clicks:0,logins:0,views:0,areas:[] as Area[]};
    city.added += row.added;
    city.clicks += row.clicks;
    city.logins += row.logins;
    city.views += row.views;
    if (row.city.toLowerCase()==='pune' && row.country==='IN') {
      city.lat=18.52;
      city.lng=73.86;
      city.areas.push(row);
    }
    cities.set(id,city);
  }
  return Array.from(cities.values());
}
