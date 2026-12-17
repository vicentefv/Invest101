// ================= Tempo real, por código (sem IA) =================
// Cotações, velas recentes e calendário vêm do Worker (worker/index.js), que pede ao Yahoo e à ForexFactory por nós.
// LIVE_URL é o endereço do Worker depois de publicado; ?live=<url> na barra de endereço sobrepõe-no (testes). Vazio = desligado.
const LIVE_URL='https://invest101-live.invest101.workers.dev';
const LIVE=(()=>{ try{ const q=new URLSearchParams(location.search).get('live'); if(q) return q.replace(/\/$/,''); }catch(e){} return LIVE_URL; })();
const lv={ok:false,err:0,calAt:0,tm:0};
async function lvGet(p){ const r=await fetch(LIVE+p,{cache:'no-store'}); if(!r.ok) throw new Error('HTTP '+r.status); const j=await r.json(); if(j.error) throw new Error(j.error); return j; }
async function lvQuotes(){ const j=await lvGet('/quotes'); let last='';
  for(const [id,q] of Object.entries(j.quotes||{})){ const o=st.quotes[id]; if(!o) continue; o.price=q.price; o.updatedAt=q.updatedAt; if(o.kind==='yield'){ if(q.chgBp!=null) o.chgBp=q.chgBp; } else if(q.chg!=null) o.chg=q.chg; if(q.updatedAt>last) last=q.updatedAt; }
  if(last){ st.meta={...(st.meta||{}),updatedAt:last}; lv.ok=true; } }
// junta as velas novas às guardadas: as horas repetidas são substituídas e as novas acrescentadas
function lvMerge(old,neu){ if(!old?.t?.length) return neu; const t0=neu.t[0]; let k=old.t.findIndex(t=>t>=t0); if(k<0) k=old.t.length; const o={};
  for(const key of ['t','o','h','l','c']) o[key]=old[key].slice(0,k).concat(neu[key]);
  if(old.v||neu.v) o.v=(old.v||old.t.map(()=>0)).slice(0,k).concat(neu.v||neu.t.map(()=>0));
  const cut=Math.max(0,o.t.length-480); if(cut) for(const key in o) o[key]=o[key].slice(cut); return o; }
async function lvBars(){ const id=st.asset,doc=oh.cache[id]?.doc,tf=tv.B?.tf; if(!doc?.tf||!tv.B?.real) return;
  if(tf==='m5'||tf==='m15'||tf==='h1'){ const j=await lvGet(`/bars?id=${encodeURIComponent(id)}&tf=${tf}`); if(j.bars?.t?.length&&st.asset===id) doc.tf[tf]=lvMerge(doc.tf[tf],j.bars); return; }
  // velas de 1 dia ou 1 semana: só a última vela recebe o preço ao vivo, se ainda for a vela em curso
  const b=doc.tf[tf],q=st.quotes[id],n=b?.t?.length; if(!n||!(q?.price>0)) return; const now=Date.now()/1000,step=tf==='w1'?604800:86400;
  if(now-b.t[n-1]<step*1.5){ b.c[n-1]=q.price; b.h[n-1]=Math.max(b.h[n-1],q.price); b.l[n-1]=Math.min(b.l[n-1],q.price); } }
async function lvCal(){ const j=await lvGet('/cal'); if(!Array.isArray(j.events)) return; st.days=calMerge(st.days,calFromFF(j.events,j.at)); rebuild(); lv.calAt=Date.now(); }
async function lvTick(){ clearTimeout(lv.tm); let wait=15e3;
  if(!document.hidden&&st.quotes&&Object.keys(st.quotes).length){
    try{ await lvQuotes(); if(st.view==='mercados') await lvBars().catch(()=>{}); if(Date.now()-lv.calAt>30*60e3) await lvCal().catch(()=>{ lv.calAt=Date.now()-25*60e3; });
      lv.err=0; dataChanged(); renderStatus(); }  // dataChanged redesenha a faixa, o painel, a ficha e o gráfico
    catch(e){ lv.err++; lv.ok=false; wait=60e3; renderStatus(); } }
  lv.tm=setTimeout(lvTick,wait); }
