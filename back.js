const fs=require('fs'),cp=require('child_process'),R=require('./scripts/economy-reports.js');const H={'user-agent':'Mozilla/5.0 (compatible; daily figures)'};
async function get(u){const r=await fetch(u,{headers:H,signal:AbortSignal.timeout(60000)});if(!r.ok)throw new Error(r.status+' '+u);return Buffer.from(await r.arrayBuffer());}
const run=k=>new Promise(f=>cp.exec('OMP_THREAD_LIMIT=1 node one.js '+k,{maxBuffer:1e8},(e,o)=>{console.log(o||String(e));f();}));
(async()=>{const O='https://ora-cfo.dc.gov/';fs.mkdirSync('w');let U=[];for(const p of ['page/economic-and-revenue-trends','page/economic-and-revenue-trend-reports-2025','page/economic-and-revenue-trend-reports-2024'])U.push(...R.links((await get(O+p)).toString(),O,/trend-reports?-[a-z]+-20\d\d$/));
 U=U.filter(u=>/(january|february|march|may|november)-2026$|(october|december)-2025$|(april|september|october|november|december)-2024$/.test(u));const K=[];for(const u of U)try{const k=u.match(/([a-z]+-20\d\d)$/)[1],f=R.links((await get(u)).toString(),O,/\.pdf$/i);fs.writeFileSync('w/'+k+'.pdf',await get(f[0]));K.push(k);}catch(e){console.log('!! '+u+' '+e.message)}
 let i=0;await Promise.all([0,1,2,3].map(async()=>{while(i<K.length)await run(K[i++]);}));
})();
