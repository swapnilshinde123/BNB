// The Google Apps Script a host pastes into script.google.com once. It runs in the host's own Google account,
// reads only Airbnb "Reservation confirmed" emails (read-only Gmail access) and sends Gomzo each guest's first
// name, Airbnb confirmation code and check-in date, so the TV greets the guest by name. Nothing else leaves Gmail.
export const AIRBNB_SYNC_MANIFEST = `{
  "timeZone": "Asia/Kolkata",
  "runtimeVersion": "V8",
  "exceptionLogging": "STACKDRIVER",
  "oauthScopes": [
    "https://www.googleapis.com/auth/gmail.readonly",
    "https://www.googleapis.com/auth/script.external_request",
    "https://www.googleapis.com/auth/script.scriptapp"
  ]
}
`;

export function airbnbSyncScript(key: string, origin = "https://www.gomzo.co") {
  return `// Gomzo · Airbnb guest names for your TV screen.
// Reads only Airbnb booking-confirmation emails and sends Gomzo the guest's first name,
// Airbnb confirmation code and check-in date. Run "setup" once; it then checks every 30 minutes.
var GOMZO_URL = '${origin}/api/tv/guest-sync';
var GOMZO_KEY = '${key}';

function setup() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'syncGuests') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('syncGuests').timeBased().everyMinutes(30).create();
  syncGuests();
}

function syncGuests() {
  var threads = GmailApp.search('from:airbnb subject:(confirmed OR arrives) newer_than:180d', 0, 150);
  var guests = [], seen = {};
  threads.forEach(function (t) {
    t.getMessages().forEach(function (m) {
      var g = parse_(m.getSubject(), m.getPlainBody(), m.getDate());
      if (g && !seen[g.code]) { seen[g.code] = true; guests.push(g); }
    });
  });
  if (!guests.length) { Logger.log('No Airbnb confirmations found yet.'); return 0; }
  var res = UrlFetchApp.fetch(GOMZO_URL, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + GOMZO_KEY },
    payload: JSON.stringify({ guests: guests.slice(0, 200) })
  });
  Logger.log(res.getResponseCode() + ' ' + res.getContentText());
  return guests.length;
}

var MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

function parse_(subject, body, sent) {
  var code = (String(body).match(/\\b(HM[A-Z0-9]{8})\\b/) || String(subject).match(/\\b(HM[A-Z0-9]{8})\\b/) || [])[1];
  if (!code) return null;
  var head = String(subject) + '\\n' + String(body).slice(0, 600);
  var who = head.match(/confirmed[!.]?\\s*[-\\u2013\\u2014:]?\\s*([^\\n]+?)\\s+(?:arrives|is arriving|will arrive)\\s+([^\\n]+)/i);
  if (!who) return null;
  var name = who[1].trim().split(/\\s+/)[0];
  return { code: code, name: name, checkIn: date_(who[2], sent) };
}

// "Dec 8", "8 Dec", "December 8, 2026" -> 2026-12-08, using the email's date to pick the year.
function date_(text, sent) {
  var m = String(text).match(/([A-Za-z]{3,9})\\.?\\s+(\\d{1,2})(?:,?\\s+(\\d{4}))?/) || null, mon, day, year;
  if (m && MONTHS[m[1].slice(0, 3).toLowerCase()] !== undefined) { mon = MONTHS[m[1].slice(0, 3).toLowerCase()]; day = +m[2]; year = m[3] ? +m[3] : 0; }
  else {
    m = String(text).match(/(\\d{1,2})\\s+([A-Za-z]{3,9})\\.?(?:,?\\s+(\\d{4}))?/);
    if (!m || MONTHS[m[2].slice(0, 3).toLowerCase()] === undefined) return null;
    mon = MONTHS[m[2].slice(0, 3).toLowerCase()]; day = +m[1]; year = m[3] ? +m[3] : 0;
  }
  if (!year) { year = sent.getFullYear(); if (new Date(year, mon, day) < new Date(sent.getTime() - 45 * 86400000)) year++; }
  return year + '-' + ('0' + (mon + 1)).slice(-2) + '-' + ('0' + day).slice(-2);
}
`;
}
