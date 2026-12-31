const fs=require('fs'),cp=require('child_process'),R=require('./scripts/economy-reports.js');
const H={'user-agent':'Mozilla/5.0 (compatible; daily figures)'};
async function get(u,o){const r=await fetch(u,Object.assign({headers:H,signal:AbortSignal.timeout(60000)},o));if(!r.ok)throw new Error(r.status+' '+u);return Buffer.from(await r.arrayBuffer());}
const run=k=>new Promise(f=>cp.exec('OMP_THREAD_LIMIT=1 node one.js '+k,{maxBuffer:1e8},(e,o)=>{console.log(o||String(e));f();}));
(async()=>{
 const O='https://ora-cfo.dc.gov/';fs.mkdirSync('w');
 try{console.log('ratings '+JSON.stringify(R.ratings((await get('https://www.dcbonds.com/')).toString())));}catch(e){console.log('ratings FAIL '+e.message)}
 try{const j=JSON.parse(await get('https://api.bls.gov/publicAPI/v1/timeseries/data/',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({seriesid:['LAUST110000000000004','LAUST110000000000006'],startyear:'2024',endyear:'2026'})}));j.Results.series.forEach(s=>console.log(s.seriesID+' '+s.data.map(r=>r.year+r.period+'='+r.value).join(' ')));}catch(e){console.log('bls '+e.message)}
 let Q=(await get(O+'page/quarterly-revenue-estimates')).toString(); const near=[...Q.matchAll(/<a[^>]+href="([^"]+)"[^>]*>([^<]*(?:<[^a][^>]*>[^<]*)*)<\/a>/g)].filter(m=>/revenue estimate/i.test(m[2])).map(m=>m[1]+' :: '+m[2].replace(/<[^>]+>/g,'').trim()); console.log('letters list\n'+near.join('\n'));
 for(const u of ['https://cfo.dc.gov/sites/default/files/dc/sites/ocfo/publication/attachments/June%202026%20Revenue_Estimate%20Letter%20063026.pdf',O+'sites/default/files/dc/sites/ocfo/release_content/attachments/Revenue%20Estimate%20Letter_FINAL-FEB%202026_02%2027%202026.pdf',O+'sites/default/files/dc/sites/ocfo/publication/attachments/DEC%202025%20Revenue%20Estimate%20Letter%2012%2029%202025.pdf']){const t=R.pdfText(await get(u));const L=t.split('\n');console.log('LET '+u.slice(-50));L.forEach((l,i)=>{if(/Revenue Estimate +[\d(]|^ *Amount +|FY ?20\d\d +FY ?20\d\d|unchanged from/.test(l))console.log(i+': '+l)});}
 let U=[];for(const p of ['page/economic-and-revenue-trends','page/economic-and-revenue-trend-reports-2025','page/economic-and-revenue-trend-reports-2024'])U.push(...R.links((await get(O+p)).toString(),O,/trend-reports?-[a-z]+-20\d\d$/));
 const K=[];for(const u of U)try{const k=u.match(/([a-z]+-20\d\d)$/)[1],f=R.links((await get(u)).toString(),O,/\.pdf$/i);if(/^(january|february|march)-2026$/.test(k)){fs.writeFileSync('x.pdf',await get(f[0]));const t=R.pdfText(fs.readFileSync('x.pdf'));console.log('TEXT '+k+' pages '+t.split('\f').length);}fs.writeFileSync('w/'+k+'.pdf',await get(f[0]));K.push(k);}catch(e){console.log('!! '+u+' '+e.message)}
 R.pdfText(fs.readFileSync('w/november-2026.pdf')); cp.execSync('which tesseract');
 let i=0;await Promise.all([0,1,2,3].map(async()=>{while(i<K.length)await run(K[i++]);}));
})();
