// ================= Gráfico (estilo TradingView): contas puras, testadas com `node --test test/tv-core.test.js` =================
// Sem DOM. No navegador ficam como funções globais; em Node são exportadas no fim do ficheiro.
// Séries: arrays com null onde o indicador ainda não tem dados suficientes.

function tvSma(a,n){ const o=Array(a.length).fill(null); let s=0; for(let i=0;i<a.length;i++){ s+=a[i]; if(i>=n) s-=a[i-n]; if(i>=n-1) o[i]=s/n; } return o; }
function tvEma(a,n){ const o=Array(a.length).fill(null),k=2/(n+1); let e=null,s=0,c=0; for(let i=0;i<a.length;i++){ const v=a[i]; if(v==null) continue;
  if(e==null){ s+=v; c++; if(c===n){ e=s/n; o[i]=e; } } else { e=v*k+e*(1-k); o[i]=e; } } return o; }
// média de Wilder (RSI, ATR, ADX)
function tvRma(a,n){ const o=Array(a.length).fill(null); let e=null,s=0,c=0; for(let i=0;i<a.length;i++){ const v=a[i]; if(v==null) continue;
  if(e==null){ s+=v; c++; if(c===n){ e=s/n; o[i]=e; } } else { e=(e*(n-1)+v)/n; o[i]=e; } } return o; }
function tvStd(a,n){ const m=tvSma(a,n); return a.map((_,i)=>{ if(m[i]==null) return null; let s=0; for(let j=i-n+1;j<=i;j++) s+=(a[j]-m[i])**2; return Math.sqrt(s/n); }); }
function tvBB(c,n,k){ const m=tvSma(c,n),d=tvStd(c,n); return {mid:m,up:m.map((v,i)=>v==null?null:v+k*d[i]),lo:m.map((v,i)=>v==null?null:v-k*d[i])}; }
function tvRsi(c,n){ const g=[null],l=[null]; for(let i=1;i<c.length;i++){ const d=c[i]-c[i-1]; g.push(Math.max(d,0)); l.push(Math.max(-d,0)); }
  const ag=tvRma(g,n),al=tvRma(l,n); return c.map((_,i)=>ag[i]==null?null:al[i]===0?100:100-100/(1+ag[i]/al[i])); }
function tvMacd(c,f,s,sg){ const a=tvEma(c,f),b=tvEma(c,s),m=c.map((_,i)=>a[i]==null||b[i]==null?null:a[i]-b[i]),sig=tvEma(m,sg); return {macd:m,sig,hist:m.map((v,i)=>v==null||sig[i]==null?null:v-sig[i])}; }
function tvStoch(h,l,c,n,sk,sd){ const k=c.map((v,i)=>{ if(i<n-1) return null; let hi=-Infinity,lo=Infinity; for(let j=i-n+1;j<=i;j++){ hi=Math.max(hi,h[j]); lo=Math.min(lo,l[j]); } return hi===lo?50:(v-lo)/(hi-lo)*100; });
  const sm=(a,m)=>a.map((_,i)=>{ if(i<m-1) return null; let s=0; for(let j=i-m+1;j<=i;j++){ if(a[j]==null) return null; s+=a[j]; } return s/m; }); const K=sm(k,sk); return {k:K,d:sm(K,sd)}; }
