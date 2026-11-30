export type SetupItem={id:string;title:string;detail:string;section:'properties'|'payments'|'channels'|'requests'|'bookings';propertyId?:string;actionable:boolean};
export type SetupHome={id:string;name:string;image?:string;photos?:string[];whatsapp?:boolean;linked?:boolean;reviewStatus?:string;reviewReason?:string};
export function setupItems(homes:SetupHome[],paid:boolean,calendars:{platform?:string;property_id:string;last_synced_at:number|null;last_error:string|null}[],superAdmin=false,now=Date.now()):SetupItem[]{
 const items:SetupItem[]=[];
 if(!homes.length)items.push({id:'first-home',title:'Add your first property',detail:'Add the home details, photos and location to get started.',section:'properties',actionable:true});
 if(!paid)items.push({id:'payments',title:'Add your UPI payment details',detail:'Save a valid UPI ID and payee name so guests can pay after approval.',section:'payments',actionable:true});
 for(const p of homes){
  const add=(kind:string,title:string,detail:string,section:SetupItem['section']='properties',actionable=true)=>items.push({id:p.id+':'+kind,title,detail:p.name+' · '+detail,section,propertyId:p.id,actionable});
  if(!p.image&&!p.photos?.length)add('photos','Property photos missing','Add at least one clear property photo.');
  if(!p.whatsapp)add('whatsapp','Add a host WhatsApp number','Save a valid contact number for booking assistance.');
  if(p.reviewStatus==='rejected')add('review','Property changes requested',p.reviewReason||'Review the requested changes and submit the property again.');
  if(p.reviewStatus==='pending')add('approval',superAdmin?'Review property submission':'Property approval pending',superAdmin?'Open property requests to review this home.':'Your submission is with Gomzo for review.',superAdmin?'requests':'properties',superAdmin);
  const feeds=calendars.filter(c=>c.property_id===p.id);
  if(p.linked&&!feeds.some(c=>c.platform==='airbnb'))add('calendar','Connect your Airbnb calendar','A listing link does not sync availability. Add the calendar export (.ics) link.','channels');
  if(feeds.some(c=>c.last_error||!c.last_synced_at||now-c.last_synced_at>24*60*60*1000))add('sync','Calendar sync needs attention','Check the calendar link and run sync again.','channels');
 }
 return items;
}
export const SETUP_REMINDER_INTERVAL=5*24*60*60*1000;
