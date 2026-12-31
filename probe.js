const fs=require('fs'),cp=require('child_process');
const H={'user-agent':'Mozilla/5.0 (compatible; daily figures)'};
async function get(u){const r=await fetch(u,{headers:H,signal:AbortSignal.timeout(60000)});console.log('  '+r.status+' '+u);return Buffer.from(await r.arrayBuffer());}
(async()=>{
 const h=(await get('https://ora-cfo.dc.gov/page/dc-economic-diffusion-index')).toString();
 const s=[...h.matchAll(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]).sort((a,b)=>b.length-a.length)[0];
 console.log('## script '+s.length); console.log(s.slice(0,9000)); 
 fs.writeFileSync('t.pdf',await get('https://ora-cfo.dc.gov/sites/default/files/dc/sites/ora-cfo/documents/November_2026_Trend_Report.pdf'));
 console.log('## images\n'+cp.execSync('pdfimages -list t.pdf').toString());
 cp.execSync('pdftoppm -r 200 -gray -png t.pdf p');
 for(const f of fs.readdirSync('.').filter(f=>/^p-.*png$/.test(f)).sort()){ const t=cp.execSync('tesseract '+f+' - --psm 6 2>/dev/null').toString(); console.log('## '+f+' '+t.length); console.log(t); }
})();