function tvTr(h,l,c){ return h.map((v,i)=>i===0?v-l[i]:Math.max(v-l[i],Math.abs(v-c[i-1]),Math.abs(l[i]-c[i-1]))); }
function tvAtr(h,l,c,n){ return tvRma(tvTr(h,l,c),n); }
function tvCci(h,l,c,n){ const tp=c.map((v,i)=>(h[i]+l[i]+v)/3),m=tvSma(tp,n); return tp.map((v,i)=>{ if(m[i]==null) return null; let d=0; for(let j=i-n+1;j<=i;j++) d+=Math.abs(tp[j]-m[i]); d/=n; return d===0?0:(v-m[i])/(0.015*d); }); }
function tvWillR(h,l,c,n){ return c.map((v,i)=>{ if(i<n-1) return null; let hi=-Infinity,lo=Infinity; for(let j=i-n+1;j<=i;j++){ hi=Math.max(hi,h[j]); lo=Math.min(lo,l[j]); } return hi===lo?-50:(hi-v)/(hi-lo)*-100; }); }
function tvAdx(h,l,c,n){ const p=[0],m=[0]; for(let i=1;i<h.length;i++){ const up=h[i]-h[i-1],dn=l[i-1]-l[i]; p.push(up>dn&&up>0?up:0); m.push(dn>up&&dn>0?dn:0); }
  const tr=tvRma(tvTr(h,l,c),n),ps=tvRma(p,n),ms=tvRma(m,n),pdi=ps.map((v,i)=>v==null||!tr[i]?null:100*v/tr[i]),mdi=ms.map((v,i)=>v==null||!tr[i]?null:100*v/tr[i]);
  const dx=pdi.map((v,i)=>v==null?null:v+mdi[i]===0?0:100*Math.abs(v-mdi[i])/(v+mdi[i])); return {adx:tvRma(dx,n),pdi,mdi}; }
function tvDon(h,l,n){ const up=h.map((_,i)=>i<n-1?null:Math.max(...h.slice(i-n+1,i+1))),lo=l.map((_,i)=>i<n-1?null:Math.min(...l.slice(i-n+1,i+1))); return {up,lo,mid:up.map((v,i)=>v==null?null:(v+lo[i])/2)}; }
function tvObv(c,v){ let s=0; return c.map((x,i)=>{ if(i>0) s+=x>c[i-1]?v[i]||0:x<c[i-1]?-(v[i]||0):0; return s; }); }
// VWAP ancorado ao dia (dayKey(t) devolve a chave do dia de cada vela)
function tvVwap(t,h,l,c,v,dayKey){ let k=null,pv=0,vv=0; return c.map((x,i)=>{ const d=dayKey(t[i]); if(d!==k){ k=d; pv=0; vv=0; } const w=v[i]||0; pv+=(h[i]+l[i]+x)/3*w; vv+=w; return vv?pv/vv:null; }); }
function tvHeikin(o,h,l,c){ const O=[],C=[],H=[],L=[]; for(let i=0;i<c.length;i++){ C[i]=(o[i]+h[i]+l[i]+c[i])/4; O[i]=i?(O[i-1]+C[i-1])/2:(o[i]+c[i])/2; H[i]=Math.max(h[i],O[i],C[i]); L[i]=Math.min(l[i],O[i],C[i]); } return {o:O,h:H,l:L,c:C}; }

// tempo -> índice fracionário das velas (para desenhos entre velas ou no futuro) e o inverso. t ordenado, step em segundos.
function tvIdx(t,ts,step){ const n=t.length; if(!n) return 0; if(ts<=t[0]) return (ts-t[0])/step; if(ts>=t[n-1]) return n-1+(ts-t[n-1])/step;
  let lo=0,hi=n-1; while(hi-lo>1){ const m=(lo+hi)>>1; if(t[m]<=ts) lo=m; else hi=m; } return lo+(ts-t[lo])/(t[hi]-t[lo]); }
function tvTime(t,i,step){ const n=t.length; if(!n) return 0; if(i<=0) return t[0]+i*step; if(i>=n-1) return t[n-1]+(i-n+1)*step; const a=Math.floor(i); return t[a]+(i-a)*(t[a+1]-t[a]); }
// distância de um ponto a um segmento (ou reta/raio com ext=[antes,depois])
function tvSegDist(px,py,ax,ay,bx,by,ext){ const dx=bx-ax,dy=by-ay,L=dx*dx+dy*dy; let u=L?((px-ax)*dx+(py-ay)*dy)/L:0; if(!ext?.[0]) u=Math.max(u,0); if(!ext?.[1]) u=Math.min(u,1); return Math.hypot(px-(ax+u*dx),py-(ay+u*dy)); }

