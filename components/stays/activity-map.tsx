'use client';
import {Eye,UserPlus,MousePointerClick,LogIn} from 'lucide-react';
import './activity-map.css';
import {useEffect,useRef,useState} from 'react';

const metrics = [
  {key:'views',icon:Eye,label:'Website views',color:'#136e83'},
  {key:'added',icon:UserPlus,label:'Users added',color:'#197354'},
  {key:'clicks',icon:MousePointerClick,label:'Website clicks',color:'#bb4e18'},
  {key:'logins',icon:LogIn,label:'User logins',color:'#4756ad'}
] as const;
type Metric = typeof metrics[number]['key'];
type City = Record<Metric,number> & {pin?:string;areas?:City[];city:string;region:string;country:string;lat:number;lng:number};
const districts:Record<string,[string,number,number]>={
  '411001':['Camp',18.52,73.88], '411004':['Deccan',18.516,73.84],
  '411005':['Shivajinagar',18.53,73.85], '411007':['Aundh',18.56,73.81],
  '411014':['Viman Nagar / Kharadi',18.56,73.93], '411028':['Hadapsar',18.50,73.93],
  '411038':['Kothrud',18.51,73.81], '411045':['Baner / Balewadi',18.57,73.78],
  '411057':['Wakad / Hinjawadi',18.60,73.75], '411036':['Mundhwa',18.53,73.93]
};
const areaName=(row:City)=>row.pin?[districts[row.pin]?.[0],row.pin].filter(Boolean).join(' · '):'Area unavailable';
const title = (row:City)=>[row.city,row.region,row.country].filter(Boolean).join(', ');

