'use client';
import {useEffect,useRef,useState} from 'react';

const metrics = [
  {key:'added',label:'Users added',color:'#197354'},
  {key:'clicks',label:'Website clicks',color:'#bb4e18'},
  {key:'logins',label:'User logins',color:'#4756ad'}
] as const;
type Metric = typeof metrics[number]['key'];
type City = Record<Metric,number> & {city:string;region:string;country:string;lat:number;lng:number};
const title = (row:City)=>[row.city,row.region,row.country].filter(Boolean).join(', ');

export function ActivityMap({loadMap}:{loadMap:()=>Promise<any>}){
  const container=useRef<HTMLDivElement>(null);
  const [cities,setCities]=useState<City[]>([]);
  const [selected,setSelected]=useState<Metric[]>(['added','clicks','logins']);
  const [refresh,setRefresh]=useState(0);
  const [status,setStatus]=useState('Loading activity…');
  const [mapError,setMapError]=useState(false);
  const visible=metrics.filter(m=>selected.includes(m.key));
  const count=(city:City)=>visible.reduce((sum,m)=>sum+city[m.key],0);
  const rows=cities.filter(row=>count(row)>0).sort((a,b)=>count(b)-count(a));

  useEffect(()=>{
    const controller=new AbortController();
    setStatus('Loading activity…');
    fetch('/api/activity-map',{signal:controller.signal,cache:'no-store'})
      .then(res=>{if(!res.ok)throw Error();return res.json()})
      .then(data=>{
        if(!Array.isArray(data))throw Error();
        if(!controller.signal.aborted){setCities(data);setStatus('')}
      }).catch(()=>{if(!controller.signal.aborted)setStatus('Activity unavailable. Try Refresh.')});
    return ()=>controller.abort();
  },[refresh]);

  useEffect(()=>{
    let disposed=false, map:any, observer:ResizeObserver|undefined;
    setMapError(false);
    loadMap().then(L=>{
      if(disposed || !container.current)return;
      map=L.map(container.current,{scrollWheelZoom:false,minZoom:2}).setView([22,79],4);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
        attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom:18
      }).addTo(map);
      const points:number[][]=[];
      for(const row of rows){
        const point=[row.lat,row.lng];
        points.push(point);
        const popup=document.createElement('div');
        const heading=document.createElement('strong');
        heading.textContent=title(row);
        popup.append(heading);
        for(const m of visible){
          const line=document.createElement('div');
          line.textContent=m.label+' · '+row[m.key];
          popup.append(line);
        }
        L.circleMarker(point,{radius:Math.min(25,7+Math.sqrt(count(row))),color:'#fff',
          weight:2,fillColor:visible.length===1?visible[0].color:'#154937',fillOpacity:0.88})
          .bindPopup(popup).addTo(map);
      }
      if(points.length)map.fitBounds(points,{padding:[32,32],maxZoom:9});
      observer=new ResizeObserver(()=>map.invalidateSize());
      observer.observe(container.current);
    }).catch(()=>{if(!disposed)setMapError(true)});
    return ()=>{disposed=true;observer?.disconnect();map?.remove()};
  },[cities,selected,loadMap,refresh]);

  return <section style={{minWidth:0}}>
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
      <h2>Activity map</h2>
      <button className="outline" onClick={()=>setRefresh(v=>v+1)}>Refresh</button>
    </div>
    <p>Last 30 days (IST) · Approximate cities of consenting website visitors. First sign-ins also count as logins.</p>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(190px,100%),1fr))',gap:12,margin:'20px 0'}}>
      {metrics.map(({key,label,color})=><label key={key} style={{display:'flex',alignItems:'center',gap:10,padding:16,border:'1px solid '+(selected.includes(key)?color:'#ddd'),borderRadius:16,background:'white',cursor:'pointer'}}>
        <input type="checkbox" checked={selected.includes(key)} style={{width:18,height:18,accentColor:color}}
          onChange={()=>setSelected(prev=>prev.includes(key)?prev.filter(x=>x!==key):[...prev,key])}/>
        <span>{label}</span><strong style={{marginLeft:'auto',fontSize:22,color}}>{cities.reduce((sum,row)=>sum+row[key],0).toLocaleString('en-IN')}</strong>
      </label>)}
    </div>
    <p role="status">{status || (!selected.length?'Select a metric to see cities.':!rows.length?'No matching activity with a known city yet.':'Select a map marker for city totals.')}</p>
    {mapError&&<p>Map unavailable. City totals are listed below.</p>}
    <div ref={container} style={{height:mapError?0:'clamp(320px,52vh,600px)',borderRadius:18,isolation:'isolate',margin:'16px 0'}}/>
    {!!rows.length&&<div style={{overflowX:'auto'}}><table style={{width:'100%',textAlign:'left',borderSpacing:'8px 14px'}}>
      <thead><tr><th>City</th>{visible.map(m=><th key={m.key}>{m.label}</th>)}</tr></thead>
      <tbody>{rows.map(row=><tr key={title(row)}><td>{title(row)}</td>{visible.map(m=><td key={m.key}>{row[m.key]}</td>)}</tr>)}</tbody>
    </table></div>}
  </section>;
}