// faixa provável: onde o preço deve andar nas próximas H velas, pela volatilidade das últimas n (retornos logarítmicos, média zero).
// Devolve H+1 pontos {c,a,b,a2,b2}: a..b apanha 80% dos casos e a2..b2 50%, se os retornos forem normais e a volatilidade se mantiver.
function tvCone(c,H,n=100){ const L=c.length,c0=c[L-1],k=Math.max(1,Math.min(n,L-1)); let q=0; for(let i=L-k;i<L;i++) q+=Math.log(c[i]/c[i-1])**2;
  const sg=Math.sqrt(q/k),o=[]; for(let h=0;h<=H;h++){ const s=sg*Math.sqrt(h); o.push({c:c0,a:c0*Math.exp(-1.2816*s),b:c0*Math.exp(1.2816*s),a2:c0*Math.exp(-.6745*s),b2:c0*Math.exp(.6745*s)}); } return o; }
const TV_FIB=[0,.236,.382,.5,.618,.786,1];
const TV_FIBX=[0,.618,1,1.272,1.618,2,2.618];

// forex: tamanho do pip (0,01 nos pares com iene, 0,0001 nos outros) e casas decimais que a TradingView mostra (com o pipette)
const tvPip=id=>/JPY/.test(id)?0.01:0.0001;
const tvFx=id=>/^[A-Z]{6}$/.test(id)&&id!=='BITCOIN';
const tvPips=(id,d)=>d/tvPip(id);

// sessões do forex: s=[{k,tz,o,c}] (hora local de cada praça). Devolve o estado de cada sessão às now (ms):
// {k,open,next (ms da próxima abertura ou fecho)} e se o mercado forex está aberto (domingo 17:00 a sexta 17:00 em Nova Iorque).
const TV_F={}; function tvParts(ms,tz){ const o={}; (TV_F[tz]||(TV_F[tz]=new Intl.DateTimeFormat('en-CA',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',weekday:'short'}))).formatToParts(new Date(ms)).forEach(p=>o[p.type]=p.type==='weekday'?p.value:+p.value); return o; }
const TV_WD={Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6};
function tvFxOpen(ms){ const p=tvParts(ms,'America/New_York'),wd=TV_WD[p.weekday],h=p.hour+p.minute/60; return !(wd===6||(wd===5&&h>=17)||(wd===0&&h<17)); }
function tvSessAt(s,ms){ const p=tvParts(ms,s.tz),wd=TV_WD[p.weekday],h=p.hour+p.minute/60+p.second/3600; return wd>0&&wd<6&&h>=s.o&&h<s.c&&tvFxOpen(ms); }
// próxima mudança de estado: procura de 15 em 15 minutos (as sessões e as mudanças de hora caem em horas certas) e afina ao segundo
function tvSessNext(s,ms){ const now=tvSessAt(s,ms); let a=ms; for(let k=1;k<=8*96;k++){ const b=(Math.floor(a/9e5)+1)*9e5; if(tvSessAt(s,b)!==now){ let lo=Math.max(a,ms),hi=b; while(hi-lo>1000){ const m=(lo+hi)/2; if(tvSessAt(s,m)!==now) hi=m; else lo=m; } return Math.round(hi/1000)*1000; } a=b; } return null; }
function tvSessions(S,ms){ return S.map(s=>({k:s.k,open:tvSessAt(s,ms),next:tvSessNext(s,ms)})); }

if(typeof module!=='undefined') module.exports={tvCone,tvSma,tvEma,tvRma,tvBB,tvRsi,tvMacd,tvStoch,tvAtr,tvCci,tvWillR,tvAdx,tvDon,tvObv,tvVwap,tvHeikin,tvIdx,tvTime,tvSegDist,TV_FIB,TV_FIBX,tvPip,tvFx,tvPips,tvFxOpen,tvSessAt,tvSessNext,tvSessions};