export function ActivityMap({loadMap}:{loadMap:()=>Promise<any>}){
  const container=useRef<HTMLDivElement>(null);
  const [opens,setOpens]=useState<Record<string,number>|null>(null);
  const [cities,setCities]=useState<City[]>([]);
  const [selected,setSelected]=useState<Metric|null>(null);
  const [refresh,setRefresh]=useState(0);
  const [updated,setUpdated]=useState('');
  const [status,setStatus]=useState('Loading activity…');
  const [mapError,setMapError]=useState(false);
  const mapRef=useRef<any>(null);
  const view=useRef<{center:any;zoom:number}|null>(null);
  const [detail,setDetail]=useState(false);
  const pune=cities.find(c=>c.city.toLowerCase()==='pune'&&c.country==='IN');
  const visible=metrics.filter(m=>!selected || selected===m.key || (selected==='views'&&m.key==='clicks'));
  const count=(city:City)=>visible.reduce((sum,m)=>sum+city[m.key],0);
  const rows=(detail?pune?.areas||[]:cities).filter(row=>count(row)>0).sort((a,b)=>count(b)-count(a));

  useEffect(()=>{
    const tick=()=>{if(!document.hidden)setRefresh(v=>v+1)};
    const timer=setInterval(tick,30000);
    document.addEventListener('visibilitychange',tick);
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick)};
  },[]);

  useEffect(()=>{
    const controller=new AbortController();
    if(!refresh)setStatus('Loading activity…');
    fetch('/api/activity-map?opens=1',{signal:controller.signal,cache:'no-store'})
      .then(res=>{if(!res.ok)throw Error();return res.json()})
      .then(data=>{
        if(!Array.isArray(data.cities))throw Error();
        if(!controller.signal.aborted){setOpens(data.opens);setCities(prev=>JSON.stringify(prev)===JSON.stringify(data.cities)?prev:data.cities);
          setUpdated(new Date().toLocaleTimeString('en-IN'));setStatus('')}
      }).catch(()=>{if(!controller.signal.aborted)setStatus('Activity unavailable. Try Refresh.')});
    return ()=>controller.abort();
  },[refresh]);

  function showPune(){
    mapRef.current?.setView([18.54,73.86],11,{animate:false});
    setDetail(true);
  }
  function showCities(){
    mapRef.current?.setView([22,79],4,{animate:false});
    view.current=null;
    setDetail(false);
  }
  useEffect(()=>{
    let disposed=false, map:any, observer:ResizeObserver|undefined;
    setMapError(false);
    loadMap().then(L=>{
      if(disposed || !container.current)return;
      map=L.map(container.current,{scrollWheelZoom:true,minZoom:2}).setView([22,79],4);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
        attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom:18
      }).addTo(map);
      mapRef.current=map;
      const points:number[][]=[];
      const groups=new Map<string,City[]>();
      for(const row of rows){
        if(!row.country || (detail&&!row.pin))continue;
        const location=detail&&row.pin?districts[row.pin]:undefined;
        const point=location?[location[1],location[2]]:[row.lat,row.lng];
        const key=point.join(',');
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key)!.push(row);
      }
      for(const [key,group] of groups){
        const point=key.split(',').map(Number);
        points.push(point);
        const popup=document.createElement('div');
        popup.style.cssText='font:14px/1.45 system-ui,sans-serif;color:#183b2d;min-width:155px;overflow-wrap:anywhere';
        for(const row of group){
        const heading=document.createElement('strong');
        heading.style.cssText='display:block;font-size:15px;padding:4px 8px 9px 0;border-bottom:1px solid #e4ebe7;margin-bottom:5px';
        heading.textContent=detail?areaName(row):title(row);
        popup.append(heading);
        for(const m of visible){
          const line=document.createElement('div');
          line.style.cssText='display:flex;align-items:center;gap:8px;padding:5px 0;color:#47594f';
          const dot=document.createElement('span');
          dot.style.cssText='width:8px;height:8px;border-radius:50%;background:'+m.color;
          const value=document.createElement('strong');
          value.style.cssText='margin-left:auto;color:#183b2d;font-variant-numeric:tabular-nums';
          value.textContent=row[m.key].toLocaleString('en-IN');
          line.append(dot,m.label,value);
          popup.append(line);
        }
        if(!detail&&row===pune){
          const button=document.createElement('button');
          button.textContent='View Pune areas';
          button.onclick=showPune;
          popup.append(button);
        }
        }
        const total=group.reduce((n,row)=>n+count(row),0);
        const marker=L.circleMarker(point,{radius:Math.min(25,7+Math.sqrt(total)),color:'#fff',
          weight:2,fillColor:visible.length===1?visible[0].color:'#154937',fillOpacity:0.88})
          .bindPopup(popup,{
            minWidth:155,maxWidth:Math.max(155,Math.min(235,map.getSize().x-72)),
            maxHeight:Math.min(260,map.getSize().y-80),autoPanPadding:[12,12]
          }).addTo(map);
        if(window.matchMedia('(hover: hover) and (pointer: fine)').matches){
          // Keep a single card open so it can be read or tapped without a second tooltip.
          marker.on('mouseover',()=>marker.openPopup());
          marker.on('click',()=>marker.openPopup());

        }
      }
      if(view.current)map.setView(view.current.center,view.current.zoom);
      else if(detail)map.setView([18.54,73.86],11,{animate:false});
      else if(points.length)map.fitBounds(points,{padding:[32,32],maxZoom:9});
      map.on('moveend',()=>{
        view.current={center:map.getCenter(),zoom:map.getZoom()};
        const center=map.getCenter();
        const nearPune=map.distance(center,[18.52,73.86])<35000;
        setDetail(map.getZoom()>=10 && (nearPune || map.getBounds().contains([18.52,73.86])));
      });
      observer=new ResizeObserver(()=>map.invalidateSize());
      observer.observe(container.current);
    }).catch(()=>{if(!disposed)setMapError(true)});
    return ()=>{disposed=true;mapRef.current=null;observer?.disconnect();map?.remove()};
  },[cities,selected,loadMap,detail]);

  return <section style={{minWidth:0,background:'white',padding:'clamp(12px,2vw,28px)',border:'1px solid #dce6db',borderRadius:20}}>
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
      <h2>Activity map</h2>
      <button className="outline" onClick={()=>setRefresh(v=>v+1)}>Refresh</button>
    </div>
    <p>Last 30 days · Auto-refresh 30s{updated && ' · Last checked '+updated}</p>
    <div style={{background:'#f1f7f2',borderRadius:16,display:'flex',flexWrap:'wrap',gap:'14px 30px',padding:18,marginTop:16,alignItems:'center'}}>
      <strong style={{fontSize:18}}>Website opens · {opens?Object.values(opens).reduce((sum,n)=>sum+n,0).toLocaleString('en-IN'):'—'}</strong>
      {opens&&[['google','Google'],['direct','Direct / unknown'],['other','Other sites']].map(([key,label])=>
        <span key={key}>{label} <b>{(opens[key]||0).toLocaleString('en-IN')}</b></span>)}
    </div>

    <div className="activity-filters" role="group" aria-label="Filter map and table">
      {metrics.filter(m=>m.key!=='clicks').map(({key,label,color,icon:Icon})=>{
        const active=selected===key;
        const total=(metric:Metric)=>(detail?(pune?.areas||[]):cities).reduce((sum,row)=>sum+row[metric],0).toLocaleString('en-IN');
        return <button type="button" key={key} className="activity-filter"
          aria-pressed={active} style={{color}}
          onClick={()=>setSelected(current=>current===key?null:key)}>
          <span className="activity-symbol"><Icon size={18} strokeWidth={1.9} aria-hidden="true"/></span>
          <span className="activity-label">{key==='views'?'Website activity':label}</span>
          <span className="activity-values">
            <strong>{total(key)}</strong>
            {key==='views'&&<>Views <MousePointerClick size={15} aria-hidden="true"/><strong>{total('clicks')}</strong> Clicks</>}
          </span>
        </button>;
      })}
    </div>
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:10}}>
      <strong>{detail?'Pune · Postal areas':'All cities'}</strong>
      <button className="outline" onClick={detail?showCities:showPune}>{detail?'← All cities':'Zoom to Pune'}</button>
    </div>
    <p role="status">{status || (!rows.length?'No matching activity yet. Only visitors who accept analytics are counted.':detail?'Approximate PIN areas. Older visits and missing PIN codes appear under Area unavailable.':'Zoom into Pune for area totals or select a city marker.')}</p>
    {rows.some(row=>!row.country)&&<p>Visits without a location are included in totals and the table only.</p>}
    {mapError&&<p>Map unavailable. City totals are listed below.</p>}
    <div ref={container} style={{height:mapError?0:'clamp(320px,52vh,600px)',borderRadius:18,isolation:'isolate',margin:'16px 0'}}/>
    {!!rows.length&&<div style={{overflowX:'auto'}}><table style={{width:'100%',textAlign:'left',borderSpacing:'8px 14px'}}>
      <thead><tr><th>{detail?'Pune area / PIN':'City'}</th>{visible.map(m=><th key={m.key}>{m.label}</th>)}</tr></thead>
      <tbody>{rows.map(row=><tr key={detail?areaName(row):title(row)}><td>{detail?areaName(row):title(row)}</td>{visible.map(m=><td key={m.key}>{row[m.key]}</td>)}</tr>)}</tbody>
    </table></div>}
    <p>Website opens are site-wide. The map includes visitors who accept analytics. First sign-ins also count as logins.</p>
  </section>;
}
