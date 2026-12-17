// Vai buscar o calendário económico desta semana à ForexFactory (feed gratuito) e grava-o em <pasta>/days/<dia>.json,
// no formato que o site lê. Sem IA: a conversão está em src/cal-core.js (testada em test/cal-core.test.js).
// Uso: node tools/fetch-calendar.js data
const fs=require('fs'),path=require('path'),https=require('https');
const {calFromFF,calMerge}=require('../src/cal-core.js');
const dir=path.join(process.argv[2]||'data','days');
const URLS=['https://nfs.faireconomy.media/ff_calendar_thisweek.json'];  // não há feed público da semana seguinte
const get=u=>new Promise((res,rej)=>{ https.get(u,{headers:{'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126 Safari/537.36',Accept:'application/json'},timeout:20000},r=>{ let b=''; r.on('data',d=>b+=d); r.on('end',()=>r.statusCode===200?res(b):rej(new Error(u+' '+r.statusCode))); }).on('error',rej).on('timeout',function(){ this.destroy(new Error('timeout')); }); });
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{ const list=[];
  for(const [i,u] of URLS.entries()){ if(i) await sleep(3000);  // a ForexFactory recusa pedidos seguidos
    try{ const j=JSON.parse(await get(u)); if(Array.isArray(j)) list.push(...j); }catch(e){ console.warn('falhou',u,e.message); } }
  if(!list.length){ console.error('sem eventos'); process.exit(1); }
  fs.mkdirSync(dir,{recursive:true}); const neu=calFromFF(list),old={};
  for(const d of Object.keys(neu)){ try{ old[d]=JSON.parse(fs.readFileSync(path.join(dir,d+'.json'),'utf8')); }catch(e){} }
  const m=calMerge(old,neu); for(const d of Object.keys(neu)) fs.writeFileSync(path.join(dir,d+'.json'),JSON.stringify(m[d]));
  console.log('calendário:',list.length,'eventos em',Object.keys(neu).length,'dias'); })();
