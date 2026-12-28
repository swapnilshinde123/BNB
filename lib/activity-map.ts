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
    ready = true;
  }
  return db;
}

const today = () => Math.floor((Date.now()+19800000)/86400000);

export async function countActivity(event:'click'|'login'|'signup'){
  const place = locationContext.getStore();
  if (!place) return;
  const db = await activityDB();
  await db.prepare(`INSERT INTO city_activity VALUES(?,?,?,?,?,?,?,?,?)
    ON CONFLICT(day,city,region,country) DO UPDATE SET
    added=added+excluded.added, clicks=clicks+excluded.clicks, logins=logins+excluded.logins`)
    .bind(today(),place.city,place.region,place.country,place.lat,place.lng,
      Number(event==='signup'),Number(event==='click'),Number(event!=='click')).run();
}

export async function cityTotals(){
  const db = await activityDB();
  const start = today()-29;
  await db.prepare('DELETE FROM city_activity WHERE day < ?').bind(start).run();
  return (await db.prepare(`SELECT city,region,country,avg(lat) lat,avg(lng) lng,
    sum(added) added,sum(clicks) clicks,sum(logins) logins
    FROM city_activity WHERE day>=? GROUP BY city,region,country`).bind(start).all()).results;
}
