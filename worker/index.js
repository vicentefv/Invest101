// Invest101 — dados de mercado em tempo real, por código (Cloudflare Worker, plano grátis).
// O Yahoo e a ForexFactory não deixam o browser pedir dados diretamente (sem CORS); este Worker pede por ele e guarda em cache.
// Rotas (só leitura, sem segredos):
//   GET /quotes              preço, variação do dia e hora de todos os ativos (cache 15 s)
//   GET /bars?id=EURUSD&tf=m5|m15|h1   últimas velas de 5 min, 15 min ou 1 hora (cache 20 s)
//   GET /tick?id=EURUSD      último preço de um ativo, para a vela mexer (cache 2 s)
//   Câmbios EUR/USD, GBP/USD e USD/CAD: preço e velas recentes da Kraken (o forex do Yahoo fica parado minutos a fio); o resto do Yahoo.
//   GET /cal                 calendário desta semana da ForexFactory, em bruto (cache 30 min; se falhar, serve o último)
import S from '../tools/symbols.json';
import {shapeBars} from '../tools/ohlc-core.js';

const {SYM,DEC}=S;
const YIELD=new Set(['US2Y','US10Y']);
const KR={EURUSD:'EURUSD',GBPUSD:'GBPUSD',USDCAD:'USDCAD'};  // USD/JPY fica no Yahoo: na Kraken quase não há negócio
const KRI={m5:5,m15:15,h1:60};
async function kraken(path){ const r=await fetch('https://api.kraken.com/0/public/'+path,{headers:UA}); if(!r.ok) throw new Error('kraken '+r.status); const j=await r.json(); if(j.error?.length) throw new Error('kraken '+j.error.join(' ')); return Object.values(j.result)[0]; }
const rnd=(v,d)=>Math.round(v*10**d)/10**d;
async function krTick(id){ const x=await kraken('Ticker?pair='+KR[id]),d=DEC[id]??5; return {mid:rnd((+x.a[0]+ +x.b[0])/2,d),open:+x.o}; }
const TF={m5:['5m','1d',150],m15:['15m','2d',120],h1:['60m','5d',120]};
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126 Safari/537.36',Accept:'application/json'};
const ORIGINS=[/^https:\/\/vicentefv\.github\.io$/,/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,/^null$/];

