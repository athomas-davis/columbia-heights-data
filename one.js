const R=require('./scripts/economy-reports.js'),fs=require('fs');const [,,k]=process.argv,[m,y]=k.split('-');let s='';
try{const buf=fs.readFileSync('w/'+k+'.pdf');const q=R.pdfPictures(buf);for(const f of ['office','hotel','taxYears'])try{s+=k+' '+f+' '+JSON.stringify(R[f](q,R.ym(m,y)))+'\n'}catch(e){s+=k+' '+f+' FAIL '+e.message+'\n'} try{const w=R.trend(q);s+=k+' whole ok '+w.month+'\n'}catch(e){s+=k+' whole FAIL '+e.message+'\n'} fs.writeFileSync('w/'+k+'.json',JSON.stringify(q));}catch(e){s+=k+' FAIL '+e.message+'\n'}
process.stdout.write(s);
