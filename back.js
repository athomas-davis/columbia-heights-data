const fs=require('fs'),R=require('./scripts/economy-reports.js');const H={'user-agent':'Mozilla/5.0 (compatible; daily figures)'};
async function get(u){const r=await fetch(u,{headers:H});return Buffer.from(await r.arrayBuffer());}
(async()=>{const O='https://ora-cfo.dc.gov/';const U=R.links((await get(O+'page/economic-and-revenue-trends')).toString(),O,/trend-reports?-(january|february|march)-2026$/);
 for(const u of U){const f=R.links((await get(u)).toString(),O,/\.pdf$/i);const q=R.pdfPictures(await get(f[0]));q.forEach((r,k)=>{const p=r.find(x=>/Hospitality industry/i.test(x))||'';console.log('== '+u.slice(-14)+' '+k);console.log(p.split('\n').filter(l=>/Hospitality ind|^Ind|room|Occup/i.test(l)).join('\n'));const o=r.find(x=>/DC commercial office space/i.test(x))||'';console.log(o.split('\n').filter(l=>/vacancy rate|Table 12|^\W*20\d\d ?q/i.test(l)).slice(0,5).join('\n'));});}
})();