const cors=o=>({'Access-Control-Allow-Origin':o&&ORIGINS.some(r=>r.test(o))?o:'https://vicentefv.github.io','Vary':'Origin'});
const json=(body,o,max)=>new Response(JSON.stringify(body),{headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':`public, max-age=${max}`,...cors(o)}});

async function quotes(){ const ids=Object.keys(SYM),out={};
  for(let i=0;i<ids.length;i+=20){ const part=ids.slice(i,i+20),r=await fetch(`https://query1.finance.yahoo.com/v7/finance/spark?symbols=${part.map(id=>encodeURIComponent(SYM[id])).join(',')}&range=1d&interval=5m`,{headers:UA});
    if(!r.ok) throw new Error('spark '+r.status); const j=await r.json(),by={};
    (j.spark?.result||[]).forEach(x=>by[x.symbol]=x.response?.[0]?.meta);
    part.forEach(id=>{ const m=by[SYM[id]],p=m?.regularMarketPrice,prev=m?.chartPreviousClose??m?.previousClose; if(!(p>0)) return; const d=DEC[id]??2;
      out[id]={price:Math.round(p*10**d)/10**d,updatedAt:new Date((m.regularMarketTime||Date.now()/1000)*1000).toISOString()};
      if(prev>0){ if(YIELD.has(id)) out[id].chgBp=Math.round((p-prev)*100); else out[id].chg=Math.round((p/prev-1)*1e4)/100; } }); }
  // câmbios: preço da Kraken; a variação mantém-se a do Yahoo (face ao fecho das 17:00 de Nova Iorque)
  await Promise.all(Object.keys(KR).map(async id=>{ try{ const k=await krTick(id),prev=out[id]&&out[id].chg!=null?out[id].price/(1+out[id].chg/100):k.open; out[id]={price:k.mid,updatedAt:new Date().toISOString(),chg:Math.round((k.mid/prev-1)*1e4)/100}; }catch(e){} }));
  return {quotes:out,at:new Date().toISOString()}; }

async function bars(id,tf){ const sym=SYM[id],t=TF[tf]; if(!sym||!t) return null; const [iv,rg,max]=t;
  if(KR[id]){ const rows=(await kraken(`OHLC?pair=${KR[id]}&interval=${KRI[tf]}`)).slice(-max),d=DEC[id]??5,o={t:[],o:[],h:[],l:[],c:[]};
    rows.forEach(r=>{ o.t.push(r[0]); o.o.push(rnd(+r[1],d)); o.h.push(rnd(+r[2],d)); o.l.push(rnd(+r[3],d)); o.c.push(rnd(+r[4],d)); }); return {id,tf,bars:o,src:'Kraken',at:new Date().toISOString()}; }
  const r=await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?interval=${iv}&range=${rg}`,{headers:UA}); if(!r.ok) throw new Error('chart '+r.status);
  const j=await r.json(); return {id,tf,bars:shapeBars(j.chart?.result?.[0],iv,max,DEC[id]??2),at:new Date().toISOString()}; }

async function tick(id){ if(KR[id]){ const k=await krTick(id); return {id,price:k.mid,t:Math.floor(Date.now()/1000),src:'Kraken'}; }
  const r=await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(SYM[id])}?interval=1d&range=1d`,{headers:UA}); if(!r.ok) throw new Error('chart '+r.status);
  const m=(await r.json()).chart?.result?.[0]?.meta,p=m?.regularMarketPrice,d=DEC[id]??2; if(!(p>0)) throw new Error('sem preço'); return {id,price:Math.round(p*10**d)/10**d,t:m.regularMarketTime||Math.floor(Date.now()/1000)}; }

async function cal(){ const r=await fetch('https://nfs.faireconomy.media/ff_calendar_thisweek.json',{headers:UA}); const t=await r.text();
  if(!r.ok||!t.trim().startsWith('[')) throw new Error('cal '+r.status); return {events:JSON.parse(t),at:new Date().toISOString()}; }

// cache do Cloudflare por rota; "stale" guarda uma cópia mais longa para servir quando a fonte falha
async function cached(ctx,key,ttl,stale,make,o){ const c=caches.default,k=new Request('https://cache.invest101/'+key),ks=new Request('https://cache.invest101/stale/'+key);
  const hit=await c.match(k); if(hit){ const b=await hit.json(); return json(b,o,ttl); }
  try{ const b=await make(); const put=(req,s)=>c.put(req,new Response(JSON.stringify(b),{headers:{'Content-Type':'application/json','Cache-Control':`public, max-age=${s}`}}));
    ctx.waitUntil(Promise.all([put(k,ttl),put(ks,stale)])); return json(b,o,ttl); }
  catch(e){ const old=await c.match(ks); if(old) return json({...(await old.json()),stale:true},o,ttl);
    // sem cópia antiga: a falha fica em cache tanto tempo como uma resposta boa, para não insistir com a fonte (a ForexFactory responde 429)
    const err={error:String(e.message||e)}; ctx.waitUntil(c.put(k,new Response(JSON.stringify(err),{headers:{'Content-Type':'application/json','Cache-Control':`public, max-age=${Math.min(ttl,600)}`}}))); return json(err,o,Math.min(ttl,600)); } }

export default {
  async fetch(req,env,ctx){ const u=new URL(req.url),o=req.headers.get('Origin');
    if(req.method==='OPTIONS') return new Response(null,{headers:{...cors(o),'Access-Control-Allow-Methods':'GET','Access-Control-Max-Age':'86400'}});
    if(req.method!=='GET') return new Response('Método não permitido',{status:405});
    if(u.pathname==='/quotes') return cached(ctx,'quotes',15,3600,quotes,o);
    if(u.pathname==='/bars'){ const id=u.searchParams.get('id')||'',tf=u.searchParams.get('tf')||''; if(!SYM[id]||!TF[tf]) return json({error:'id ou tf inválido'},o,60); return cached(ctx,`bars/${id}/${tf}`,20,3600,()=>bars(id,tf),o); }
    if(u.pathname==='/tick'){ const id=u.searchParams.get('id')||''; if(!SYM[id]) return json({error:'id inválido'},o,60); return cached(ctx,`tick/${id}`,2,600,()=>tick(id),o); }
    if(u.pathname==='/cal') return cached(ctx,'cal',1800,7*86400,cal,o);
    return json({ok:true,rotas:['/quotes','/bars?id=EURUSD&tf=m5','/tick?id=EURUSD','/cal']},o,60); } };
