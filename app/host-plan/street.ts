// Night street of homes for the hero, generated once on the server.
export function streetSvg(){let x=0,i=0,out='';
 while(x<1200){const w=60+((i*37)%40),h=60+((i*53)%80),y=170-h;let g=`<g${i%3!==1?' class="lit"':''}><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${['#22392D','#1C3026','#26402F'][i%3]}"/><path d="M${x-4} ${y+2}L${x+w/2} ${y-18}L${x+w+4} ${y+2}Z" fill="#B9542F" opacity=".8"/>`;
  for(let yy=y+14;yy<160;yy+=26)for(let xx=x+10;xx<x+w-14;xx+=20)g+=`<rect x="${xx}" y="${yy}" width="10" height="12" rx="2" class="win"${(xx+yy+i)%3===0?' opacity=".35"':''}/>`;
  out+=g+'</g>';x+=w+8;i++}
 return out}