// preço do ativo aberto a cada 3 s: a última vela mexe e, quando passa a hora da vela, abre-se uma nova
async function lvFast(){ clearTimeout(lv.fm); lvWs();
  if(!document.hidden&&st.view==='mercados'&&tv.B?.real&&lv.wsId!==st.asset){ const id=st.asset; try{ const j=await lvGet('/tick?id='+encodeURIComponent(id)); if(st.asset===id&&j.price>0) lvApply(id,j.price,j.t); }catch(e){} }
  lv.fm=setTimeout(lvFast,3000); }
function lvApply(id,p,t){ const q=st.quotes[id]; if(q) q.price=p; const tf=tv.B?.tf,b=oh.cache[id]?.doc?.tf?.[tf],n=b?.t?.length; if(!n) return; const s=TFS[tf].s,last=b.t[n-1];
  if(s<86400&&t>=last+s){ const nt=last+s*Math.floor((t-last)/s); b.t.push(nt); b.o.push(p); b.h.push(p); b.l.push(p); b.c.push(p); if(b.v) b.v.push(0); }
  else if(t>=last){ b.c[n-1]=p; b.h[n-1]=Math.max(b.h[n-1],p); b.l[n-1]=Math.min(b.l[n-1],p); }
  drawChart(false); if(q){ const el=$('aPrice'); if(el) el.textContent=fmtQ(q).p; } }
// ao segundo por WebSocket público (sem chave nem Worker), só para o ativo aberto na vista Gráficos:
// cripto pela Coinbase; EUR/USD, GBP/USD e USD/CAD pela Kraken (preço médio entre compra e venda)
const WSF={BTC:'cb:BTC-USD',ETH:'cb:ETH-USD',SOL:'cb:SOL-USD',EURUSD:'kr:EUR/USD',GBPUSD:'kr:GBP/USD',USDCAD:'kr:USD/CAD'};
function lvWs(){ const id=st.view==='mercados'&&!document.hidden?st.asset:null,f=WSF[id];
  if(lv.ws&&lv.wsId===id) return; if(lv.ws){ const w=lv.ws; lv.ws=null; lv.wsId=null; w.close(); } if(!f||!window.WebSocket) return;
  const [src,pid]=f.split(':'),kr=src==='kr',ws=new WebSocket(kr?'wss://ws.kraken.com/v2':'wss://ws-feed.exchange.coinbase.com'); lv.ws=ws; lv.wsId=id; let last=0;
  ws.onopen=()=>ws.send(JSON.stringify(kr?{method:'subscribe',params:{channel:'ticker',symbol:[pid],event_trigger:'bbo'}}:{type:'subscribe',product_ids:[pid],channels:['ticker']}));
  ws.onmessage=e=>{ let m; try{ m=JSON.parse(e.data); }catch(_){ return; } if(st.asset!==id) return; let p,t;
    if(kr){ const d=m.channel==='ticker'&&m.data?.[0]; if(!d||!(d.bid>0&&d.ask>0)) return; p=(d.bid+d.ask)/2; t=Math.floor(Date.now()/1000); }
    else { if(m.type!=='ticker'||!(+m.price>0)) return; p=+m.price; t=Math.floor(Date.parse(m.time)/1000); }
    const now=performance.now(); if(now-last<500) return; last=now; const dd=pxDec(id); lvApply(id,Math.round(p*10**dd)/10**dd,t); };  // no máximo 2 vezes por segundo
  ws.onclose=()=>{ if(lv.ws===ws){ lv.ws=null; lv.wsId=null; setTimeout(lvWs,5000); } }; }
if(LIVE){
  setTimeout(lvFast,2500);
  // o indicador do topo diz «Ao vivo» enquanto o Worker responde
  { const _rs=renderStatus; renderStatus=function(){ _rs(); if(lv.ok&&!lv.err){ $('dot').className='dot on live'; $('liveTxt').textContent='Ao vivo'; $('liveTxt').parentElement.title='Cotações a cada 15 segundos (Yahoo Finance, via Worker do Invest101)'; } }; }
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden) lvTick(); });
  setTimeout(lvTick,1500); }
