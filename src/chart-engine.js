// ================= Motor de gráficos do Invest101 (canvas, sem bibliotecas) =================
// Velas, barras, linhas, áreas e colunas em painéis com escala de preço própria; eixo do tempo; cruz; arrastar, roda, dois dedos
// e inércia; escalas esticáveis (arrastar o eixo); separadores de painéis arrastáveis; camadas por cima (desenhos, sessões) por "primitivas".
// Interface usada por tv.js: I101C.createChart(el,opts) -> chart; chart.addSeries(tipo,opts,painel) -> série.
const I101C=(()=>{
const LineStyle={Solid:0,Dotted:1,Dashed:2,LargeDashed:3},LineType={Simple:0,WithSteps:1},CrosshairMode={Normal:0,Magnet:1,Hidden:2,MagnetOHLC:3},PriceScaleMode={Normal:0,Logarithmic:1,Percentage:2};
const T={CandlestickSeries:'candle',BarSeries:'bar',LineSeries:'line',AreaSeries:'area',BaselineSeries:'base',HistogramSeries:'hist'};
const dash=s=>s===1?[1,3]:s===2?[4,4]:s===3?[8,6]:[];
const isObj=v=>v&&typeof v==='object'&&!Array.isArray(v)&&typeof v!=='function';
const merge=(a,b)=>{ for(const k in b){ const v=b[k]; if(v===undefined) continue; a[k]=isObj(v)?merge(isObj(a[k])?a[k]:{},v):v; } return a; };
const MON=['jan.','fev.','mar.','abr.','mai.','jun.','jul.','ago.','set.','out.','nov.','dez.'];
const fmtN=(v,f)=>{ if(v==null||!isFinite(v)) return ''; if(f?.type==='volume'){ const a=Math.abs(v); return (a>=1e9?(v/1e9).toFixed(2)+'B':a>=1e6?(v/1e6).toFixed(2)+'M':a>=1e3?(v/1e3).toFixed(1)+'K':v.toFixed(0)).replace('.',','); } return v.toFixed(f?.precision??2).replace('.',','); };
const lum=c=>{ const m=/^#([0-9a-f]{6})/i.exec(c||''); if(!m) return .3; const n=parseInt(m[1],16); return (.299*(n>>16)+.587*(n>>8&255)+.114*(n&255))/255; };
const onC=c=>lum(c)>.6?'#16120E':'#FFFAEB';
function niceTicks(lo,hi,n){ const sp=hi-lo; if(!(sp>0)||!isFinite(sp)) return []; const raw=sp/Math.max(1,n),p=Math.pow(10,Math.floor(Math.log10(raw))),m=raw/p,s=(m<1.5?1:m<2.25?2:m<3.5?2.5:m<7.5?5:10)*p,o=[];
  for(let v=Math.ceil(lo/s)*s;v<=hi+s*1e-9&&o.length<60;v+=s) o.push(+v.toPrecision(12)); return o; }
const DEF={layout:{background:{color:'#fff'},textColor:'#666',fontFamily:'monospace',fontSize:11,panes:{separatorColor:'#ccc',separatorHoverColor:'rgba(0,0,0,.08)',enableResize:true}},
  grid:{vertLines:{color:'#eee',visible:true},horzLines:{color:'#eee',visible:true}},
  crosshair:{mode:0,vertLine:{color:'#999',style:2,visible:true,labelBackgroundColor:'#333'},horzLine:{color:'#999',style:2,visible:true,labelBackgroundColor:'#333'}},
  rightPriceScale:{borderColor:'#ccc'},timeScale:{borderColor:'#ccc',rightOffset:8,barSpacing:8},handleScroll:true,handleScale:true,localization:{timeFormatter:t=>String(t)},kineticScroll:{mouse:true,touch:true}};
const SDEF={visible:true,lastValueVisible:true,priceLineVisible:true,priceLineColor:'#999',priceLineStyle:1,priceScaleId:'right',crosshairMarkerVisible:true,lineWidth:2,lineStyle:0,lineType:0,color:'#1F3FD6',
  upColor:'#0C7A4F',downColor:'#D6281B',priceFormat:{type:'price',precision:2,minMove:.01}};
const TH=28;

function createChart(el,o0){
  const O=merge(merge({},DEF),o0||{}),cv=document.createElement('canvas'),ctx=cv.getContext('2d');
  if(getComputedStyle(el).position==='static') el.style.position='relative';
  cv.style.cssText='position:absolute;inset:0;display:block;width:100%;height:100%;touch-action:pan-y;user-select:none;-webkit-user-select:none'; el.appendChild(cv);
  let W=0,H=0,dpr=1,PW=60,times=[],from=0,to=100,raf=0,ranged=false,lastR='',cross=null,ptr=new Map(),drag=null,kin=0,hoverSep=-1;
  const panes=[],xSubs=[],rSubs=[];
  const scaleOf=(p,id)=>p.scales[id] ||= {id,mode:0,auto:true,lo:0,hi:1,margins:id==='right'?{top:.1,bottom:.1}:{top:.1,bottom:.1}};
  const mkPane=()=>{ const p={series:[],scales:{},f:1,top:0,h:0}; scaleOf(p,'right');
    p.api={getHeight:()=>p.h,top:()=>p.top,setStretchFactor:f=>{ p.f=f; inv(); },getSeries:()=>p.series.map(s=>s.api),paneIndex:()=>panes.indexOf(p)}; panes.push(p); return p; };
  mkPane();
  const inv=()=>{ if(!raf) raf=requestAnimationFrame(()=>{ raf=0; render(); }); };
  const bs=()=>cw()/Math.max(1e-6,to-from), cw=()=>Math.max(10,W-PW);
  const X=i=>(i-from)*bs(), L=x=>from+x/bs();
  const n=()=>times.length;
  const setRange=(f,t,quiet)=>{ const N=n(),w=Math.min(Math.max(t-f,6),Math.max(60,N+120)); if(f!==t-w) f=t-w; const minTo=Math.min(2,N),maxFrom=Math.max(0,N-3);
    if(t<minTo){ f+=minTo-t; t=minTo; } if(f>maxFrom){ t-=f-maxFrom; f=maxFrom; } from=f; to=t; ranged=true; inv(); };
  // índice do tempo em cada série
  function rebuild(){ const s=new Set(); panes.forEach(p=>p.series.forEach(x=>x.data.forEach(d=>s.add(d.time)))); const old=times; times=[...s].sort((a,b)=>a-b); const ix=new Map(times.map((t,i)=>[t,i]));
    panes.forEach(p=>p.series.forEach(x=>{ x.at=new Array(times.length); x.data.forEach(d=>{ x.at[ix.get(d.time)]=d; }); }));
    if(!ranged&&times.length){ const N=times.length; from=N-Math.min(N,150); to=N+O.timeScale.rightOffset; }
    else if(old.length&&times.length&&old[0]!==times[0]){ /* mudou o ínicio (novo ativo): quem chama repõe o alcance */ } inv(); }
  const val=(s,d)=>d==null?null:d.close??d.value;
  const hasV=d=>d&&(d.close!=null||d.value!=null);
  // ---------- escalas ----------
  const tf=(sc,s,v)=>sc.mode===1?Math.log10(Math.max(v,1e-12)):sc.mode===2?(v/(s.base||1)-1)*100:v;
  const itf=(sc,s,u)=>sc.mode===1?Math.pow(10,u):sc.mode===2?(s.base||1)*(1+u/100):u;
  const yOf=(p,sc,u)=>p.top+(1-(u-sc.lo)/((sc.hi-sc.lo)||1))*p.h;
  const uOf=(p,sc,y)=>sc.lo+(1-(y-p.top)/p.h)*(sc.hi-sc.lo);
  function autoscale(){ const i0=Math.max(0,Math.floor(from)),i1=Math.min(n()-1,Math.ceil(to));
    panes.forEach(p=>{ for(const id in p.scales){ const sc=p.scales[id]; let mn=Infinity,mx=-Infinity; const ss=p.series.filter(s=>s.o.priceScaleId===id&&s.o.visible);
      ss.forEach(s=>{ s.base=null; for(let i=i0;i<=i1;i++){ const d=s.at[i]; if(!hasV(d)) continue; const c=val(s,d); if(s.base==null) s.base=d.open??c; } });
      ss.forEach(s=>{ for(let i=i0;i<=i1;i++){ const d=s.at[i]; if(!hasV(d)) continue; const hi=d.high??d.value,lo=d.low??d.value; mn=Math.min(mn,tf(sc,s,lo)); mx=Math.max(mx,tf(sc,s,hi)); }
        if(s.t==='hist'&&sc.mode!==1){ mn=Math.min(mn,0); mx=Math.max(mx,0); } s.prims.forEach(pr=>{ const r=pr.autoscaleRange?.(); if(r&&isFinite(r.min)&&isFinite(r.max)){ mn=Math.min(mn,tf(sc,s,r.min)); mx=Math.max(mx,tf(sc,s,r.max)); } }); /* as primitivas podem pedir espaço (ex.: faixas de previsão) */ if(id==='right') s.lines.forEach(l=>{ mn=Math.min(mn,tf(sc,s,l.price)); mx=Math.max(mx,tf(sc,s,l.price)); }); });
      if(!sc.auto&&id==='right') continue; if(!isFinite(mn)){ mn=0; mx=1; } if(mx===mn){ const d=Math.abs(mx)*.01||1; mn-=d; mx+=d; }
      const m=sc.margins,k=1-m.top-m.bottom||1,sp=mx-mn; sc.hi=mx+sp*m.top/k; sc.lo=mn-sp*m.bottom/k; } }); }
  // ---------- desenho ----------
  const font=(w=400)=>`${w} ${O.layout.fontSize}px ${O.layout.fontFamily}`;
  // rótulo no eixo; sub = segunda linha por baixo (contagem até a vela fechar)
  function label(x,y,text,bg,align,sub){ ctx.font=font(500); const fs=O.layout.fontSize,w=Math.max(ctx.measureText(text).width,sub?ctx.measureText(sub).width:0)+10,h=fs+8,lx=align==='center'?x-w/2:x; ctx.fillStyle=bg; ctx.beginPath(); ctx.roundRect(Math.round(lx),Math.round(y-h/2),w,sub?h+fs+2:h,2); ctx.fill();
    ctx.fillStyle=onC(bg); ctx.textBaseline='middle'; ctx.textAlign='left'; ctx.fillText(text,Math.round(lx+5),Math.round(y)+.5); if(sub){ ctx.globalAlpha=.85; ctx.fillText(sub,Math.round(lx+5),Math.round(y+fs+2)+.5); ctx.globalAlpha=1; } }
  const target=(p)=>({useMediaCoordinateSpace:cb=>{ ctx.save(); ctx.beginPath(); ctx.rect(0,p.top,cw(),p.h); ctx.clip(); ctx.translate(0,p.top); cb({context:ctx,mediaSize:{width:cw(),height:p.h}}); ctx.restore(); },
    useBitmapCoordinateSpace:cb=>{ ctx.save(); ctx.beginPath(); ctx.rect(0,p.top,cw(),p.h); ctx.clip(); ctx.translate(0,p.top); ctx.scale(1/dpr,1/dpr); cb({context:ctx,bitmapSize:{width:cw()*dpr,height:p.h*dpr},horizontalPixelRatio:dpr,verticalPixelRatio:dpr}); ctx.restore(); }});
  function layout(){ const N=panes.length,tot=Math.max(40,H-TH-(N-1)),F=panes.reduce((a,p)=>a+p.f,0); let y=0; panes.forEach((p,i)=>{ p.top=y; p.h=Math.max(24,Math.round(tot*p.f/F)); if(i===N-1) p.h=Math.max(24,H-TH-y); y+=p.h+1; }); }
  function timeTicks(){ const N=n(); if(N<2) return []; const i0=Math.max(0,Math.ceil(from)),i1=Math.min(N-1,Math.floor(to)),step=times[N-1]-times[N-2],c=[];
    let pd=i0>0?new Date(times[i0-1]*1000):null;
    for(let i=i0;i<=i1;i++){ const d=new Date(times[i]*1000); let w=1; if(!pd||d.getUTCFullYear()!==pd.getUTCFullYear()) w=6; else if(d.getUTCMonth()!==pd.getUTCMonth()) w=5; else if(d.getUTCDate()!==pd.getUTCDate()) w=step<86400?4:3; else if(d.getUTCHours()!==pd.getUTCHours()) w=d.getUTCHours()%6?2:2.5;
      c.push({i,w,d}); pd=d; }
    const sp=Math.max(64,O.layout.fontSize*6.5),out=[]; c.sort((a,b)=>b.w-a.w||a.i-b.i);
    for(const k of c){ const x=X(k.i); if(x<20||x>cw()-20) continue; if(out.some(o=>Math.abs(o.x-x)<sp)) continue; out.push({...k,x}); if(out.length>40) break; }
    const t2=d=>String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0');
    return out.sort((a,b)=>a.i-b.i).map(k=>({x:k.x,s:k.w>=6?String(k.d.getUTCFullYear()):k.w>=5?MON[k.d.getUTCMonth()]:k.w>=3?String(k.d.getUTCDate()):t2(k.d),b:k.w>=5})); }
  function drawSeries(p,s){ const sc=p.scales[s.o.priceScaleId]||scaleOf(p,s.o.priceScaleId),Y=v=>yOf(p,sc,tf(sc,s,v)),i0=Math.max(0,Math.floor(from)-1),i1=Math.min(n()-1,Math.ceil(to)+1),b=bs(),o=s.o;
    ctx.save(); ctx.beginPath(); ctx.rect(0,p.top,cw(),p.h); ctx.clip();
    if(s.t==='candle'||s.t==='bar'){ const bw=Math.max(1,Math.round(b*.72)),hw=Math.floor(bw/2);
      for(let i=i0;i<=i1;i++){ const d=s.at[i]; if(!d||d.open==null) continue; const up=d.close>=d.open,x=Math.round(X(i)),yo=Y(d.open),yc=Y(d.close),yh=Y(d.high),yl=Y(d.low);
        if(s.t==='bar'){ ctx.strokeStyle=up?o.upColor:o.downColor; ctx.lineWidth=Math.max(1,Math.min(2,b/6)); ctx.beginPath(); ctx.moveTo(x+.5,yh); ctx.lineTo(x+.5,yl); ctx.moveTo(x-hw,yo); ctx.lineTo(x+.5,yo); ctx.moveTo(x+.5,yc); ctx.lineTo(x+hw+1,yc); ctx.stroke(); continue; }
        ctx.fillStyle=(up?o.wickUpColor:o.wickDownColor)||(up?o.upColor:o.downColor); ctx.fillRect(x,Math.round(yh),1,Math.max(1,Math.round(yl-yh)));
        if(bw>=2){ const t=Math.round(Math.min(yo,yc)),h=Math.max(1,Math.round(Math.abs(yc-yo))),fc=up?o.upColor:o.downColor; if(fc&&fc!=='rgba(0,0,0,0)'){ ctx.fillStyle=fc; ctx.fillRect(x-hw,t,bw,h); }
          const bc=up?o.borderUpColor:o.borderDownColor; if(o.borderVisible!==false&&bc){ ctx.strokeStyle=bc; ctx.lineWidth=1; ctx.strokeRect(x-hw+.5,t+.5,bw-1,Math.max(0,h-1)); } } } }
    else if(s.t==='hist'){ const bw=Math.max(1,Math.round(b*.72)),y0=sc.lo<=0&&sc.hi>=0?yOf(p,sc,0):p.top+p.h;
      for(let i=i0;i<=i1;i++){ const d=s.at[i]; if(!hasV(d)) continue; const y=Y(d.value); ctx.fillStyle=d.color||o.color; ctx.fillRect(Math.round(X(i)-bw/2),Math.min(y,y0),bw,Math.max(1,Math.abs(y0-y))); } }
    else { const pts=[]; let seg=[]; for(let i=i0;i<=i1;i++){ const d=s.at[i]; if(!hasV(d)){ if(d&&seg.length){ pts.push(seg); seg=[]; } continue; } seg.push([X(i),Y(d.value)]); } if(seg.length) pts.push(seg);
      const path=sg=>{ ctx.beginPath(); sg.forEach(([x,y],k)=>{ if(!k) ctx.moveTo(x,y); else if(o.lineType===1){ ctx.lineTo(x,sg[k-1][1]); ctx.lineTo(x,y); } else ctx.lineTo(x,y); }); };
      if(s.t==='area') pts.forEach(sg=>{ path(sg); ctx.lineTo(sg.at(-1)[0],p.top+p.h); ctx.lineTo(sg[0][0],p.top+p.h); ctx.closePath(); const g=ctx.createLinearGradient(0,p.top,0,p.top+p.h); g.addColorStop(0,o.topColor); g.addColorStop(1,o.bottomColor); ctx.fillStyle=g; ctx.fill(); });
      if(s.t==='base'&&s.base!=null){ const yb=Y(s.base); [[p.top,yb,o.topFillColor1,o.topFillColor2],[yb,p.top+p.h,o.bottomFillColor1,o.bottomFillColor2]].forEach(([a,z,c1,c2])=>{ ctx.save(); ctx.beginPath(); ctx.rect(0,a,cw(),z-a); ctx.clip();
        pts.forEach(sg=>{ path(sg); ctx.lineTo(sg.at(-1)[0],yb); ctx.lineTo(sg[0][0],yb); ctx.closePath(); const g=ctx.createLinearGradient(0,a,0,z); g.addColorStop(0,c1); g.addColorStop(1,c2); ctx.fillStyle=g; ctx.fill(); }); ctx.restore(); });
        ctx.setLineDash([2,3]); ctx.strokeStyle=o.priceLineColor; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(0,yb); ctx.lineTo(cw(),yb); ctx.stroke(); ctx.setLineDash([]); }
      ctx.lineWidth=o.lineWidth; ctx.setLineDash(dash(o.lineStyle)); ctx.lineJoin='round'; ctx.lineCap='round';
      if(s.t==='base'&&s.base!=null){ const yb=Y(s.base); [[p.top,yb,o.topLineColor],[yb,p.top+p.h,o.bottomLineColor]].forEach(([a,z,c])=>{ ctx.save(); ctx.beginPath(); ctx.rect(0,a,cw(),z-a); ctx.clip(); ctx.strokeStyle=c; pts.forEach(sg=>{ path(sg); ctx.stroke(); }); ctx.restore(); }); }
      else { ctx.strokeStyle=s.t==='area'?o.lineColor:o.color; pts.forEach(sg=>{ path(sg); ctx.stroke(); }); }
      ctx.setLineDash([]); if(o.pointMarkersVisible&&b>6){ ctx.fillStyle=o.color; pts.flat().forEach(([x,y])=>{ ctx.beginPath(); ctx.arc(x,y,o.pointMarkersRadius||2.5,0,7); ctx.fill(); }); } }
    // linhas de preço fixas (níveis)
    s.lines.forEach(l=>{ const y=Math.round(Y(l.price))+.5; ctx.strokeStyle=l.color||o.color; ctx.lineWidth=l.lineWidth||1; ctx.setLineDash(dash(l.lineStyle)); ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(cw(),y); ctx.stroke(); ctx.setLineDash([]); });
    // marcadores (eventos)
    (s.markers||[]).forEach(m=>{ const i=times.indexOf(m.time); if(i<i0||i>i1) return; const d=s.at[i],lo=d?.low??d?.value; if(lo==null) return; const r=4*(m.size||1)+1,y=m.position==='aboveBar'?Y(d.high??lo)-8-r:Y(lo)+8+r;
      ctx.fillStyle=m.color; ctx.beginPath(); ctx.arc(X(i),y,r,0,7); ctx.fill(); ctx.strokeStyle=O.layout.background.color; ctx.lineWidth=1.5; ctx.stroke(); });
    // linha do último preço
    const last=lastOf(s); if(last&&o.priceLineVisible&&o.lastValueVisible&&o.visible){ const y=Math.round(Y(last.v))+.5; ctx.strokeStyle=o.priceLineColor||last.c; ctx.setLineDash(dash(o.priceLineStyle)); ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(cw(),y); ctx.stroke(); ctx.setLineDash([]); }
    ctx.restore(); }
  function lastOf(s){ for(let i=s.data.length-1;i>=0;i--){ const d=s.data[i]; if(hasV(d)){ const v=val(s,d),c=d.color||(s.t==='candle'||s.t==='bar'?(d.close>=d.open?s.o.upColor:s.o.downColor):s.t==='area'?s.o.lineColor:s.t==='base'?(v>=(s.base??v)?s.o.topLineColor:s.o.bottomLineColor):s.o.color); return {v,c:/^rgba\(0, ?0, ?0, ?0\)$/.test(c)?s.o.borderUpColor||s.o.wickUpColor:c}; } } return null; }
  const mainOf=p=>p.series.find(s=>s.o.visible&&(s.t==='candle'||s.t==='bar'))||p.series.find(s=>s.o.visible&&s.o.priceScaleId==='right');
  function render(){ const r=el.getBoundingClientRect(); if(!r.width||!r.height) return; dpr=window.devicePixelRatio||1;
    if(W!==r.width||H!==r.height||cv.width!==Math.round(r.width*dpr)){ W=r.width; H=r.height; cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr); }
    ctx.setTransform(dpr,0,0,dpr,0,0); layout(); autoscale();
    // largura do eixo de preços: o maior rótulo do painel principal
    ctx.font=font(500); let pw=56; panes.forEach(p=>{ const sc=p.scales.right,m=mainOf(p),f=m?.o.priceFormat; [sc.lo,sc.hi].forEach(u=>{ const v=m?itf(sc,m,u):u; pw=Math.max(pw,ctx.measureText(sc.mode===2?fmtN(u,{precision:2})+'%':fmtN(v,f)).width+18); }); });
    if(Math.abs(pw-PW)>6||pw>PW){ PW=Math.ceil(pw); layout(); }
    const C=cw(),bg=O.layout.background.color; ctx.fillStyle=bg; ctx.fillRect(0,0,W,H);
    const tt=timeTicks(),G=O.grid;
    panes.forEach((p,pi)=>{ const sc=p.scales.right,m=mainOf(p),ticks=niceTicks(sc.lo,sc.hi,Math.max(2,Math.floor(p.h/44)));
      p.ticks=ticks.map(u=>({u,y:yOf(p,sc,u),s:sc.mode===2?fmtN(u,{precision:Math.abs(u)<10?2:1})+'%':fmtN(m?itf(sc,m,u):u,sc.mode===1?{precision:m?.o.priceFormat?.precision??2}:m?.o.priceFormat)}));
      if(sc.mode===1&&m){ p.ticks=p.ticks.filter((t,k,a)=>!k||t.s!==a[k-1].s); }
      ctx.save(); ctx.beginPath(); ctx.rect(0,p.top,C,p.h); ctx.clip(); ctx.lineWidth=1;
      if(G.horzLines.visible){ ctx.strokeStyle=G.horzLines.color; ctx.beginPath(); p.ticks.forEach(t=>{ const y=Math.round(t.y)+.5; ctx.moveTo(0,y); ctx.lineTo(C,y); }); ctx.stroke(); }
      if(G.vertLines.visible){ ctx.strokeStyle=G.vertLines.color; ctx.beginPath(); tt.forEach(t=>{ const x=Math.round(t.x)+.5; ctx.moveTo(x,p.top); ctx.lineTo(x,p.top+p.h); }); ctx.stroke(); }
      ctx.restore();
      p.series.forEach(s=>s.prims.forEach(pr=>pr.paneViews?.().forEach(v=>v.renderer?.()?.drawBackground?.(target(p)))));
      p.series.filter(s=>s.o.visible).forEach(s=>drawSeries(p,s));
      p.series.forEach(s=>s.prims.forEach(pr=>pr.paneViews?.().forEach(v=>v.renderer?.()?.draw?.(target(p)))));
      // separador e eixo de preços
      ctx.fillStyle=bg; ctx.fillRect(C,p.top,PW,p.h); ctx.strokeStyle=O.rightPriceScale.borderColor; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(C+.5,p.top); ctx.lineTo(C+.5,p.top+p.h); ctx.stroke();
      ctx.font=font(); ctx.fillStyle=O.layout.textColor; ctx.textBaseline='middle'; ctx.textAlign='left'; p.ticks.forEach(t=>{ if(t.y>p.top+8&&t.y<p.top+p.h-8) ctx.fillText(t.s,C+8,t.y); });
      p.series.filter(s=>s.o.visible&&s.o.lastValueVisible&&s.o.priceScaleId==='right').forEach(s=>{ const l=lastOf(s); if(!l) return; const y=yOf(p,sc,tf(sc,s,l.v)); if(y<p.top-6||y>p.top+p.h+6) return; label(C+1,y,sc.mode===2?fmtN(tf(sc,s,l.v),{precision:2})+'%':fmtN(l.v,s.o.priceFormat),l.c,null,s.o.countdown?.()||null); });
      p.series.forEach(s=>s.prims.forEach(pr=>pr.priceAxisViews?.().forEach(v=>{ if(v.visible&&!v.visible()) return; const y=v.coordinate(); if(y==null||y<0||y>p.h) return; label(C+1,p.top+y,v.text(),v.backColor()); })));
      if(pi>0){ ctx.fillStyle=hoverSep===pi?O.layout.panes.separatorHoverColor:O.layout.panes.separatorColor; ctx.fillRect(0,p.top-1,W,hoverSep===pi?3:1); } });
    // eixo do tempo
    const ty=H-TH; ctx.fillStyle=bg; ctx.fillRect(0,ty,W,TH); ctx.strokeStyle=O.timeScale.borderColor; ctx.beginPath(); ctx.moveTo(0,ty+.5); ctx.lineTo(W,ty+.5); ctx.stroke();
    ctx.textAlign='center'; ctx.textBaseline='middle'; tt.forEach(t=>{ ctx.font=font(t.b?600:400); ctx.fillStyle=t.b?(O.layout.textColor):O.layout.textColor; ctx.fillText(t.s,t.x,ty+TH/2); });
    panes.forEach(p=>p.series.forEach(s=>s.prims.forEach(pr=>pr.timeAxisViews?.().forEach(v=>{ const x=v.coordinate(); if(x==null||x<0||x>C) return; label(x,ty+TH/2,v.text(),v.backColor(),'center'); }))));
    // cruz
    if(cross&&O.crosshair.mode!==2){ const cr=O.crosshair,p=panes[cross.pane]; ctx.lineWidth=1;
      if(cr.vertLine.visible){ ctx.strokeStyle=cr.vertLine.color; ctx.setLineDash(dash(cr.vertLine.style)); ctx.beginPath(); ctx.moveTo(Math.round(cross.x)+.5,0); ctx.lineTo(Math.round(cross.x)+.5,ty); ctx.stroke(); }
      if(cr.horzLine.visible&&p){ ctx.strokeStyle=cr.horzLine.color; ctx.setLineDash(dash(cr.horzLine.style)); ctx.beginPath(); ctx.moveTo(0,Math.round(cross.y)+.5); ctx.lineTo(C,Math.round(cross.y)+.5); ctx.stroke(); }
      ctx.setLineDash([]);
      if(p){ const m=mainOf(p),sc=p.scales.right,u=uOf(p,sc,cross.y); label(C+1,cross.y,sc.mode===2?fmtN(u,{precision:2})+'%':fmtN(m?itf(sc,m,u):u,m?.o.priceFormat),cr.horzLine.labelBackgroundColor);
        const cm=p.series.filter(s=>s.o.visible&&s.t==='line'&&s.o.crosshairMarkerVisible); cm.forEach(s=>{ const d=s.at[cross.i]; if(!hasV(d)) return; const sc2=p.scales[s.o.priceScaleId]; ctx.fillStyle=s.o.color; ctx.beginPath(); ctx.arc(X(cross.i),yOf(p,sc2,tf(sc2,s,d.value)),3.5,0,7); ctx.fill(); ctx.strokeStyle=bg; ctx.lineWidth=1.5; ctx.stroke(); }); }
      const tm=timeAt(cross.i); if(tm!=null) label(cross.x,ty+TH/2,O.localization.timeFormatter(tm),cr.vertLine.labelBackgroundColor,'center'); }
    const rk=from.toFixed(4)+'|'+to.toFixed(4); if(rk!==lastR){ lastR=rk; rSubs.forEach(f=>f({from,to})); } }
  const timeAt=i=>{ const N=n(); if(!N) return null; if(i>=0&&i<N) return times[i]; const st=N>1?times[N-1]-times[N-2]:86400; return i<0?times[0]+i*st:times[N-1]+(i-N+1)*st; };
  // ---------- interação ----------
  const where=(x,y)=>{ if(y>=H-TH) return {k:'time'}; for(let i=0;i<panes.length;i++){ const p=panes[i]; if(i>0&&O.layout.panes.enableResize&&Math.abs(y-(p.top-1))<=4) return {k:'sep',i}; if(y>=p.top&&y<p.top+p.h) return {k:x>=cw()?'price':'pane',i}; } return {k:'none'}; };
  const xy=e=>{ const r=cv.getBoundingClientRect(); return [e.clientX-r.left,e.clientY-r.top]; };
  function emitCross(){ const p=cross?{logical:cross.i,time:timeAt(cross.i),point:{x:cross.x,y:cross.y},paneIndex:cross.pane}:{logical:undefined,time:undefined,point:undefined}; xSubs.forEach(f=>f(p)); }
  function moveCross(x,y){ const w=where(x,y); if(w.k!=='pane'){ if(cross){ cross=null; emitCross(); inv(); } return; } const i=Math.round(L(x)),p=panes[w.i]; let yy=y;
    if((O.crosshair.mode===1||O.crosshair.mode===3)&&w.i===0){ const m=mainOf(p),d=m?.at[i]; if(hasV(d)){ const sc=p.scales[m.o.priceScaleId],vs=O.crosshair.mode===3&&d.open!=null?[d.open,d.high,d.low,d.close]:[val(m,d)]; yy=vs.map(v=>yOf(p,sc,tf(sc,m,v))).reduce((a,b)=>Math.abs(b-y)<Math.abs(a-y)?b:a); } }
    cross={i,x:X(i),y:yy,pane:w.i}; emitCross(); inv(); }
  const stopKin=()=>{ cancelAnimationFrame(kin); kin=0; };
  cv.addEventListener('pointerdown',e=>{ if(e.button>0) return; stopKin(); const [x,y]=xy(e),w=where(x,y); ptr.set(e.pointerId,{x,y});
    if(ptr.size===2&&O.handleScale){ const [a,b]=[...ptr.values()]; drag={k:'pinch',d:Math.abs(a.x-b.x)||1,f:from,t:to,c:L((a.x+b.x)/2)}; return; }
    if(w.k==='sep'){ drag={k:'sep',i:w.i,y,f0:panes[w.i-1].f,f1:panes[w.i].f,h0:panes[w.i-1].h,h1:panes[w.i].h}; }
    else if(w.k==='price'&&O.handleScale){ const sc=panes[w.i].scales.right; drag={k:'price',p:panes[w.i],y,lo:sc.lo,hi:sc.hi}; }
    else if(w.k==='time'&&O.handleScale) drag={k:'time',x,f:from,t:to};
    else if(w.k==='pane'&&O.handleScroll){ const p=panes[w.i],sc=p.scales.right; drag={k:'pan',x,y,f:from,t:to,p,lo:sc.lo,hi:sc.hi,hist:[[performance.now(),x]],touch:e.pointerType==='touch'}; }
    else return; try{ cv.setPointerCapture(e.pointerId); }catch(_){} });
  cv.addEventListener('pointermove',e=>{ const [x,y]=xy(e); if(ptr.has(e.pointerId)) ptr.set(e.pointerId,{x,y});
    if(drag?.k==='pinch'&&ptr.size>=2){ const [a,b]=[...ptr.values()],k=drag.d/(Math.abs(a.x-b.x)||1),w=(drag.t-drag.f)*k,c=drag.c,r=(c-drag.f)/(drag.t-drag.f); setRange(c-w*r,c-w*r+w); return; }
    if(drag?.k==='pan'){ const d=(x-drag.x)/bs(); setRange(drag.f-d,drag.t-d); drag.hist.push([performance.now(),x]); if(drag.hist.length>6) drag.hist.shift();
      const sc=drag.p.scales.right; if(!sc.auto&&drag.p===drag.p){ const du=(y-drag.y)/drag.p.h*(drag.hi-drag.lo); sc.lo=drag.lo+du; sc.hi=drag.hi+du; } moveCross(x,y); cv.style.cursor='grabbing'; return; }
    if(drag?.k==='price'){ const sc=drag.p.scales.right,k=Math.exp((y-drag.y)*.006),c=(drag.lo+drag.hi)/2,h=(drag.hi-drag.lo)/2*k; sc.auto=false; sc.lo=c-h; sc.hi=c+h; inv(); return; }
    if(drag?.k==='time'){ const k=Math.exp(-(x-drag.x)*.006),w=(drag.t-drag.f)*k; setRange(drag.t-w,drag.t); return; }
    if(drag?.k==='sep'){ const dy=y-drag.y,h0=Math.max(30,drag.h0+dy),h1=Math.max(30,drag.h1-dy),s=drag.f0+drag.f1; panes[drag.i-1].f=s*h0/(h0+h1); panes[drag.i].f=s*h1/(h0+h1); inv(); return; }
    const w=where(x,y),hs=w.k==='sep'?w.i:-1; if(hs!==hoverSep){ hoverSep=hs; inv(); } cv.style.cursor=w.k==='sep'?'row-resize':w.k==='price'?'ns-resize':w.k==='time'?'ew-resize':'';
    if(e.pointerType!=='touch'||drag) moveCross(x,y); });
  const up=e=>{ ptr.delete(e.pointerId); const d=drag; if(!d) return; if(d.k==='pinch'&&ptr.size){ return; } drag=null; cv.style.cursor='';
    if(d.k==='pan'&&(d.touch?O.kineticScroll.touch:O.kineticScroll.mouse)){ const h=d.hist,a=h[0],b=h.at(-1),dt=b[0]-a[0]; if(dt>0&&performance.now()-b[0]<80){ let v=(b[1]-a[1])/dt; if(Math.abs(v)>.25){ let t0=performance.now();
      const step=t=>{ const dtt=t-t0; t0=t; const d2=v*dtt/bs(); setRange(from-d2,to-d2); v*=Math.pow(.994,dtt); if(Math.abs(v)>.02&&!drag) kin=requestAnimationFrame(step); else kin=0; }; kin=requestAnimationFrame(step); } } } };
  cv.addEventListener('pointerup',up); cv.addEventListener('pointercancel',e=>{ up(e); });
  cv.addEventListener('pointerleave',e=>{ if(!drag&&cross){ cross=null; emitCross(); inv(); } if(hoverSep>=0){ hoverSep=-1; inv(); } });
  cv.addEventListener('dblclick',e=>{ const [x,y]=xy(e),w=where(x,y); if(w.k==='price'){ panes[w.i].scales.right.auto=true; inv(); } if(w.k==='time'){ const N=n(); setRange(N-150,N+O.timeScale.rightOffset); } });
  cv.addEventListener('wheel',e=>{ if(!O.handleScale&&!O.handleScroll) return; const [x,y]=xy(e),w=where(x,y); if(w.k==='none') return; e.preventDefault(); stopKin();
    const dx=e.deltaMode===1?e.deltaX*16:e.deltaX,dy=e.deltaMode===1?e.deltaY*16:e.deltaY;
    if(Math.abs(dx)>Math.abs(dy)||e.shiftKey){ if(!O.handleScroll) return; const d=(Math.abs(dx)>Math.abs(dy)?dx:dy)/bs(); setRange(from+d,to+d); return; }
    if(!O.handleScale) return; const k=Math.exp(dy*.0018),a=w.k==='pane'?L(x):to,nw=(to-from)*k; setRange(a-(a-from)*k,a-(a-from)*k+nw); },{passive:false});
  new ResizeObserver(()=>inv()).observe(el);
  // ---------- API ----------
  const chart={
    applyOptions(o){ merge(O,o); inv(); }, options:()=>O,
    addSeries(type,opts,pi=0){ while(panes.length<=pi) mkPane(); const p=panes[pi],s={t:type,o:merge(merge({},SDEF),opts||{}),data:[],at:[],lines:[],prims:[],markers:[],p};
      if(type==='candle'||type==='bar'){ s.o.wickUpColor ||= s.o.upColor; s.o.wickDownColor ||= s.o.downColor; } scaleOf(p,s.o.priceScaleId); p.series.push(s);
      s.api={ setData(d){ s.data=(d||[]).filter(x=>x&&x.time!=null).sort((a,b)=>a.time-b.time); rebuild(); }, applyOptions(o){ merge(s.o,o); inv(); }, options:()=>s.o,
        attachPrimitive(pr){ s.prims.push(pr); pr.attached?.({chart,series:s.api,requestUpdate:inv}); inv(); }, detachPrimitive(pr){ s.prims=s.prims.filter(x=>x!==pr); pr.detached?.(); inv(); },
        priceToCoordinate(v){ const sc=s.p.scales[s.o.priceScaleId]; if(v==null||!sc) return null; return yOf(s.p,sc,tf(sc,s,v))-s.p.top; },
        coordinateToPrice(y){ const sc=s.p.scales[s.o.priceScaleId]; return sc?itf(sc,s,uOf(s.p,sc,y+s.p.top)):null; },
        // substitui a última vela (mesma hora) ou acrescenta uma nova, sem refazer a série toda
        update(d){ const L=s.data.at(-1); if(L&&d.time===L.time){ s.data[s.data.length-1]=d; const i=times.lastIndexOf(d.time); if(i>=0) s.at[i]=d; inv(); } else if(!L||d.time>L.time){ s.data.push(d); rebuild(); } },
        createPriceLine(l){ s.lines.push(l); inv(); return {remove(){ s.lines=s.lines.filter(x=>x!==l); inv(); }}; },
        priceScale:()=>({applyOptions(o){ const sc=scaleOf(s.p,s.o.priceScaleId); if(o.scaleMargins) sc.margins=o.scaleMargins; inv(); }}),
        _s:s };
      inv(); return s.api; },
    removeSeries(api){ const s=api?._s; if(!s) return; s.prims.forEach(pr=>pr.detached?.()); s.p.series=s.p.series.filter(x=>x!==s); rebuild(); },
    panes:()=>panes.map(p=>p.api),
    removePane(i){ if(i<=0||i>=panes.length) return; panes.splice(i,1); rebuild(); },
    priceScale:()=>({applyOptions(o){ const sc=panes[0].scales.right; if(o.mode!=null) sc.mode=o.mode; if(o.autoScale) sc.auto=true; inv(); },options:()=>({mode:panes[0].scales.right.mode,autoScale:panes[0].scales.right.auto})}),
    timeScale:()=>({getVisibleLogicalRange:()=>times.length?{from,to}:null,setVisibleLogicalRange:r=>setRange(r.from,r.to),logicalToCoordinate:i=>X(i),coordinateToLogical:x=>L(x),
      subscribeVisibleLogicalRangeChange:f=>rSubs.push(f),options:()=>({barSpacing:bs(),rightOffset:O.timeScale.rightOffset})}),
    subscribeCrosshairMove:f=>xSubs.push(f),
    priceScaleWidth:()=>PW,
    redraw:()=>inv(),
    takeScreenshot(){ render(); const c=document.createElement('canvas'); c.width=cv.width; c.height=cv.height; c.getContext('2d').drawImage(cv,0,0); return c; } };
  return chart; }
function createSeriesMarkers(series,m){ const s=series._s; s.markers=m||[]; return {setMarkers(x){ s.markers=x||[]; s.api.applyOptions({}); }}; }
return {createChart,createSeriesMarkers,LineStyle,LineType,CrosshairMode,PriceScaleMode,...T,niceTicks};
})();
if(typeof module!=='undefined') module.exports={niceTicks:I101C.niceTicks};
