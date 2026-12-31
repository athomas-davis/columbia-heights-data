const fs=require('fs'),cp=require('child_process');
const H={'user-agent':'Mozilla/5.0 (compatible; daily figures)'};
async function get(u){const r=await fetch(u,{headers:H,signal:AbortSignal.timeout(60000)});console.log('  '+r.status+' '+(r.headers.get('last-modified')||'')+' '+r.url);return Buffer.from(await r.arrayBuffer());}
const links=(h,re)=>[...new Set([...h.matchAll(/href="([^"]+)"/g)].map(m=>m[1]).filter(x=>re.test(x)&&!/readspeaker/.test(x)))];
const abs=(l,b)=>new URL(l.replace(/&amp;/g,'&'),b).href;
const pt=(b)=>{fs.writeFileSync('x.pdf',b);return cp.execSync('pdftotext -layout x.pdf - 2>/dev/null').toString();};
(async()=>{
 const O='https://ora-cfo.dc.gov/';
 for(const y of [2025,2024,2023]) try{const h=(await get(O+'page/economic-and-revenue-trend-reports-'+y)).toString(); console.log('## trend '+y+'\n'+links(h,/trend-report.*20|\.pdf/i).join('\n'));}catch(e){console.log(e.message)}
 let h=(await get(O+'page/quarterly-revenue-estimates')).toString(); let i=h.indexOf('093026'); console.log('## qre near\n'+h.slice(Math.max(0,i-1500),i+3000).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ')); console.log(links(h,/estimate|archiv|node\//i).join('\n'));
 h=(await get(O+'publication/093026-september-2026-revenue-estimates-fy-2026-2030')).toString(); const L=links(h,/\.pdf|\.xls/i); console.log('## letter files\n'+L.join('\n'));
 for(const l of L.slice(0,4)) try{const t=pt(await get(abs(l,O))); console.log('## '+l+' chars '+t.length); console.log(t.slice(0,9000));}catch(e){console.log(e.message)}
 for(const u of ['https://www.dcbonds.com/the-district-of-columbia-dc/bond-ratings/i192']) try{const h=(await get(u)).toString(); console.log('## bonds '+h.length); console.log(h.replace(/<script[\s\S]*?<\/script>/g,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').slice(0,3000)); }catch(e){console.log('bonds '+e.message)}
 for(const u of ['https://cfo.dc.gov/page/annual-comprehensive-financial-report-2025','https://cfo.dc.gov/page/annual-comprehensive-financial-reports','https://cfo.dc.gov/','https://does.dc.gov/page/labor-statistics-press-releases']) try{const h=(await get(u)).toString(); console.log('## '+u+' '+h.length); console.log(links(h,/acfr|annual-comp|financial-report|unemployment-rate|ward/i).slice(0,60).join('\n'));}catch(e){console.log(u+' '+e.message)}
})();
