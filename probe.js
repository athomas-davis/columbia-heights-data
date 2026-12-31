const fs=require('fs'),cp=require('child_process'),os=require('os');
const H={'user-agent':'Mozilla/5.0 (compatible; daily figures)'};
async function get(u){const r=await fetch(u,{headers:H,signal:AbortSignal.timeout(60000)});if(!r.ok)throw new Error(r.status+' '+u);const b=Buffer.from(await r.arrayBuffer());b.lm=r.headers.get('last-modified');return b;}
const links=(h,re)=>[...new Set([...h.matchAll(/href="([^"]+)"/g)].map(m=>m[1].replace(/&amp;/g,'&')).filter(x=>re.test(x)&&!/readspeaker/.test(x)))];
const say=(k,t)=>{console.log('@@ '+k);console.log(t);};
const sh=(c)=>new Promise((f,j)=>cp.exec(c,{maxBuffer:1e8},(e,o)=>e?j(e):f(o)));
async function pool(l,n,fn){let i=0;await Promise.all([...Array(n)].map(async()=>{while(i<l.length){const q=l[i++];try{await fn(q)}catch(e){console.log('!! '+JSON.stringify(q).slice(0,200)+' '+e.message.slice(0,200))}}}));}
(async()=>{
 const O='https://ora-cfo.dc.gov/', D='https://does.dc.gov';
 // trend reports
 let R=[]; for(const p of ['page/economic-and-revenue-trends','page/economic-and-revenue-trend-reports-2025','page/economic-and-revenue-trend-reports-2024']) R.push(...links((await get(O+p)).toString(),/trend-reports?-[a-z]+-20\d\d$/).map(l=>new URL(l,O).href));
 console.log(R.length+' trend reports');
 await pool(R,2,async u=>{ const k=u.match(/([a-z]+-20\d\d)$/)[1], f=links((await get(u)).toString(),/\.pdf/i); if(!f.length) throw new Error('no pdf'); const b=await get(new URL(f[0],O).href); fs.mkdirSync('w/'+k,{recursive:true}); fs.writeFileSync('w/'+k+'/r.pdf',b);
  const t=await sh('pdftotext -layout w/'+k+'/r.pdf -'); say('file '+k,f.join(' | ')+' | '+b.lm+' | text '+t.trim().length); if(t.trim().length>3000){ say('trendtext '+k,t); return; }
  await sh('pdftoppm -r 200 -gray -png w/'+k+'/r.pdf w/'+k+'/a'); await sh('pdftoppm -r 300 -gray -png w/'+k+'/r.pdf w/'+k+'/b');
  for(const p of fs.readdirSync('w/'+k).filter(x=>/^a.*png/.test(x)).sort()){ const a=await sh('OMP_THREAD_LIMIT=1 tesseract w/'+k+'/'+p+' - --psm 6 2>/dev/null'); if(!/office vacancy|commercial office|hospitality|tax collections/i.test(a)) continue; say('A '+k+' '+p,a); say('B '+k+' '+p,await sh('OMP_THREAD_LIMIT=1 tesseract w/'+k+'/'+p.replace(/^a/,'b')+' - --psm 6 2>/dev/null')); } });
 // forecast letters
 let L=links((await get(O+'page/quarterly-revenue-estimates')).toString(),/revenue-estimate|\/node\/(1837571|1819901|1811731|241422)/).map(l=>new URL(l,O).href);
 for(const u of [...L]) if(/node/.test(u)) try{ const h=(await get(u)).toString(); const m=links(h,/revenue-est|\.pdf/i); say('node '+u,m.join('\n')); L.push(...m.filter(x=>/publication|letter|\.pdf/i.test(x)).map(l=>new URL(l,O).href)); }catch(e){console.log('!! '+e.message)}
 L=[...new Set(L)]; let P=[]; for(const u of L.slice(0,45)) try{ if(/\.pdf/i.test(u)) P.push(u); else P.push(...links((await get(u)).toString(),/\.pdf/i).map(l=>new URL(l,O).href)); }catch(e){console.log('!! '+e.message)}
 for(const u of [...new Set(P)].filter(x=>/letter|estimate|cert/i.test(x)&&!/present/i.test(x)).slice(0,24)) try{ fs.writeFileSync('l.pdf',await get(u)); const t=cp.execSync('pdftotext -layout l.pdf -').toString(); say('letter '+u,t.length+'\n'+t.slice(0,5500)); }catch(e){console.log('!! '+u+' '+e.message)}
 // ward files
 const W=['documents/DC%20Ward%20Data%20Nov26-Oct26-Nov25_0','documents/DC%20Ward%20Data%20Sep26-Aug26-Sep25']; const G='/sites/default/files/dc/sites/does/';
 const old=['release_content/attachments/DC%20Ward%20Data%20Jul26-Jun26-Jul25','release_content/attachments/DC%20Ward%20Data%20Jun26-May26-Jun25','release_content/attachments/DC%20Ward%20Data%20May26-Apr26-May25','release_content/attachments/DC%20Ward%20Data%20Apr26-Mar26-Apr25','release_content/attachments/DC%20Ward%20Data%20Mar26-Feb26-Mar25','release_content/attachments/DC%20Ward%20Data%20Feb26-Jan26-Feb25','release_content/attachments/DC%20Ward%20Data%20Dec25-Nov25-Dec24','release_content/attachments/DC%20Ward%20Data%20Nov25-Nov24','release_content/attachments/DC%20Ward%20Data%20Jul25-Jun25-Jul24','release_content/attachments/DC%20Ward%20Data%20May25-Apr25-May24','release_content/attachments/DC%20Ward%20Data%20Dec24-Nov24-Dec23','page_content/attachments/DC%20Ward%20Data%20Jul24-Jun24-Jul23'];
 for(const w of [...W.concat(old).map(x=>D+G+x+'.pdf'),D+'/sites/default/files/2026-09/DC%20Ward%20Data%20Aug26-Jul26-Aug25_0.pdf']) try{ const b=await get(w); fs.writeFileSync('w.pdf',b); say('ward '+w+' '+b.lm,cp.execSync('pdftotext -layout w.pdf -').toString()); }catch(e){console.log('!! '+e.message)}
 let h=(await get('https://cfo.dc.gov/page/financial-reports')).toString(); say('fin',links(h,/financial|acfr|cafr/i).join('\n'));
 h=(await get('https://cfo.dc.gov/service/annual-comprehensive-financial-reports-0')).toString(); say('fin2',links(h,/financial|acfr|cafr/i).join('\n'));
})();
