import {origin} from '@/lib/seo';
import {sitemapEntries} from '@/lib/sitemap';
const esc=(v:string)=>v.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
export async function GET(){try{
 const urls=(await sitemapEntries()).map(e=>`  <url>\n    <loc>${esc(origin+e.path)}</loc>\n    <lastmod>${e.lastmod}</lastmod>${(e.images||[]).map(src=>`\n    <image:image><image:loc>${esc(src)}</image:loc></image:image>`).join('')}\n  </url>`);
 const xml=`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join('\n')}\n</urlset>\n`;
 return new Response(xml,{headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'public, max-age=300'}});
}catch{return new Response('Sitemap temporarily unavailable',{status:503,headers:{'Cache-Control':'no-store','Retry-After':'300'}})}}
