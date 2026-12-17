// Forma as velas de uma resposta "chart" do Yahoo em {t,o,h,l,c,v}. Partilhado por tools/fetch-ohlc.js (Node) e worker/index.js (Cloudflare).
const STEP={'5m':300,'15m':900,'60m':3600,'1d':86400,'1wk':604800};
function shapeBars(r,iv,max,dec){ if(!r||!r.timestamp) throw new Error('sem dados');
  const q=r.indicators.quote[0],k=10**dec,f=v=>Math.round(v*k)/k,o={t:[],o:[],h:[],l:[],c:[],v:[]};
  r.timestamp.forEach((t,i)=>{ const a=q.open[i],b=q.high[i],c=q.low[i],d=q.close[i]; if([a,b,c,d].some(v=>v==null||!isFinite(v))||d<=0) return; o.t.push(t); o.o.push(f(a)); o.h.push(f(Math.max(a,b,c,d))); o.l.push(f(Math.min(a,b,c,d))); o.c.push(f(d)); o.v.push(Math.round(q.volume?.[i]||0)); });
  // o Yahoo acrescenta um último ponto com a hora atual: se cair dentro da vela anterior, é essa vela ainda a decorrer e junta-se a ela
  const n=o.t.length,step=STEP[iv]; if(n>1&&o.t[n-1]%900&&o.t[n-1]-o.t[n-2]<step){ o.h[n-2]=Math.max(o.h[n-2],o.h[n-1]); o.l[n-2]=Math.min(o.l[n-2],o.l[n-1]); o.c[n-2]=o.c[n-1]; o.v[n-2]+=o.v[n-1]; for(const key of Object.keys(o)) o[key].pop(); }
  for(const key of Object.keys(o)) o[key]=o[key].slice(-max); if(!o.v.some(Boolean)) delete o.v;  // câmbios e yields não têm volume
  if(o.t.length<5) throw new Error('poucas velas'); return o; }
module.exports={shapeBars,STEP};
