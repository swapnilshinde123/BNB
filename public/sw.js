// Gomzo service worker: shows booking alerts for hosts.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{let d={title:'Gomzo',body:'You have a new update.',url:'/host?section=bookings'};try{d={...d,...e.data.json()}}catch{}
 e.waitUntil(Promise.all([self.registration.showNotification(d.title,{body:d.body,icon:'/brand/favicon-192.png?v=gomzo-g3',badge:'/brand/favicon-96.png',tag:d.tag,renotify:!!d.tag,silent:false,requireInteraction:true,data:{url:d.url},vibrate:[200,100,200,100,300]}),
  // Open Gomzo tabs play the booking chime too.
  self.clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>list.forEach(c=>c.postMessage({type:'gomzo-push',title:d.title,body:d.body})))]))});
self.addEventListener('notificationclick',e=>{e.notification.close();const url=new URL((e.notification.data&&e.notification.data.url)||'/host',self.location.origin).href;
 e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{for(const c of list){if(c.url.startsWith(self.location.origin)&&'focus' in c){c.navigate(url);return c.focus()}}return self.clients.openWindow(url)}))});
