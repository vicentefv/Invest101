// ================= Gráfico estilo TradingView (versão Invest101) =================
// Motor próprio em chart-engine.js (canvas). Aqui: barra de topo, pesquisa de ativo, ferramentas de desenho, indicadores em painéis,
// comparar, previsão Kronos, eventos, sessões do forex, painel lateral com menu de ícones e modo ecrã grande. Contas puras em tv-core.js.
// Velas: coleção "ohlc" (Yahoo Finance, tools/fetch-ohlc.js), pedida só ao abrir o ativo. Sem velas, usa os fechos diários.
const LC=I101C;
const TFS={m5:{l:'5m',n:'5 minutos',s:300},m15:{l:'15m',n:'15 minutos',s:900},h1:{l:'1h',n:'1 hora',s:3600},d1:{l:'1D',n:'1 dia',s:86400},w1:{l:'1S',n:'1 semana',s:604800}};
const oh={cache:{}},kr={on:store('kr')===true,cache:{}};
st.tf=TFS[store('tf')]?store('tf'):'d1';
const FXS=[{k:'Sydney',tz:'Australia/Sydney',o:7,c:16,col:'--c3',px:['AUDUSD']},{k:'Tóquio',tz:'Asia/Tokyo',o:9,c:18,col:'--s-asia',px:['USDJPY']},{k:'Londres',tz:'Europe/London',o:8,c:17,col:'--s-eu',px:['EURUSD','GBPUSD']},{k:'Nova Iorque',tz:'America/New_York',o:8,c:17,col:'--s-us',px:['EURUSD','USDCAD','USDJPY']}];
const tv={cone:store('tvCone')===true,cf:null,chart:null,main:null,vol:null,prim:null,mk:null,isr:[],csr:[],lev:[],B:null,key:'',ikey:'',ckey:'',kkey:'',
  type:store('tvType')||'candle',inds:store('tvInd')||[{u:1,k:'vol',p:[]},{u:2,k:'ema',p:[20]},{u:3,k:'ema',p:[50]}],
  tool:'cross',cur:store('tvCur')||'cross',magnet:!!store('tvMag'),lock:false,hide:false,draws:store('tvDraw')||{},sel:null,mkd:null,undo:[],redo:[],
  cmp:[],log:false,pct:false,sess:store('sess')!==false,ev:true,big:false,boxes:[],fc:null,last:{}};
const TYPES=[['candle','Velas'],['hollow','Velas ocas'],['bar','Barras'],['heikin','Heikin Ashi'],['line','Linha'],['step','Linha em degraus'],['dots','Linha com marcadores'],['area','Área'],['base','Linha de base'],['cols','Colunas']];
const IND=[
  {k:'vol',n:'Volume',s:'Vol',over:true,p:[],vol:true},
  {k:'sma',n:'Média móvel simples',s:'MM',over:true,p:[['Período',20]]},
  {k:'ema',n:'Média móvel exponencial',s:'MME',over:true,p:[['Período',50]]},
  {k:'bb',n:'Bandas de Bollinger',s:'BB',over:true,p:[['Período',20],['Desvios',2]]},
  {k:'don',n:'Canal de Donchian',s:'DC',over:true,p:[['Período',20]]},
  {k:'vwap',n:'Preço médio ponderado pelo volume',s:'VWAP',over:true,p:[],vol:true,intra:true},
  {k:'rsi',n:'Índice de força relativa',s:'RSI',p:[['Período',14]],lv:[30,70]},
  {k:'macd',n:'MACD',s:'MACD',px:true,p:[['Rápida',12],['Lenta',26],['Sinal',9]],lv:[0]},
  {k:'stoch',n:'Estocástico',s:'Stoch',p:[['%K',14],['Suavizar %K',3],['%D',3]],lv:[20,80]},
  {k:'atr',n:'Amplitude média real',s:'ATR',px:true,p:[['Período',14]]},
  {k:'cci',n:'Índice de canal de mercadorias',s:'CCI',p:[['Período',20]],lv:[-100,100]},
  {k:'wr',n:'Williams %R',s:'%R',p:[['Período',14]],lv:[-80,-20]},
  {k:'adx',n:'Movimento direcional (ADX/DMI)',s:'ADX',p:[['Período',14]],lv:[25]},
  {k:'obv',n:'Volume em equilíbrio',s:'OBV',p:[],vol:true}];
const indDef=k=>IND.find(x=>x.k===k);
const PAL=['--c1','--c2','--c3','--c4','--i-vwap','--s-asia','--ink'];
// ferramentas de desenho: n = pontos a marcar (0 = traço livre). g = grupo da barra lateral.
const TVT={
  cross:{n:'Cruz',g:'cur'},dot:{n:'Ponto',g:'cur'},arrow:{n:'Seta',g:'cur'},eraser:{n:'Borracha',g:'cur'},
  trend:{n:'Linha de tendência',g:'line',np:2,key:'T'},ray:{n:'Raio',g:'line',np:2},ext:{n:'Linha estendida',g:'line',np:2},hline:{n:'Linha horizontal',g:'line',np:1,key:'H'},
  hray:{n:'Raio horizontal',g:'line',np:1,key:'J'},vline:{n:'Linha vertical',g:'line',np:1,key:'V'},xline:{n:'Linha cruzada',g:'line',np:1,key:'C'},chan:{n:'Canal paralelo',g:'line',np:3},
  fib:{n:'Retração de Fibonacci',g:'fib',np:2,key:'F'},fibx:{n:'Extensão de Fibonacci',g:'fib',np:3},
  rect:{n:'Retângulo',g:'shape',np:2},ellipse:{n:'Elipse',g:'shape',np:2},brush:{n:'Pincel',g:'shape',np:0},arrowl:{n:'Seta desenhada',g:'shape',np:2},
  text:{n:'Texto',g:'text',np:1},
  long:{n:'Posição longa',g:'pos',np:1},short:{n:'Posição curta',g:'pos',np:1},measure:{n:'Medir data e preço',g:'pos',np:2}};
const GROUPS=[['cur','Cursores'],['line','Linhas'],['fib','Fibonacci'],['shape','Formas'],['text','Texto'],['pos','Projeção e medição']];
const P='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">';
const ICO={cross:'<path d="M12 4v16M4 12h16"/>',dot:'<circle cx="12" cy="12" r="2.4" fill="currentColor"/>',arrow:'<path d="M6 4l12 8-5.5 1.2L15 19l-2.4 1-2.5-5.6L6 18z"/>',eraser:'<path d="M15 4l5 5-9 9H6l-2-2 11-12z"/><path d="M9 18h11"/>',
  trend:'<path d="M5 19L19 5"/><circle cx="5" cy="19" r="1.6"/><circle cx="19" cy="5" r="1.6"/>',ray:'<path d="M5 19L21 3"/><circle cx="5" cy="19" r="1.6"/><circle cx="12" cy="12" r="1.6"/>',ext:'<path d="M2 22L22 2"/><circle cx="8" cy="16" r="1.6"/><circle cx="16" cy="8" r="1.6"/>',
  hline:'<path d="M2 12h20"/><circle cx="12" cy="12" r="1.6"/>',hray:'<path d="M7 12h15"/><circle cx="7" cy="12" r="1.6"/>',vline:'<path d="M12 2v20"/><circle cx="12" cy="12" r="1.6"/>',xline:'<path d="M12 2v20M2 12h20"/>',
  chan:'<path d="M3 15L15 3M9 21L21 9"/><path d="M6 18L18 6" stroke-dasharray="2 2"/>',fib:'<path d="M3 5h18M3 10h18M3 14h18M3 19h18"/><path d="M5 19L19 5" stroke-dasharray="2 2"/>',fibx:'<path d="M3 4h18M3 9h18M3 14h18"/><path d="M4 20l5-8 4 4 7-10" stroke-dasharray="2 2"/>',
  rect:'<rect x="4" y="6" width="16" height="12" rx="1"/>',ellipse:'<ellipse cx="12" cy="12" rx="9" ry="6"/>',brush:'<path d="M4 18c3 0 3-5 6-5s2 4 5 4 3-9 5-11"/>',arrowl:'<path d="M5 19L19 5M11 5h8v8"/>',
  text:'<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',long:'<path d="M4 4h16v8H4z" fill="currentColor" fill-opacity=".18"/><path d="M4 12h16v8H4z"/><path d="M4 12h16"/>',short:'<path d="M4 4h16v8H4z"/><path d="M4 12h16v8H4z" fill="currentColor" fill-opacity=".18"/><path d="M4 12h16"/>',
  measure:'<path d="M4 20L20 4M4 20h6M4 20v-6"/><path d="M20 4h-6M20 4v6"/>',magnet:'<path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4z"/><path d="M6 8h4M14 8h4"/>',lock:'<rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  undo:'<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',redo:'<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',cam:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  full:'<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',min:'<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>',ind:'<path d="M3 18c3-1 4-9 7-9s3 6 6 6 3-8 5-9"/>',plus:'<path d="M12 5v14M5 12h14"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',search:'<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  kr:'<path d="M2.5 17.5l5-6 4 3"/><path d="M11.5 14.5l3.5-5 3 1.5 3.5-6" stroke-dasharray="1 3.6"/>',candle:'<path d="M8 3v18M16 3v18"/><rect x="5.5" y="7" width="5" height="8" fill="currentColor"/><rect x="13.5" y="9" width="5" height="7"/>',
  hollow:'<path d="M8 3v18M16 3v18"/><rect x="5.5" y="7" width="5" height="8"/><rect x="13.5" y="9" width="5" height="7" fill="currentColor"/>',bar:'<path d="M8 4v16M5 7h3M8 16h3M16 4v16M13 12h3M16 8h3"/>',heikin:'<path d="M8 3v18M16 3v18"/><rect x="5.5" y="5" width="5" height="10" fill="currentColor"/><rect x="13.5" y="8" width="5" height="10" fill="currentColor"/>',
  line:'<path d="M3 17l5-6 4 3 8-9"/>',step:'<path d="M3 18h5v-6h5v-4h4V5h4"/>',dots:'<path d="M3 17l5-6 4 3 8-9"/><circle cx="8" cy="11" r="1.6" fill="currentColor"/><circle cx="12" cy="14" r="1.6" fill="currentColor"/>',
  area:'<path d="M3 17l5-6 4 3 8-9v15H3z" fill="currentColor" fill-opacity=".2"/><path d="M3 17l5-6 4 3 8-9"/>',base:'<path d="M3 12h18" stroke-dasharray="2 2"/><path d="M3 16l5-7 4 5 8-10"/>',cols:'<path d="M5 20v-6M10 20V8M15 20v-9M20 20V5"/>'};
const ic=k=>P+(ICO[k]||'')+'</svg>';
const cssv=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim()||'#888';
const alpha=(c,a)=>{ if(c.startsWith('#')&&c.length===7) return c+Math.round(a*255).toString(16).padStart(2,'0'); return c; };
const lsh=s=>s+tzOff(s*1000,TZ)/1000;  // o eixo do tempo do motor está em UTC: as velas entram na hora de Lisboa
const pxDec=id=>{ const q=st.quotes[id]; if(isY(id)) return 3; if(tvFx(id)&&q?.cls==='Forex') return /JPY/.test(id)?3:5; return qDec(q); };
const fx=id=>st.quotes[id]?.cls==='Forex'&&tvFx(id)&&id!=='DXY';
const fmtP=(v,id=st.asset)=>v==null||!isFinite(v)?'n/d':nf(v,pxDec(id))+(isY(id)?'%':'');

// ---------- dados ----------
function ohLoad(id){ const c=oh.cache[id]; if(!st.db||(c&&(c.loading||Date.now()-c.at<5*60e3))) return; oh.cache[id]={doc:c?.doc||null,known:!!c?.known,at:Date.now(),loading:true};
  const done=doc=>{ oh.cache[id]={doc,known:true,at:Date.now(),loading:false}; if(st.view==='mercados'&&(st.asset===id||tv.cmp.includes(id))) drawChart(!c?.known); };
  st.db.doc('ohlc/'+id).get().then(s=>done(s.exists?s.data():null)).catch(()=>done(c?.doc||null)); }
function krLoad(id){ const c=kr.cache[id]; if(!st.db||(c&&(c.loading||Date.now()-c.at<5*60e3))) return; kr.cache[id]={doc:c?.doc||null,known:!!c?.known,at:Date.now(),loading:true};
  const done=doc=>{ kr.cache[id]={doc,known:true,at:Date.now(),loading:false}; if(st.asset===id&&st.view==='mercados'&&kr.on) drawChart(false); };
  st.db.doc('kronos/'+id).get().then(s=>done(s.exists?s.data():null)).catch(()=>done(c?.doc||null)); }
// velas do ativo no intervalo pedido (ou no mais próximo que houver); sem documento, fechos diários como velas planas
function barsOf(id,tf=st.tf){ const d=oh.cache[id]?.doc,tfs=d?.tf?Object.keys(TFS).filter(k=>Array.isArray(d.tf[k]?.t)&&d.tf[k].t.length>=5):[];
  let b,k; if(tfs.length){ k=tfs.includes(tf)?tf:tfs.includes('d1')?'d1':tfs[0]; b=d.tf[k]; }
  else { const s=daily(id); if(s.length<2) return null; k='d1'; b={t:s.map(p=>dayT(p.d)/1000),c:s.map(p=>p.v)}; b.o=b.c; b.h=b.c; b.l=b.c; }
  const B={id,tf:k,tfs,real:!!tfs.length,step:TFS[k].s,t:[],rt:[],o:[],h:[],l:[],c:[],v:[]};
  for(let i=0;i<b.t.length;i++){ const t=lsh(b.t[i]); if(B.t.length&&t<=B.t.at(-1)) continue; if(![b.o[i],b.h[i],b.l[i],b.c[i]].every(isFinite)) continue;
    B.t.push(t); B.rt.push(b.t[i]); B.o.push(b.o[i]); B.h.push(b.h[i]); B.l.push(b.l[i]); B.c.push(b.c[i]); B.v.push(b.v?.[i]||0); }
  B.hasVol=B.v.some(x=>x>0); return B.t.length>=2?B:null; }

// ---------- motor ----------
function tvTheme(){ const g=cssv('--line'),m=cssv('--muted');
  return {layout:{background:{type:'solid',color:cssv('--surface')},textColor:m,fontFamily:'"Martian Mono",ui-monospace,monospace',fontSize:11,panes:{separatorColor:cssv('--line-2'),separatorHoverColor:alpha(cssv('--accent'),.25),enableResize:true}},
    grid:{vertLines:{color:alpha(g,.6),visible:tv.grid!==false},horzLines:{color:alpha(g,.6),visible:tv.grid!==false}},rightPriceScale:{borderColor:cssv('--line-2')},timeScale:{borderColor:cssv('--line-2')},
    crosshair:{mode:tv.cur==='arrow'?LC.CrosshairMode.Hidden:tv.magnet?LC.CrosshairMode.MagnetOHLC:LC.CrosshairMode.Normal,
      vertLine:{color:m,labelBackgroundColor:cssv('--ink'),visible:tv.cur==='cross',style:LC.LineStyle.Dashed},horzLine:{color:m,labelBackgroundColor:cssv('--ink'),visible:tv.cur==='cross',style:LC.LineStyle.Dashed}}}; }
const fTvDay=new Intl.DateTimeFormat('pt-PT',{weekday:'short',day:'2-digit',month:'short',year:'2-digit',timeZone:'UTC'}),fHm=new Intl.DateTimeFormat('pt-PT',{hour:'2-digit',minute:'2-digit',timeZone:'UTC'});
const tLab=t=>fTvDay.format(t*1000)+(tv.B&&tv.B.step<86400?' '+fHm.format(t*1000):'');
function tvInit(){ const el=$('tvChart');
  tv.chart=LC.createChart(el,{autoSize:true,...tvTheme(),localization:{locale:'pt-PT',timeFormatter:tLab},timeScale:{rightOffset:8,barSpacing:8,timeVisible:true,secondsVisible:false,borderColor:cssv('--line-2')},kineticScroll:{mouse:true,touch:true}});
  tv.chart.subscribeCrosshairMove(p=>legend(p.logical));
  tv.chart.timeScale().subscribeVisibleLogicalRangeChange(()=>{ placeLegends(); });
  new ResizeObserver(()=>placeLegends()).observe(el);
  drawUi(); }
function mkMain(){ const up=cssv('--up'),dn=cssv('--down'),t=tv.type,id=st.asset,dec=pxDec(id),pf={type:'price',precision:dec,minMove:Math.pow(10,-dec)};
  if(tv.main){ tv.main.detachPrimitive(tv.prim); tv.chart.removeSeries(tv.main); }
  const ink=cssv('--accent'),S=LC;
  const o=t==='candle'||t==='heikin'?[S.CandlestickSeries,{upColor:up,downColor:dn,borderVisible:false,wickUpColor:up,wickDownColor:dn}]
    :t==='hollow'?[S.CandlestickSeries,{upColor:'rgba(0,0,0,0)',downColor:dn,borderUpColor:up,borderDownColor:dn,wickUpColor:up,wickDownColor:dn}]
    :t==='bar'?[S.BarSeries,{upColor:up,downColor:dn,thinBars:false}]
    :t==='area'?[S.AreaSeries,{lineColor:ink,topColor:alpha(ink,.28),bottomColor:alpha(ink,0),lineWidth:2}]
    :t==='base'?[S.BaselineSeries,{topLineColor:up,bottomLineColor:dn,topFillColor1:alpha(up,.25),topFillColor2:alpha(up,.02),bottomFillColor1:alpha(dn,.02),bottomFillColor2:alpha(dn,.25)}]
    :t==='cols'?[S.HistogramSeries,{color:ink}]
    :[S.LineSeries,{color:ink,lineWidth:2,lineType:t==='step'?S.LineType.WithSteps:S.LineType.Simple,pointMarkersVisible:t==='dots',pointMarkersRadius:2.5}];
  tv.main=tv.chart.addSeries(o[0],{...o[1],priceFormat:pf,priceLineColor:cssv('--muted'),priceLineStyle:LC.LineStyle.Dotted,countdown:cdText},0);
  if(!tv.prim) tv.prim=new TvPrim(); tv.main.attachPrimitive(tv.prim); tv.mk=LC.createSeriesMarkers(tv.main,[]); }
function mainData(B){ const t=tv.type,up=cssv('--up'),dn=cssv('--down');
  if(t==='candle'||t==='hollow'||t==='bar'||t==='heikin'){ const H=t==='heikin'?tvHeikin(B.o,B.h,B.l,B.c):B; return B.t.map((x,i)=>({time:x,open:H.o[i],high:H.h[i],low:H.l[i],close:H.c[i]})); }
  if(t==='cols') return B.t.map((x,i)=>({time:x,value:B.c[i],color:alpha(B.c[i]>=(B.c[i-1]??B.o[i])?up:dn,.8)}));
  return B.t.map((x,i)=>({time:x,value:B.c[i]})); }

function drawChart(animate){ if(!$('tvChart')) return; if(!tv.chart) tvInit(); const id=st.asset; ohLoad(id); if(kr.on) krLoad(id); tv.cmp.forEach(ohLoad);
  tv.chart.applyOptions(tvTheme());
  const B=barsOf(id); tv.B=B; if(!B){ $('tvEmpty').hidden=false; return; } $('tvEmpty').hidden=true;
  // key muda quando é preciso refazer a série; tail só quando a última vela mexe (tempo real): aí a vela desliza para o valor novo
  const key=[id,B.tf,B.t.length,B.t[0],B.t.at(-1),B.real,tv.type,cssv('--surface')].join('|'),tail=[B.o.at(-1),B.c.at(-1),B.h.at(-1),B.l.at(-1)].join('|'),fresh=!tv.key.startsWith(id+'|'+B.tf+'|')||!tv.key.endsWith('|'+B.real+'|'+tv.type+'|'+cssv('--surface'));
  if(key===tv.key&&tail!==tv.tail&&tv.main) liveLast(B); tv.tail=tail;
  if(key!==tv.key){ const r=tv.key.startsWith(id+'|'+B.tf+'|')?tv.chart.timeScale().getVisibleLogicalRange():null; mkMain(); const md=mainData(B); tv.main.setData(md); tv.lastD=md.at(-1); tv.key=key;
    tv.boxes=sessBoxes(B); if(r){ const add=B.t.length-(tv.n||B.t.length); if(add>0&&r.to>=tv.n-1){ r.from+=add; r.to+=add; } tv.chart.timeScale().setVisibleLogicalRange(r); } else tv.chart.timeScale().setVisibleLogicalRange({from:B.t.length-Math.min(B.t.length,nVis()),to:B.t.length+6});
    tv.ikey=tv.ckey=tv.kkey=''; tv.n=B.t.length; if(fresh){ tv.sel=null; tv.mkd=null; } if(fresh&&!reduced()) $('tvChart').animate([{opacity:.25,filter:'blur(2px)'},{opacity:1,filter:'none'}],{duration:animate?380:220,easing:'cubic-bezier(.23,1,.32,1)'}); }
  tv.chart.priceScale('right').applyOptions({mode:tv.cmp.length||tv.pct?LC.PriceScaleMode.Percentage:tv.log?LC.PriceScaleMode.Logarithmic:LC.PriceScaleMode.Normal});
  const tl=$('tvl'); if(tl){ const t=Math.round(tl.getBoundingClientRect().top+scrollY); if(t>0&&t!==tv.top){ tv.top=t; document.documentElement.style.setProperty('--tvTop',t+'px'); } }
  renderInds(B); renderCmp(B); renderCone(B); renderKr(B); renderEvents(B); tv.prim.ru?.(); drawUi(); legend(null); placeLegends(); }

// velas à vista ao abrir: ~7 px por vela, entre 40 e 160
const nVis=()=>Math.max(40,Math.min(160,Math.round(($('tvChart')?.clientWidth||900)/7)));

// a última vela desliza para o valor novo em ~300 ms (o preço chega a cada 3 s pelo live.js)
function liveLast(B){ const d=mainData(B).at(-1),p=tv.lastD,k=d.close!=null?'close':'value'; tv.lastD=d; cancelAnimationFrame(tv.lraf);
  if(!p||p.time!==d.time||reduced()){ tv.main.update(d); return; } const a=p[k],b=d[k],t0=performance.now();
  const step=n=>{ const e=Math.min(1,(n-t0)/300),q=1-Math.pow(1-e,3),v=a+(b-a)*q,x={...d,[k]:v}; if(k==='close'){ x.high=Math.max(d.high,v); x.low=Math.min(d.low,v); } tv.main.update(x); if(e<1) tv.lraf=requestAnimationFrame(step); };
  tv.lraf=requestAnimationFrame(step); }
// tempo até a vela fechar, por baixo do preço no eixo (como na TradingView): velas intradiárias; 1D nos câmbios (17:00 de Nova Iorque) e na cripto (00:00 UTC)
function cdText(){ const B=tv.B; if(!B?.real) return null; const now=Date.now()/1000,id=st.asset,q=st.quotes[id],s=TFS[B.tf].s; let end=null;
  if(q?.cls==='Forex'&&!tvFxOpen(Date.now())) return null;
  if(s<86400) end=B.rt.at(-1)+s;
  else if(B.tf==='d1'&&q?.cls==='Forex'){ const p=tzParts(Date.now(),'America/New_York'); end=zoned(p.year,p.month,p.day,17,0,'America/New_York')/1000; if(end<=now) end=zoned(p.year,p.month,p.day+1,17,0,'America/New_York')/1000; }
  else if(B.tf==='d1'&&q?.cls==='Cripto') end=(Math.floor(now/86400)+1)*86400;
  if(end==null) return null; const r=Math.round(end-now); if(r<=0||(s<86400&&r>s)) return null;
  const h=Math.floor(r/3600),m=Math.floor(r%3600/60),x=r%60,z=n=>String(n).padStart(2,'0'); return (h?h+':'+z(m):z(m))+':'+z(x); }

// ---------- indicadores ----------
function indLines(I,B){ const d=indDef(I.k),p=I.p.length?I.p:d.p.map(x=>x[1]),c=I.c||'--c'+(1+(I.u%4)),{o,h,l,c:cl,v,t}=B,L=(name,vals,col,extra)=>({name,vals,col,...extra});
  switch(I.k){
    case 'vol': return [L('Volume',v,'--muted',{hist:true,vol:true})];
    case 'sma': return [L('MM',tvSma(cl,p[0]),c)];
    case 'ema': return [L('MME',tvEma(cl,p[0]),c)];
    case 'bb': { const r=tvBB(cl,p[0],p[1]); return [L('Sup.',r.up,'--i-bb'),L('Média',r.mid,'--i-bb',{dash:true}),L('Inf.',r.lo,'--i-bb')]; }
    case 'don': { const r=tvDon(h,l,p[0]); return [L('Sup.',r.up,'--i-don'),L('Meio',r.mid,'--i-don',{dash:true}),L('Inf.',r.lo,'--i-don')]; }
    case 'vwap': return [L('VWAP',tvVwap(B.rt,h,l,cl,v,x=>fISO.format(x*1000)),'--i-vwap')];
    case 'rsi': return [L('RSI',tvRsi(cl,p[0]),'--s-asia')];
    case 'macd': { const r=tvMacd(cl,p[0],p[1],p[2]); return [L('Hist.',r.hist,'--muted',{hist:true,sign:true}),L('MACD',r.macd,'--c2'),L('Sinal',r.sig,'--c1')]; }
    case 'stoch': { const r=tvStoch(h,l,cl,p[0],p[1],p[2]); return [L('%K',r.k,'--c2'),L('%D',r.d,'--c1')]; }
    case 'atr': return [L('ATR',tvAtr(h,l,cl,p[0]),'--c1')];
    case 'cci': return [L('CCI',tvCci(h,l,cl,p[0]),'--c4')];
    case 'wr': return [L('%R',tvWillR(h,l,cl,p[0]),'--s-asia')];
    case 'adx': { const r=tvAdx(h,l,cl,p[0]); return [L('ADX',r.adx,'--ink'),L('+DI',r.pdi,'--up'),L('−DI',r.mdi,'--down')]; }
    case 'obv': return [L('OBV',tvObv(cl,v),'--c2')]; } return []; }
const indOk=(I,B)=>{ const d=indDef(I.k); return d&&(!d.vol||B.hasVol)&&(!d.intra||B.step<86400); };
const indName=I=>{ const d=indDef(I.k),p=I.p.length?I.p:d.p.map(x=>x[1]); return d.s+(p.length?' '+p.join(' '):''); };
function renderInds(B){ const key=tv.key+tv.tail+JSON.stringify(tv.inds)+cssv('--surface'); if(key===tv.ikey) return; tv.ikey=key;
  tv.isr.forEach(s=>{ try{ tv.chart.removeSeries(s.s); }catch(e){} }); tv.isr=[];
  let pane=0; const up=cssv('--up'),dn=cssv('--down');
  for(const I of tv.inds){ if(!indOk(I,B)) continue; const d=indDef(I.k),pi=d.over?0:++pane;
    indLines(I,B).forEach((ln,j)=>{ const col=cssv(ln.col),vis=!I.hid;
      const s=ln.hist?tv.chart.addSeries(LC.HistogramSeries,{color:alpha(col,.5),priceScaleId:ln.vol?'vol':undefined,priceFormat:ln.vol?{type:'volume'}:{type:'price',precision:pxDec(st.asset),minMove:Math.pow(10,-pxDec(st.asset))},lastValueVisible:!ln.vol,priceLineVisible:false,visible:vis},pi)
        :tv.chart.addSeries(LC.LineSeries,{color:col,lineWidth:ln.dash?1:1.6,lineStyle:ln.dash?LC.LineStyle.Dashed:LC.LineStyle.Solid,priceLineVisible:false,lastValueVisible:vis,crosshairMarkerVisible:false,visible:vis,priceFormat:d.over||d.px?{type:'price',precision:pxDec(st.asset),minMove:Math.pow(10,-pxDec(st.asset))}:{type:'price',precision:2,minMove:.01}},pi);
      if(ln.vol) s.priceScale().applyOptions({scaleMargins:{top:.82,bottom:0}});
      s.setData(B.t.map((t,i)=>ln.vals[i]==null?{time:t}:ln.hist?{time:t,value:ln.vals[i],color:alpha(ln.vol?(B.c[i]>=B.o[i]?up:dn):(ln.vals[i]>=0?up:dn),ln.vol?.35:.6)}:{time:t,value:ln.vals[i]}));
      if(j===0) (d.lv||[]).forEach(v=>s.createPriceLine({price:v,color:cssv('--line-2'),lineStyle:LC.LineStyle.Dashed,lineWidth:1,axisLabelVisible:false}));
      tv.isr.push({s,I,ln,pane:pi}); }); }
  const ps=tv.chart.panes(); for(let i=ps.length-1;i>0;i--) if(!ps[i].getSeries().length) tv.chart.removePane(i);
  tv.chart.panes().forEach((p,i)=>p.setStretchFactor(i?1:4)); }

// ---------- comparar ----------
function renderCmp(B){ const key=tv.key+tv.cmp.join(',')+tv.cmp.map(id=>oh.cache[id]?.known).join(); if(key===tv.ckey) return; tv.ckey=key;
  tv.csr.forEach(s=>tv.chart.removeSeries(s.s)); tv.csr=[];
  tv.cmp.forEach((id,i)=>{ const C=barsOf(id,B.tf); if(!C||C.tf!==B.tf) return; const s=tv.chart.addSeries(LC.LineSeries,{color:cssv('--c'+(i+1)),lineWidth:1.6,priceLineVisible:false,title:nameOf(id)},0);
    const has=new Set(B.t); s.setData(C.t.map((t,j)=>({time:t,value:C.c[j]})).filter(p=>has.has(p.time))); tv.csr.push({s,id}); }); }  // só nas horas das velas do ativo, para os desenhos não se desalinharem

// ---------- previsões para a direita: faixa provável (volatilidade, ao vivo) e Kronos (modelo, calculado no PC) ----------
// número de velas futuras por intervalo (o mesmo que o Kronos usa)
const HOR={m5:36,m15:32,h1:24,d1:20,w1:12};
function renderCone(B){ tv.cf=null; if(!tv.cone||!B.real) return; const st_=B.step,t0=B.t.at(-1); tv.cf=tvCone(B.c,HOR[B.tf]||24,100).map((p,k)=>({...p,t:t0+k*st_}));
  if(tv.coneShow){ tv.coneShow=false; showAhead(B,tv.cf.length); } }
// desliza o gráfico para mostrar n velas para a direita da última
function showAhead(B,n){ const r=ts_().getVisibleLogicalRange(),end=B.t.length+n+Math.ceil(130/ts_().options().barSpacing); /* + espaço para os valores na ponta */ if(r&&end>r.to) tween({from:r.from+(end-r.to),to:end}); }
function renderKr(B){ const d=kr.cache[st.asset]?.doc,f=kr.on?d?.tf?.[B.tf]:null,key=tv.key+kr.on+(f?f.t.length+':'+f.t[0]:''); if(key===tv.kkey) return; tv.kkey=key;
  tv.fc=null;
  if(!f||!Array.isArray(f.t)||!['c','p10','p90'].every(k=>Array.isArray(f[k])&&f[k].length===f.t.length)) return;
  const last=B.t.at(-1),pts=f.t.map((t,i)=>({t:lsh(t),c:f.c[i],a:f.p10[i],b:f.p90[i],a2:f.p25?.[i],b2:f.p75?.[i]})).filter(p=>p.t>last); if(!pts.length) return;
  pts.unshift({t:last,c:B.c.at(-1),a:B.c.at(-1),b:B.c.at(-1),a2:B.c.at(-1),b2:B.c.at(-1)}); tv.fc=pts;
  // ao ligar a previsão, o gráfico desliza para a mostrar inteira
  if(tv.krShow){ tv.krShow=false; showAhead(B,pts.length); } }

// ---------- eventos de alto impacto do calendário ----------
function renderEvents(B){ if(!tv.mk) return; const label=nameOf(st.asset),out=[],idx={};
  if(tv.ev&&B.step<=86400) st.items.filter(it=>it.imp>=3&&it.ts<=Date.now()).forEach(it=>{ const ef=effects(it).list.find(z=>z.l===label); if(!ef) return; const ts=lsh(it.ts/1000),i=Math.floor(tvIdx(B.t,ts,B.step)); if(i<0||i>=B.t.length) return;
    const dd=direction(it),col=it.a==null?cssv('--flat'):dd&&dd.d?cssv(ef.v*dd.d>0?'--up':'--down'):cssv('--flat'); (idx[i] ||= []).push(it.cur+' · '+it.n); if(idx[i].length>1) return; out.push({time:B.t[i],position:'belowBar',shape:'circle',color:col,size:.8}); });
  tv.evAt=idx; tv.mk.setMarkers(out.sort((a,b)=>a.time-b.time)); }

// ---------- sessões do forex no gráfico (caixas de máximo e mínimo de cada sessão, só nas velas intradiárias) ----------
function sessBoxes(B){ if(B.step>=86400) return []; const out=[];
  FXS.forEach((s,k)=>{ let cur=null; for(let i=0;i<B.t.length;i++){ const on=tvSessAt(s,B.rt[i]*1000);
    if(on){ if(!cur) cur={k,i0:i,i1:i,hi:B.h[i],lo:B.l[i]}; else { cur.i1=i; cur.hi=Math.max(cur.hi,B.h[i]); cur.lo=Math.min(cur.lo,B.l[i]); } } else if(cur){ out.push(cur); cur=null; } } if(cur) out.push(cur); });
  return out; }

// ---------- desenhos ----------
const drawsOf=()=>tv.draws[st.asset] ||= [];
const saveDraws=()=>store('tvDraw',tv.draws);
function snapUndo(){ tv.undo.push({id:st.asset,d:JSON.stringify(drawsOf())}); if(tv.undo.length>80) tv.undo.shift(); tv.redo=[]; }
function undoRedo(r){ const a=r?tv.redo:tv.undo,b=r?tv.undo:tv.redo,x=a.pop(); if(!x) return; b.push({id:x.id,d:JSON.stringify(tv.draws[x.id]||[])}); tv.draws[x.id]=JSON.parse(x.d); tv.sel=null; saveDraws(); tv.prim.ru?.(); drawUi(); }
const ts_=()=>tv.chart.timeScale();
const X=t=>ts_().logicalToCoordinate(tvIdx(tv.B.t,t,tv.B.step));
const Y=v=>tv.main.priceToCoordinate(v);
function at(x,y,snap){ const lg=ts_().coordinateToLogical(x); if(lg==null) return null; let v=tv.main.coordinateToPrice(y),t=tvTime(tv.B.t,lg,tv.B.step);
  if(snap){ const B=tv.B,i=Math.round(lg); if(i>=0&&i<B.t.length){ t=B.t[i]; v=[B.o[i],B.h[i],B.l[i],B.c[i]].reduce((a,b)=>Math.abs(Y(b)-y)<Math.abs(Y(a)-y)?b:a); } }
  return v==null?null:{t,v}; }
// pontos de cada desenho no ecrã (null se o desenho não pertence a este ecrã)
const pts=d=>d.p.map(p=>({x:X(p.t),y:p.v==null?null:Y(p.v)}));
function geo(d){ const q=pts(d),W=tv.W,H=tv.H; return {q,W,H}; }
const FC=k=>cssv(k||'--c2');
// limites de cada traço para o teste de clique: lista de segmentos [ax,ay,bx,by,ext] e retângulos
function shapes(d){ const {q,W,H}=geo(d),[a,b,c]=q,S=[],R=[]; if(!a||a.x==null) return {S,R};
  const line=(p,r,e)=>S.push([p.x,p.y,r.x,r.y,e]);
  switch(d.k){
    case 'trend': case 'arrowl': case 'measure': line(a,b); if(d.k==='measure') R.push([a.x,a.y,b.x,b.y]); break;
    case 'ray': line(a,b,[0,1]); break; case 'ext': line(a,b,[1,1]); break;
    case 'hline': S.push([0,a.y,W,a.y]); break; case 'hray': S.push([a.x,a.y,W,a.y]); break; case 'vline': S.push([a.x,0,a.x,H]); break;
    case 'xline': S.push([0,a.y,W,a.y],[a.x,0,a.x,H]); break;
    case 'chan': { const dy=c.y-(a.y+(b.y-a.y)*((c.x-a.x)/((b.x-a.x)||1))); line(a,b); S.push([a.x,a.y+dy,b.x,b.y+dy]); R.push([a.x,a.y,b.x,b.y+dy]); break; }
    case 'fib': fibLv(d).forEach(l=>S.push([Math.min(a.x,b.x),l.y,Math.max(a.x,b.x),l.y])); line(a,b); break;
    case 'fibx': line(a,b); line(b,c); fibLv(d).forEach(l=>S.push([c.x,l.y,c.x+Math.abs(b.x-a.x),l.y])); break;
    case 'rect': case 'ellipse': R.push([a.x,a.y,b.x,b.y]); break;
    case 'brush': for(let i=1;i<q.length;i++) line(q[i-1],q[i]); break;
    case 'text': R.push([a.x-4,a.y-16,a.x+Math.max(30,(d.text||'').length*7.2),a.y+4]); break;
    case 'long': case 'short': R.push([a.x,b.y,b.x,c.y]); break; }
  return {S,R}; }
function hitDraw(x,y){ if(tv.hide) return null; const L=drawsOf(); for(let i=L.length-1;i>=0;i--){ const {S,R}=shapes(L[i]);
  if(S.some(s=>tvSegDist(x,y,s[0],s[1],s[2],s[3],s[4])<6)||R.some(r=>x>=Math.min(r[0],r[2])-3&&x<=Math.max(r[0],r[2])+3&&y>=Math.min(r[1],r[3])-3&&y<=Math.max(r[1],r[3])+3)) return L[i]; } return null; }
function handles(d){ const q=pts(d); if(d.k==='hline') return [{x:tv.W/2,y:q[0].y,i:0}]; if(d.k==='brush') return []; return q.map((p,i)=>({...p,i})); }
function fibLv(d){ const [a,b,c]=d.p; if(d.k==='fib') return TV_FIB.map(l=>({l,v:b.v+(a.v-b.v)*l,y:Y(b.v+(a.v-b.v)*l)})); return TV_FIBX.map(l=>({l,v:c.v+(b.v-a.v)*l,y:Y(c.v+(b.v-a.v)*l)})); }
const pctTxt=(a,b)=>(b>=a?'+':'')+nf((b/a-1)*100,2)+'%';
const pipTxt=(a,b)=>fx(st.asset)?' · '+nf(tvPips(st.asset,b-a),1)+' pips':'';

class TvPrim{
  attached(p){ this.ru=p.requestUpdate; }
  detached(){}
  updateAllViews(){}
  autoscaleRange(){ const P=[...(tv.cf||[]),...(tv.fc||[])]; if(!P.length) return null; return {min:Math.min(...P.map(p=>p.a)),max:Math.max(...P.map(p=>p.b))}; }
  paneViews(){ return [{zOrder:()=>'top',renderer:()=>({drawBackground:t=>t.useMediaCoordinateSpace(({context:x,mediaSize:m})=>bgDraw(x,m)),draw:t=>t.useMediaCoordinateSpace(({context:x,mediaSize:m})=>fgDraw(x,m))})}]; }
  priceAxisViews(){ if(!tv.B||tv.hide) return []; return drawsOf().filter(d=>['hline','hray','xline'].includes(d.k)||d===tv.sel).flatMap(d=>(d.k==='brush'?[]:d.p).filter(p=>p.v!=null).slice(0,d===tv.sel?3:1).map(p=>({coordinate:()=>Y(p.v),text:()=>fmtP(p.v),textColor:()=>cssv('--surface'),backColor:()=>FC(d.c),visible:()=>true}))); }
  timeAxisViews(){ if(!tv.B||tv.hide||!tv.sel||tv.sel.k==='brush') return []; return tv.sel.p.slice(0,2).map(p=>({coordinate:()=>X(p.t),text:()=>tLab(Math.round(p.t)),textColor:()=>cssv('--surface'),backColor:()=>FC(tv.sel.c),visible:()=>true})); }
}
function bgDraw(x,m){ tv.W=m.width; tv.H=m.height; if(!tv.B) return;
  if(tv.sess&&tv.boxes.length){ const half=ts_().options().barSpacing/2; x.font='600 9.5px "Hanken Grotesk",sans-serif';
    tv.boxes.forEach(b=>{ const a=ts_().logicalToCoordinate(b.i0)-half,e=ts_().logicalToCoordinate(b.i1)+half,y0=Y(b.hi),y1=Y(b.lo); if(e<0||a>m.width||y0==null) return; const col=cssv(FXS[b.k].col);
      x.fillStyle=alpha(col,.07); x.fillRect(a,y0,e-a,y1-y0); x.strokeStyle=alpha(col,.45); x.lineWidth=1; x.setLineDash([3,3]); x.strokeRect(a+.5,y0+.5,e-a-1,y1-y0-1); x.setLineDash([]);
      if(e-a>46){ x.fillStyle=col; x.fillText(FXS[b.k].k,a+4,y0-4); } }); }
  if(tv.cf) fan(x,tv.cf,'--c4',m); if(tv.fc) fan(x,tv.fc,'--accent',m); }
function fan(x,P,cv,m){ const col=cssv(cv),pts=k=>P.map(p=>[X(p.t),Y(p[k])]);
  const poly=(k1,k2,a)=>{ const A=pts(k1),Z=pts(k2); x.beginPath(); A.forEach(([px,py],i)=>i?x.lineTo(px,py):x.moveTo(px,py)); for(let i=Z.length-1;i>=0;i--) x.lineTo(Z[i][0],Z[i][1]); x.closePath(); x.fillStyle=alpha(col,a); x.fill(); };
  const line=(k,w,d,a)=>{ x.beginPath(); pts(k).forEach(([px,py],i)=>i?x.lineTo(px,py):x.moveTo(px,py)); x.strokeStyle=alpha(col,a); x.lineWidth=w; x.setLineDash(d); x.stroke(); x.setLineDash([]); };
  poly('a','b',.08); if(P[1]?.a2!=null){ poly('a2','b2',.14); line('a2',1,[2,3],.55); line('b2',1,[2,3],.55); } line('a',1,[],.7); line('b',1,[],.7); line('c',1.6,[5,4],.95);
  // valores na ponta: 80% em cima e em baixo, 50% por dentro
  const L=P.at(-1),ex=X(L.t)+6; x.font='500 10.5px "Martian Mono",monospace'; x.textBaseline='middle';
  [['b','80%'],['b2','50%'],['a2','50%'],['a','80%']].forEach(([k,s])=>{ if(L[k]==null) return; const y=Y(L[k]),t=fmtP(L[k])+' · '+s,w=x.measureText(t).width+10,lx=Math.min(ex,m.width-w-4);
    x.fillStyle=alpha(cssv('--surface'),.9); x.fillRect(lx,y-8,w,16); x.fillStyle=col; x.fillText(t,lx+5,y); }); }
function fgDraw(x,m){ if(!tv.B||tv.hide) return; const L=drawsOf().concat(tv.mkd&&!drawsOf().includes(tv.mkd.d)?[tv.mkd.d]:[]);
  x.lineCap='round'; x.lineJoin='round'; x.font='500 11px "Martian Mono",monospace';
  for(const d of L){ const {q}=geo(d),[a,b,c]=q,col=FC(d.c),w=d.w||1.6; if(!a||a.x==null||a.y==null&&d.k!=='vline') continue; x.strokeStyle=col; x.fillStyle=col; x.lineWidth=w;
    const seg=(p,r,e)=>{ let [ax,ay,bx,by]=[p.x,p.y,r.x,r.y]; const dx=bx-ax,dy=by-ay,k=1e4; if(e?.[0]){ ax-=dx*k; ay-=dy*k; } if(e?.[1]){ bx+=dx*k; by+=dy*k; } x.beginPath(); x.moveTo(ax,ay); x.lineTo(bx,by); x.stroke(); };
    const lab=(s,px,py,bg)=>{ const tw=x.measureText(s).width+12; x.fillStyle=bg||col; x.beginPath(); x.roundRect(px-tw/2,py-10,tw,20,3); x.fill(); x.fillStyle=cssv('--surface'); x.textAlign='center'; x.textBaseline='middle'; x.fillText(s,px,py+.5); x.textAlign='left'; x.textBaseline='alphabetic'; };
    switch(d.k){
      case 'trend': seg(a,b); break; case 'ray': seg(a,b,[0,1]); break; case 'ext': seg(a,b,[1,1]); break;
      case 'arrowl': { seg(a,b); const an=Math.atan2(b.y-a.y,b.x-a.x); x.beginPath(); x.moveTo(b.x,b.y); x.lineTo(b.x-12*Math.cos(an-.45),b.y-12*Math.sin(an-.45)); x.lineTo(b.x-12*Math.cos(an+.45),b.y-12*Math.sin(an+.45)); x.closePath(); x.fill(); break; }
      case 'hline': x.beginPath(); x.moveTo(0,a.y); x.lineTo(m.width,a.y); x.stroke(); break;
      case 'hray': x.beginPath(); x.moveTo(a.x,a.y); x.lineTo(m.width,a.y); x.stroke(); break;
      case 'vline': x.beginPath(); x.moveTo(a.x,0); x.lineTo(a.x,m.height); x.stroke(); break;
      case 'xline': x.beginPath(); x.moveTo(0,a.y); x.lineTo(m.width,a.y); x.moveTo(a.x,0); x.lineTo(a.x,m.height); x.stroke(); break;
      case 'chan': { const dy=c.y-(a.y+(b.y-a.y)*((c.x-a.x)/((b.x-a.x)||1))); x.fillStyle=alpha(col,.1); x.beginPath(); x.moveTo(a.x,a.y); x.lineTo(b.x,b.y); x.lineTo(b.x,b.y+dy); x.lineTo(a.x,a.y+dy); x.closePath(); x.fill();
        seg(a,b); seg({x:a.x,y:a.y+dy},{x:b.x,y:b.y+dy}); x.setLineDash([4,4]); x.lineWidth=1; seg({x:a.x,y:a.y+dy/2},{x:b.x,y:b.y+dy/2}); x.setLineDash([]); break; }
      case 'fib': case 'fibx': { const lv=fibLv(d),x0=d.k==='fib'?Math.min(a.x,b.x):c.x,x1=d.k==='fib'?Math.max(a.x,b.x):c.x+Math.abs(b.x-a.x),cols=['--muted','--c1','--c4','--c3','--up','--c2','--muted'];
        lv.forEach((l,i)=>{ const lc=cssv(cols[i%cols.length]); if(i) { x.fillStyle=alpha(lc,.08); x.fillRect(x0,lv[i-1].y,x1-x0,l.y-lv[i-1].y); } x.strokeStyle=lc; x.lineWidth=1; x.beginPath(); x.moveTo(x0,l.y); x.lineTo(x1,l.y); x.stroke(); x.fillStyle=lc; x.fillText(nf(l.l,3)+' ('+fmtP(l.v)+')',x0+4,l.y-4); });
        x.strokeStyle=alpha(col,.6); x.setLineDash([4,4]); seg(a,b); if(c) seg(b,c); x.setLineDash([]); break; }
      case 'rect': x.fillStyle=alpha(col,.12); x.fillRect(a.x,a.y,b.x-a.x,b.y-a.y); x.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y); break;
      case 'ellipse': x.fillStyle=alpha(col,.12); x.beginPath(); x.ellipse((a.x+b.x)/2,(a.y+b.y)/2,Math.abs(b.x-a.x)/2,Math.abs(b.y-a.y)/2,0,0,7); x.fill(); x.stroke(); break;
      case 'brush': x.beginPath(); q.forEach((p,i)=>i?x.lineTo(p.x,p.y):x.moveTo(p.x,p.y)); x.stroke(); break;
      case 'text': x.font='600 13px "Hanken Grotesk",sans-serif'; x.fillText(d.text||'Texto',a.x,a.y); x.font='500 11px "Martian Mono",monospace'; break;
      case 'measure': { const P0=d.p[0],P1=d.p[1],upc=P1.v>=P0.v,cc=cssv(upc?'--c2':'--down'); x.fillStyle=alpha(cc,.14); x.fillRect(a.x,a.y,b.x-a.x,b.y-a.y); x.strokeStyle=cc; x.lineWidth=1;
        x.beginPath(); x.moveTo((a.x+b.x)/2,a.y); x.lineTo((a.x+b.x)/2,b.y); x.moveTo(a.x,(a.y+b.y)/2); x.lineTo(b.x,(a.y+b.y)/2); x.stroke();
        const nb=Math.round(tvIdx(tv.B.t,P1.t,tv.B.step)-tvIdx(tv.B.t,P0.t,tv.B.step)); lab(fmtP(P1.v-P0.v).replace('%','')+' ('+pctTxt(P0.v,P1.v)+')'+pipTxt(P0.v,P1.v)+' · '+nb+' velas',(a.x+b.x)/2,b.y+(upc?-16:16),cc); break; }
      case 'long': case 'short': { const [E,T,S]=d.p,upc=cssv('--up'),dnc=cssv('--down'); x.fillStyle=alpha(upc,.16); x.fillRect(a.x,a.y,b.x-a.x,b.y-a.y); x.fillStyle=alpha(dnc,.16); x.fillRect(a.x,a.y,b.x-a.x,c.y-a.y);
        x.strokeStyle=cssv('--muted'); x.lineWidth=1; x.beginPath(); x.moveTo(a.x,a.y); x.lineTo(b.x,a.y); x.stroke(); const mid=(a.x+b.x)/2,rr=Math.abs(T.v-E.v)/(Math.abs(S.v-E.v)||1);
        lab('Alvo '+fmtP(T.v)+' ('+pctTxt(E.v,T.v)+pipTxt(E.v,T.v)+')',mid,b.y+(b.y<a.y?-12:12),upc); lab('Stop '+fmtP(S.v)+' ('+pctTxt(E.v,S.v)+pipTxt(E.v,S.v)+')',mid,c.y+(c.y>a.y?12:-12),dnc);
        lab((d.k==='long'?'Longa':'Curta')+' · R:R '+nf(rr,2),mid,a.y,cssv('--ink')); break; } }
    if(d===tv.sel||tv.mkd?.d===d) handles(d).forEach(h=>{ if(h.x==null||h.y==null) return; x.beginPath(); x.arc(h.x,h.y,4.5,0,7); x.fillStyle=cssv('--surface'); x.fill(); x.lineWidth=1.6; x.strokeStyle=col; x.stroke(); }); } }

// ---------- interação com o rato e o toque ----------
let drag=null;
const stageXY=e=>{ const r=$('tvChart').getBoundingClientRect(); return [e.clientX-r.left,e.clientY-r.top]; };
const inPane0=y=>{ const p=tv.chart.panes()[0]; return y>=0&&y<=(p?.getHeight()??1e9); };
function scrollOn(on){ tv.chart.applyOptions({handleScroll:on,handleScale:on}); }
function finishMk(){ const d=tv.mkd.d; tv.mkd=null; if(!drawsOf().includes(d)){ snapUndo(); drawsOf().push(d); } tv.sel=d; saveDraws(); if(!tv.stay) setTool(tv.cur); scrollOn(true); tv.prim.ru(); drawUi(); }
function newDraw(k,pt){ const d={id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),k,c:k==='long'||k==='short'||k==='measure'?null:tv.color||'--c2',p:[]};
  if(k==='long'||k==='short'){ const s=tv.B.step*24,dv=pt.v*(fx(st.asset)?.004:.02),sg=k==='long'?1:-1; d.p=[{...pt},{t:pt.t+s,v:pt.v+sg*dv},{t:pt.t+s,v:pt.v-sg*dv/2}]; }
  else d.p=Array.from({length:Math.max(1,TVT[k].np||1)},()=>({...pt})); return d; }
function onDown(e){ if(!tv.B||e.button>0) return; const [x,y]=stageXY(e); if(!inPane0(y)) return; const snap=tv.magnet||e.ctrlKey||e.metaKey,pt=at(x,y,snap); if(!pt) return;
  const T=TVT[tv.tool];
  if(T.np!=null){ e.stopPropagation(); e.preventDefault();
    if(tv.mkd){ tv.mkd.i++; if(tv.mkd.i>=tv.mkd.n) finishMk(); else tv.mkd.d.p[tv.mkd.i]={...pt}; tv.prim.ru(); return; }
    if(tv.tool==='text'){ textEdit(newDraw('text',pt),true); return; }
    const d=newDraw(tv.tool,pt); scrollOn(false);
    if(T.np===0){ tv.mkd={d,i:0,n:0}; drag={brush:true,x,y}; return; }
    if(T.np===1||tv.tool==='long'||tv.tool==='short'){ tv.mkd={d,i:0,n:1}; finishMk(); return; }
    tv.mkd={d,i:1,n:T.np,x,y}; drag={create:true,x,y}; tv.prim.ru(); return; }
  if(tv.tool==='eraser'){ const h=hitDraw(x,y); if(h){ e.stopPropagation(); snapUndo(); tv.draws[st.asset]=drawsOf().filter(d=>d!==h); tv.sel=null; saveDraws(); tv.prim.ru(); drawUi(); } return; }
  if(tv.sel&&!tv.lock){ const h=handles(tv.sel).find(h=>h.x!=null&&Math.hypot(h.x-x,h.y-y)<8); if(h){ e.stopPropagation(); e.preventDefault(); snapUndo(); drag={h:h.i,d:tv.sel}; scrollOn(false); return; } }
  const hd=hitDraw(x,y); if(hd){ e.stopPropagation(); e.preventDefault(); tv.sel=hd; if(!tv.lock){ snapUndo(); drag={move:true,d:hd,o:pt,p0:JSON.parse(JSON.stringify(hd.p))}; scrollOn(false); } tv.prim.ru(); drawUi(); return; }
  if(tv.sel){ tv.sel=null; tv.prim.ru(); drawUi(); } }
function onMove(e){ if(!tv.B) return; const [x,y]=stageXY(e),pt=at(x,y,tv.magnet||e.ctrlKey||e.metaKey);
  if(tv.mkd&&pt){ const m=tv.mkd; if(m.n===0){ if(drag?.brush){ const l=m.d.p.at(-1); if(Math.hypot(X(l.t)-x,Y(l.v)-y)>2) m.d.p.push(pt); } }
    else { m.d.p[m.i]={...pt}; if(m.d.k==='chan'&&m.i===1) m.d.p[2]={...pt}; if(m.d.k==='fibx'&&m.i===1) m.d.p[2]={...pt}; } tv.prim.ru(); return; }
  if(drag?.h!=null&&pt){ const d=drag.d; d.p[drag.h]={...pt}; if((d.k==='long'||d.k==='short')&&drag.h>0){ d.p[3-drag.h].t=pt.t; } tv.prim.ru(); return; }
  if(drag?.move&&pt){ const dt=pt.t-drag.o.t,dv=pt.v-drag.o.v; drag.d.p=drag.p0.map(p=>({t:p.t+dt,v:p.v==null?null:p.v+dv})); tv.prim.ru(); return; }
  if(!drag&&e.target.closest?.('#tvChart')){ const h=TVT[tv.tool].np==null&&tv.tool!=='eraser'&&inPane0(y)&&(hitDraw(x,y)||tv.sel&&handles(tv.sel).some(h=>Math.hypot(h.x-x,h.y-y)<8)); $('tvChart').style.cursor=tv.tool==='eraser'?'cell':h?'pointer':TVT[tv.tool].np!=null||tv.cur==='cross'?'crosshair':tv.cur==='dot'?'default':''; } }
function onUp(e){ if(!drag) return; const was=drag; drag=null;
  if(was.brush){ if(tv.mkd?.d.p.length>1) finishMk(); else { tv.mkd=null; scrollOn(true); } return; }
  if(was.create){ const [x,y]=stageXY(e); if(Math.hypot(x-was.x,y-was.y)>5&&tv.mkd){ tv.mkd.i++; if(tv.mkd.i>=tv.mkd.n) finishMk(); else tv.mkd.d.p[tv.mkd.i]={...tv.mkd.d.p[tv.mkd.i-1]}; tv.prim.ru(); } return; }
  saveDraws(); scrollOn(true); drawUi(); }
function textEdit(d,isNew){ const box=$('tvStage'),inp=document.createElement('input'),a=pts(d)[0]; inp.className='tv-tin'; inp.value=d.text||''; inp.placeholder='Escreva e carregue Enter'; inp.style.left=a.x+'px'; inp.style.top=(a.y-24)+'px';
  box.appendChild(inp); inp.focus(); const done=ok=>{ if(!inp.isConnected) return; inp.remove(); if(ok&&inp.value.trim()){ snapUndo(); d.text=inp.value.trim(); if(isNew) drawsOf().push(d); tv.sel=d; saveDraws(); } if(!tv.stay) setTool(tv.cur); tv.prim.ru(); drawUi(); };
  inp.addEventListener('keydown',e=>{ e.stopPropagation(); if(e.key==='Enter') done(true); if(e.key==='Escape') done(false); }); inp.addEventListener('blur',()=>done(true)); }
function setTool(k){ if(tv.mkd){ tv.mkd=null; scrollOn(true); } tv.tool=k; if(TVT[k].g==='cur'&&k!=='eraser'){ tv.cur=k; store('tvCur',k); tv.chart?.applyOptions(tvTheme()); } if(TVT[k].np!=null) tv.sel=null; tv.prim?.ru?.(); drawUi(); }
function delSel(){ if(!tv.sel) return; snapUndo(); tv.draws[st.asset]=drawsOf().filter(d=>d!==tv.sel); tv.sel=null; saveDraws(); tv.prim.ru(); drawUi(); }

// ---------- legenda (canto superior esquerdo, como na TradingView) ----------
function legend(lg){ const B=tv.B,el=$('tvLeg'); if(!B||!el) return; const n=B.t.length,i=lg==null?n-1:Math.max(0,Math.min(n-1,Math.round(lg))),id=st.asset,q=st.quotes[id];
  const o=B.o[i],c=B.c[i],ch=c-(B.c[i-1]??o),cl=ch>=0?'up':'down',src=B.real?(WSF[id]?.startsWith('kr:')?'Yahoo Finance + Kraken ao vivo':WSF[id]?'Yahoo Finance + Coinbase ao vivo':'Yahoo Finance'):'fechos diários';
  const ev=tv.evAt?.[i]?`<div class="tv-lev">${esc(tv.evAt[i].join(' | '))}</div>`:'';
  el.querySelector('.tv-l0').innerHTML=`<b class="tv-ln">${esc(nameOf(id))}</b><span class="tv-lm">· ${TFS[B.tf].l} · ${src}</span>${mktDot(id)}`+
    `<span class="tv-ohlc ${cl}">${B.real?`<i>A</i>${fmtP(o)} <i>M</i>${fmtP(B.h[i])} <i>m</i>${fmtP(B.l[i])} `:''}<i>F</i>${fmtP(c)} <span>${ch>=0?'+':''}${fmtP(ch).replace('%','')} (${pctTxt(c-ch,c)})${fx(id)?' · '+nf(tvPips(id,ch),1)+' pips':''}</span></span>${ev}`;
  const rows=[...tv.inds.map(I=>({I,s:tv.isr.filter(x=>x.I===I)})).filter(r=>r.s.length),...tv.csr.map(s=>({cmp:s}))];
  const val=(r,i)=>r.s.map(x=>{ const v=x.ln.vals[i]; return `<span style="color:${cssv(x.ln.col)}">${v==null?'n/d':x.ln.vol?nf(v,0):x.pane&&!indDef(x.I.k).px?nf(v,2):nf(v,pxDec(st.asset))}</span>`; }).join(' ');
  const btns=(a,u)=>`<span class="tv-lb"><button data-${a}-eye="${u}" aria-label="Mostrar ou esconder" title="Mostrar ou esconder">${ic('eye')}</button>${a==='i'?`<button data-i-set="${u}" aria-label="Definições" title="Definições">${ic('gear')}</button>`:''}<button data-${a}-x="${u}" aria-label="Remover" title="Remover">${ic('x')}</button></span>`;
  const html=r=>r.cmp?`<div class="tv-li"><b style="color:${cssv('--c'+(tv.cmp.indexOf(r.cmp.id)+1))}">${esc(nameOf(r.cmp.id))}</b>${btns('c',esc(r.cmp.id))}</div>`
    :`<div class="tv-li${r.I.hid?' off':''}"><b>${esc(indName(r.I))}</b> ${val(r,i)}${btns('i',r.I.u)}</div>`;
  el.querySelector('.tv-l1').innerHTML=rows.filter(r=>r.cmp||!r.s[0].pane).map(html).join('')+(tv.cf?`<div class="tv-li"><b style="color:${cssv('--c4')}">Faixa provável</b> próximas ${tv.cf.length-1} velas, pela volatilidade recente: 80% entre ${fmtP(tv.cf.at(-1).a)} e ${fmtP(tv.cf.at(-1).b)}</div>`:'')+(tv.fc?`<div class="tv-li"><b style="color:${cssv('--accent')}">Kronos</b> modelo de IA, 80% entre ${fmtP(tv.fc.at(-1).a)} e ${fmtP(tv.fc.at(-1).b)}</div>`:kr.on&&B.real?`<div class="tv-li"><b>Previsão Kronos</b> sem previsão recente para ${TFS[B.tf].n}</div>`:'');
  const pl=$('tvPaneLeg'); pl.innerHTML=rows.filter(r=>!r.cmp&&r.s[0].pane).map(r=>`<div class="tv-pl" data-pane="${r.s[0].pane}">${html(r)}</div>`).join(''); placeLegends(); }
function placeLegends(){ if(!tv.chart) return; const pw=tv.chart.priceScaleWidth()+'px'; if($('tv').style.getPropertyValue('--pw')!==pw) $('tv').style.setProperty('--pw',pw); const ps=tv.chart.panes(); document.querySelectorAll('#tvPaneLeg .tv-pl').forEach(el=>{ const p=ps[+el.dataset.pane]; if(p) el.style.top=(p.top()+4)+'px'; }); }

// estado do mercado ao lado do nome: forex pela convenção de domingo 17:00 a sexta 17:00 (Nova Iorque), cripto sempre aberta
function mktDot(id){ const q=st.quotes[id]; if(q?.cls==='Cripto') return '<span class="tv-mk on" title="Cripto: negociação contínua">aberto 24/7</span>';
  if(q?.cls!=='Forex') return ''; const on=tvFxOpen(Date.now()); return `<span class="tv-mk${on?' on':''}" title="Forex: domingo 17:00 a sexta 17:00, hora de Nova Iorque">${on?'mercado aberto':'mercado fechado'}</span>`; }

// ---------- barras e menus ----------
const grpTool={}; GROUPS.forEach(([g])=>grpTool[g]=Object.keys(TVT).find(k=>TVT[k].g===g));
function drawUi(){ const L=$('tvTools'); if(!L) return; const B=tv.B;
  if(TVT[tv.tool].g&&TVT[tv.tool].g!=='cur') grpTool[TVT[tv.tool].g]=tv.tool; else if(tv.tool!=='eraser') grpTool.cur=tv.cur; else grpTool.cur='eraser';
  L.innerHTML=GROUPS.map(([g,n])=>{ const k=grpTool[g],on=TVT[tv.tool].g===g; return `<div class="tv-grp"><button class="tv-tb" data-tool="${k}" aria-pressed="${on}" title="${esc(TVT[k].n)}${TVT[k].key?' (Alt+'+TVT[k].key+')':''}" aria-label="${esc(TVT[k].n)}">${ic(k)}</button><button class="tv-more" data-grp="${g}" aria-haspopup="menu" aria-label="Mais: ${esc(n)}" title="${esc(n)}"><svg viewBox="0 0 6 6" aria-hidden="true"><path d="M6 0v6H0z" fill="currentColor"/></svg></button></div>`; }).join('')
    +'<span class="tv-sep" aria-hidden="true"></span>'
    +`<button class="tv-tb" data-tg="magnet" aria-pressed="${tv.magnet}" title="Íman: prende o desenho à abertura, máximo, mínimo ou fecho (Ctrl para usar uma vez)" aria-label="Íman">${ic('magnet')}</button>`
    +`<button class="tv-tb" data-tg="stay" aria-pressed="${!!tv.stay}" title="Manter a ferramenta depois de desenhar" aria-label="Manter ferramenta"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M5 19L19 5"/><path d="M14 19h6v-6"/></svg></button>`
    +`<button class="tv-tb" data-tg="lock" aria-pressed="${tv.lock}" title="Bloquear todos os desenhos" aria-label="Bloquear desenhos">${ic('lock')}</button>`
    +`<button class="tv-tb" data-tg="hide" aria-pressed="${tv.hide}" title="Esconder todos os desenhos" aria-label="Esconder desenhos">${ic('eye')}</button>`
    +`<button class="tv-tb" data-tg="clear" title="Apagar os desenhos deste ativo" aria-label="Apagar desenhos" ${drawsOf().length?'':'disabled'}>${ic('trash')}</button>`;
  if(B){ $('tvTf').innerHTML=Object.keys(TFS).map(k=>`<button data-tf="${k}" aria-pressed="${B.tf===k}" ${B.tfs.includes(k)||!B.tfs.length&&k==='d1'?'':'disabled'} title="Cada vela: ${TFS[k].n}">${TFS[k].l}</button>`).join(''); }
  $('tvSym').innerHTML=ic('search')+'<b>'+esc(nameOf(st.asset))+'</b>'; $('tvType').innerHTML=ic(tv.type); $('tvType').title='Tipo de gráfico: '+TYPES.find(t=>t[0]===tv.type)[1];
  $('tvKr').hidden=!B?.real||B.tf==='m5'; $('tvKr').setAttribute('aria-pressed',String(kr.on)); $('tvCone').hidden=!B?.real; $('tvCone').setAttribute('aria-pressed',String(tv.cone)); $('tvUndo').disabled=!tv.undo.length; $('tvRedo').disabled=!tv.redo.length;
  $('tvFull').innerHTML=ic(tv.big?'min':'full'); $('tvFull').setAttribute('aria-label',tv.big?'Sair do ecrã grande':'Ver em grande'); $('tvFull').title=(tv.big?'Sair do ecrã grande':'Ver em grande')+' (Shift+F)';
  ['pct','log'].forEach(k=>$('tv-'+k).setAttribute('aria-pressed',String(k==='pct'?tv.pct||!!tv.cmp.length:tv.log)));
  const fb=$('tvFbar'); fb.hidden=!tv.sel; if(tv.sel){ fb.innerHTML=PAL.map(c=>`<button class="tv-sw" data-col="${c}" style="--sw:var(${c})" aria-pressed="${(tv.sel.c||'--c2')===c}" aria-label="Cor"></button>`).join('')+
    `<button class="tv-tb" data-wd title="Espessura" aria-label="Espessura"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16" stroke="currentColor" stroke-width="${tv.sel.w||1.6}"/></svg></button>${tv.sel.k==='text'?`<button class="tv-tb" data-ed title="Editar texto" aria-label="Editar texto">${ic('text')}</button>`:''}<button class="tv-tb" data-cl title="Duplicar" aria-label="Duplicar">${ic('plus')}</button><button class="tv-tb" data-del title="Apagar (Delete)" aria-label="Apagar">${ic('trash')}</button>`; } }
function popAt(btn,html,cls){ const p=$('tvPop'); p.className='tv-pop '+(cls||''); p.innerHTML=html; p.hidden=false; const r=btn.getBoundingClientRect(),pr=$('tv').getBoundingClientRect();
  p.style.left=Math.max(4,Math.min(r.left-pr.left,pr.width-p.offsetWidth-4))+'px'; p.style.top=(r.bottom-pr.top+6)+'px'; if(cls==='side'){ p.style.left=(r.right-pr.left+6)+'px'; p.style.top=(r.top-pr.top)+'px'; } p.dataset.for=btn.id||btn.dataset.grp||''; }
const popClose=()=>{ $('tvPop').hidden=true; };
function dlg(title,body,cls){ const d=$('tvDlg'); d.innerHTML=`<div class="tv-dc ${cls||''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="tv-dh"><h3>${esc(title)}</h3><button class="tv-tb" data-dlgx aria-label="Fechar">${ic('x')}</button></div>${body}</div>`; d.hidden=false; const i=d.querySelector('input'); if(i){ i.focus(); i.setSelectionRange(i.value.length,i.value.length); } }
const dlgClose=()=>{ $('tvDlg').hidden=true; };
function indDlg(q=''){ const B=tv.B,l=IND.filter(d=>!q||(d.n+' '+d.s).toLowerCase().includes(q.toLowerCase()));
  dlg('Indicadores',`<label class="tv-q">${ic('search')}<input id="tvIq" placeholder="Pesquisar" value="${esc(q)}" autocomplete="off"></label><div class="tv-il">${l.map(d=>{ const ok=indOk({k:d.k},B||{hasVol:false,step:86400}); return `<button data-addi="${d.k}" ${ok?'':'disabled'}><b>${esc(d.n)}</b><span>${esc(d.s)}${d.over?' · no gráfico':' · painel próprio'}${ok?'':d.vol?' · precisa de volume':' · só velas intradiárias'}</span></button>`; }).join('')||'<p class="muted">Nada encontrado.</p>'}</div>`); }
function cmpDlg(q=''){ const y=isY(st.asset),l=sortedQuotes().filter(x=>x.id!==st.asset&&isY(x.id)===y&&!tv.cmp.includes(x.id)&&(!q||(nameOf(x.id)+x.id).toLowerCase().includes(q.toLowerCase())));
  dlg('Comparar com',`<label class="tv-q">${ic('search')}<input id="tvCq" placeholder="Pesquisar ativo" value="${esc(q)}" autocomplete="off"></label><p class="tv-dn">Até 3 ativos, em variação percentual desde o início do que está à vista.</p><div class="tv-il">${l.map(x=>`<button data-addc="${esc(x.id)}" ${tv.cmp.length>=3?'disabled':''}><b>${esc(nameOf(x.id))}</b><span>${esc(x.cls)}</span></button>`).join('')}</div>`); }
function symDlg(q=''){ const l=sortedQuotes().filter(x=>!q||(nameOf(x.id)+' '+x.id+' '+x.cls).toLowerCase().includes(q.toLowerCase())),by={};
  l.sort((a,b)=>(b.cls==='Forex')-(a.cls==='Forex')).forEach(x=>(by[x.cls] ||= []).push(x));
  dlg('Procurar ativo',`<label class="tv-q">${ic('search')}<input id="tvSq" placeholder="Nome ou símbolo (ex.: EURUSD)" value="${esc(q)}" autocomplete="off" spellcheck="false"></label><div class="tv-il tv-syms">${Object.entries(by).map(([c,xs])=>`<p class="tv-gh">${esc(c)}</p>`+xs.map(x=>{ const f=fmtQ(x); return `<button data-sym="${esc(x.id)}" aria-current="${x.id===st.asset}"><b>${esc(nameOf(x.id))}</b><span>${esc(x.id)}</span><em>${f.p}</em><i class="${dc(f.v)}">${f.c}</i></button>`; }).join('')).join('')||'<p class="muted tv-dn">Nada encontrado.</p>'}</div>`,'sym'); }
function pickSym(id){ dlgClose(); if(id===st.asset) return; st.asset=id; renderPicker(); renderAsset(true); }
function setDlg(u){ const I=tv.inds.find(x=>x.u==u),d=indDef(I.k),p=I.p.length?I.p:d.p.map(x=>x[1]);
  dlg(d.n,`<div class="tv-set">${d.p.map((x,i)=>`<label class="fld"><span class="l">${esc(x[0])}</span><input class="inp" type="number" min="1" max="400" step="${I.k==='bb'&&i===1?0.1:1}" data-ip="${i}" value="${p[i]}"></label>`).join('')}${['sma','ema'].includes(I.k)?`<div class="tv-sws">${PAL.map(c=>`<button class="tv-sw" data-icol="${c}" style="--sw:var(${c})" aria-pressed="${(I.c||'--c'+(1+(I.u%4)))===c}" aria-label="Cor"></button>`).join('')}</div>`:''}</div><div class="tv-da"><button class="btn" data-dlgx>Fechar</button><button class="btn primary" data-iok="${u}">Aplicar</button></div>`); }
const saveInds=()=>{ store('tvInd',tv.inds); tv.ikey=''; drawChart(false); };
// alcance do ecrã, com o intervalo de cada vela escolhido como na TradingView
const RANGES=[['1D',1,'m5'],['5D',5,'m15'],['1M',31,'h1'],['3M',92,'d1'],['6M',183,'d1'],['YTD','ytd','d1'],['1A',365,'d1'],['5A',1826,'w1'],['Tudo',1e5,'w1']];
function goRange(r){ const [,days,tf]=RANGES.find(x=>x[0]===r),d=oh.cache[st.asset]?.doc,ok=k=>Array.isArray(d?.tf?.[k]?.t); let k=ok(tf)?tf:['d1','h1','w1','m15'].find(ok)||st.tf;
  if(k!==st.tf){ st.tf=k; store('tf',k); drawChart(true); } const B=tv.B; if(!B) return; const end=B.t.at(-1),from=days==='ytd'?lsh(Date.UTC(new Date().getUTCFullYear(),0,1)/1000):end-days*86400;
  tween({from:Math.max(-2,tvIdx(B.t,from,B.step)),to:B.t.length+4}); tv.rng=r; document.querySelectorAll('#tvRng button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.r===r))); }
function tween(to){ const t=ts_(),a=t.getVisibleLogicalRange(); if(!a||reduced()){ t.setVisibleLogicalRange(to); return; } const t0=performance.now();
  const step=n=>{ const k=Math.min(1,(n-t0)/420),e=1-Math.pow(1-k,4); t.setVisibleLogicalRange({from:a.from+(to.from-a.from)*e,to:a.to+(to.to-a.to)*e}); if(k<1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
function resetView(){ const B=tv.B; if(!B) return; tv.chart.priceScale('right').applyOptions({autoScale:true}); tween({from:B.t.length-Math.min(B.t.length,nVis()),to:B.t.length+6}); }
// ecrã grande: o painel cresce a partir do sítio onde está (FLIP) e pede ecrã inteiro ao browser quando pode
// o painel muda-se para o body enquanto está em grande (um antepassado com transform prenderia o position:fixed) e volta ao lugar marcado
const bigMark=document.createComment('tv');
function toggleBig(on=!tv.big){ const el=$('tv'),r0=el.getBoundingClientRect(); if(on===tv.big) return; tv.big=on; document.body.classList.toggle('tv-isbig',on);
  if(on){ el.before(bigMark); document.body.appendChild(el); } else bigMark.replaceWith(el); el.classList.toggle('tv-big',on);
  if(on) el.requestFullscreen?.().catch(()=>{}); else if(document.fullscreenElement) document.exitFullscreen().catch(()=>{});
  const r1=el.getBoundingClientRect(); if(!reduced()) el.animate([{transform:`translate(${r0.left-r1.left}px,${r0.top-r1.top}px) scale(${r0.width/r1.width},${r0.height/r1.height})`,transformOrigin:'0 0',opacity:.6},{transform:'none',transformOrigin:'0 0',opacity:1}],{duration:420,easing:'cubic-bezier(.23,1,.32,1)'});
  drawUi(); setTimeout(placeLegends,450); }
document.addEventListener('fullscreenchange',()=>{ if(!document.fullscreenElement&&tv.big) toggleBig(false); });
function shot(){ if(!tv.chart) return; const c=tv.chart.takeScreenshot(),a=document.createElement('a'); a.download=`Invest101-${st.asset}-${tv.B?.tf||''}.png`; a.href=c.toDataURL('image/png'); a.click(); }

// ---------- eventos da página ----------
{ const T=$('tv');
  if(T){ const C=$('tvChart');
    C.addEventListener('pointerdown',onDown,true); window.addEventListener('pointermove',onMove); window.addEventListener('pointerup',onUp);
    C.addEventListener('dblclick',e=>{ const [x,y]=stageXY(e),h=hitDraw(x,y); if(h?.k==='text'){ e.stopPropagation(); textEdit(h,false); } },true);
    $('tvRng').innerHTML=RANGES.map(r=>`<button data-r="${r[0]}" aria-pressed="false">${r[0]}</button>`).join('');
    T.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; const D=b.dataset;
      if(D.tool){ setTool(D.tool); popClose(); return; }
      if(D.grp){ if(!$('tvPop').hidden&&$('tvPop').dataset.for===D.grp){ popClose(); return; } popAt(b,`<div role="menu">${Object.keys(TVT).filter(k=>TVT[k].g===D.grp).map(k=>`<button role="menuitem" data-tool="${k}" aria-pressed="${tv.tool===k}">${ic(k)}<span>${esc(TVT[k].n)}</span>${TVT[k].key?`<kbd>Alt+${TVT[k].key}</kbd>`:''}</button>`).join('')}</div>`,'side'); return; }
      if(D.tg){ if(D.tg==='clear'){ if(!drawsOf().length) return; snapUndo(); tv.draws[st.asset]=[]; tv.sel=null; saveDraws(); } else { tv[D.tg]=!tv[D.tg]; if(D.tg==='magnet'){ store('tvMag',tv.magnet); tv.chart.applyOptions(tvTheme()); } } tv.prim.ru(); drawUi(); return; }
      if(D.tf){ st.tf=D.tf; store('tf',D.tf); tv.rng=null; document.querySelectorAll('#tvRng button').forEach(x=>x.setAttribute('aria-pressed','false')); drawChart(true); return; }
      if(D.r){ goRange(D.r); return; }
      if(D.type){ tv.type=D.type; store('tvType',D.type); popClose(); drawChart(true); return; }
      if(D.col&&tv.sel){ snapUndo(); tv.sel.c=D.col; tv.color=D.col; saveDraws(); tv.prim.ru(); drawUi(); return; }
      if(D.wd!=null&&tv.sel){ tv.sel.w=((tv.sel.w||1.6)%3.6)+1; saveDraws(); tv.prim.ru(); drawUi(); return; }
      if(D.ed!=null&&tv.sel){ textEdit(tv.sel,false); return; }
      if(D.cl!=null&&tv.sel){ snapUndo(); const n=JSON.parse(JSON.stringify(tv.sel)); n.id+='c'; n.p.forEach(p=>{ p.t+=tv.B.step*3; }); drawsOf().push(n); tv.sel=n; saveDraws(); tv.prim.ru(); drawUi(); return; }
      if(D.del!=null){ delSel(); return; }
      if(D.iEye){ const I=tv.inds.find(x=>x.u==D.iEye); I.hid=!I.hid; saveInds(); return; }
      if(D.iX){ tv.inds=tv.inds.filter(x=>x.u!=D.iX); saveInds(); return; }
      if(D.iSet){ setDlg(D.iSet); return; }
      if(D.cX||D.cEye){ tv.cmp=tv.cmp.filter(x=>x!==(D.cX||D.cEye)); drawChart(false); return; }
      if(D.sym){ pickSym(D.sym); return; }
      if(D.addi){ const d=indDef(D.addi); tv.inds.push({u:Math.max(0,...tv.inds.map(x=>x.u))+1,k:d.k,p:[]}); dlgClose(); saveInds(); return; }
      if(D.addc){ tv.cmp.push(D.addc); ohLoad(D.addc); dlgClose(); drawChart(false); return; }
      if(D.iok){ const I=tv.inds.find(x=>x.u==D.iok); I.p=[...$('tvDlg').querySelectorAll('[data-ip]')].map(x=>Math.max(+x.min,Math.min(+x.max,+x.value||1))); const c=$('tvDlg').querySelector('[data-icol][aria-pressed="true"]'); if(c) I.c=c.dataset.icol; dlgClose(); saveInds(); return; }
      if(D.icol){ $('tvDlg').querySelectorAll('[data-icol]').forEach(x=>x.setAttribute('aria-pressed',String(x===b))); return; }
      if(D.dlgx!=null){ dlgClose(); return; }
      switch(b.id){
        case 'tvSym': symDlg(); return;
        case 'tvType': if(!$('tvPop').hidden&&$('tvPop').dataset.for==='tvType'){ popClose(); return; } popAt(b,`<div role="menu">${TYPES.map(([k,n])=>`<button role="menuitem" data-type="${k}" aria-pressed="${tv.type===k}" ${!tv.B?.real&&['candle','hollow','bar','heikin'].includes(k)?'disabled':''}>${ic(k)}<span>${n}</span></button>`).join('')}</div>`); return;
        case 'tvInd': indDlg(); return; case 'tvCmp': cmpDlg(); return;
        case 'tvCone': tv.cone=!tv.cone; tv.coneShow=tv.cone; store('tvCone',tv.cone); drawChart(false); return;
        case 'tvKr': kr.on=!kr.on; tv.krShow=kr.on; store('kr',kr.on); drawChart(false); return;
        case 'tvUndo': undoRedo(false); return; case 'tvRedo': undoRedo(true); return;
        case 'tvShot': shot(); return; case 'tvFull': toggleBig(); return;
        case 'tv-pct': tv.pct=!tv.pct; if(!tv.pct) tv.cmp=[]; tv.log=false; drawChart(false); return;
        case 'tv-log': tv.log=!tv.log; tv.pct=false; tv.cmp=[]; drawChart(false); return;
        case 'tv-auto': resetView(); return; } });
    $('tvDlg').addEventListener('click',e=>{ if(e.target===$('tvDlg')) dlgClose(); });
    $('tvDlg').addEventListener('input',e=>{ if(e.target.id==='tvIq') { const v=e.target.value; indDlg(v); const i=$('tvIq'); i.setSelectionRange(v.length,v.length); } if(e.target.id==='tvCq'){ const v=e.target.value; cmpDlg(v); $('tvCq').setSelectionRange(v.length,v.length); } if(e.target.id==='tvSq'){ const v=e.target.value; symDlg(v); $('tvSq').setSelectionRange(v.length,v.length); } });
    $('tvDlg').addEventListener('keydown',e=>{ if(e.key==='Enter'&&e.target.id==='tvSq'){ const b=$('tvDlg').querySelector('[data-sym]'); if(b) pickSym(b.dataset.sym); } });
    document.addEventListener('pointerdown',e=>{ if(!$('tvPop').hidden&&!e.target.closest('#tvPop,[data-grp],#tvType')) popClose(); });
    // atalhos da TradingView: Alt+T/H/J/V/C/F, Alt+R repõe a vista, Shift+F ecrã grande, Ctrl+Z/Y, Delete, Esc
    document.addEventListener('keydown',e=>{ if(st.view!=='mercados'||e.target.closest?.('input,textarea,select,[contenteditable]')) return; const k=e.key;
      if(k==='Escape'){ if(!$('tvDlg').hidden){ dlgClose(); e.stopImmediatePropagation(); return; } if(!$('tvPop').hidden){ popClose(); e.stopImmediatePropagation(); return; }
        if(tv.mkd||TVT[tv.tool].np!=null){ setTool(tv.cur); e.stopImmediatePropagation(); return; } if(tv.sel){ tv.sel=null; tv.prim.ru(); drawUi(); e.stopImmediatePropagation(); return; } if(tv.side){ setSide(''); e.stopImmediatePropagation(); return; } if(tv.big){ toggleBig(false); e.stopImmediatePropagation(); } return; }
      if((k==='Delete'||k==='Backspace')&&tv.sel){ e.preventDefault(); delSel(); return; }
      if((e.ctrlKey||e.metaKey)&&(k==='z'||k==='Z')){ e.preventDefault(); undoRedo(e.shiftKey); return; } if((e.ctrlKey||e.metaKey)&&k==='y'){ e.preventDefault(); undoRedo(true); return; }
      if(e.shiftKey&&!e.altKey&&!e.ctrlKey&&(k==='F'||k==='f')){ e.preventDefault(); toggleBig(); return; }
      if(e.altKey&&!e.ctrlKey){ const c=e.code.replace('Key',''); if(c==='R'){ e.preventDefault(); resetView(); return; } const t=Object.keys(TVT).find(x=>TVT[x].key===c); if(t){ e.preventDefault(); setTool(t); } return; }
      if(e.target.closest?.('#tv')&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&/^[a-z]$/i.test(k)&&$('tvDlg').hidden){ e.preventDefault(); symDlg(k); return; }
      if(e.target.closest?.('#tv')&&tv.chart){ const r=ts_().getVisibleLogicalRange(); if(!r) return; const w=r.to-r.from;
        if(k==='ArrowLeft'||k==='ArrowRight'){ e.preventDefault(); const d=(k==='ArrowLeft'?-1:1)*Math.max(1,w*.1); ts_().setVisibleLogicalRange({from:r.from+d,to:r.to+d}); }
        if(k==='+'||k==='='||k==='-'){ e.preventDefault(); const f=k==='-'?1.25:.8; ts_().setVisibleLogicalRange({from:r.to-w*f,to:r.to}); } } },true);
    setInterval(tick,1000); } }

// ---------- relógio e sessões do forex (painel ao lado do gráfico) ----------
const fClock=new Intl.DateTimeFormat('pt-PT',{hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:TZ}),fHM=new Intl.DateTimeFormat('pt-PT',{hour:'2-digit',minute:'2-digit',timeZone:TZ}),fTvWd=new Intl.DateTimeFormat('pt-PT',{weekday:'long',hour:'2-digit',minute:'2-digit',timeZone:TZ});
const sessNext={};
const dur=ms=>{ const m=Math.max(0,Math.round(ms/6e4)),d=Math.floor(m/1440),h=Math.floor(m%1440/60),mi=m%60; return d?`${d} d ${h} h`:h?`${h} h ${String(mi).padStart(2,'0')} min`:`${mi} min`; };
function tick(){ if(st.view!=='mercados'||document.hidden) return; tv.chart?.redraw(); if(tv.side!=='sessoes'&&$('tvClock')){ const now=Date.now(),off=tzOff(now,TZ)/36e5; $('tvClock').textContent=fClock.format(now)+' (UTC'+(off>=0?'+':'−')+Math.abs(off)+') Lisboa'; return; } const now=Date.now(),off=tzOff(now,TZ)/36e5; $('tvClock').textContent=fClock.format(now)+' (UTC'+(off>=0?'+':'−')+Math.abs(off)+') Lisboa'; renderHours(now); }
function renderHours(now=Date.now()){ const el=$('fxHours'); if(!el) return;
  FXS.forEach(s=>{ const c=sessNext[s.k]; if(!c||now>=c.next) sessNext[s.k]={open:tvSessAt(s,now),next:tvSessNext(s,now)||now+36e5}; });
  const fxOn=tvFxOpen(now),day0=dayStartLisbon(fISO.format(now)),W=sessionWindows(day0),pc=ms=>((ms-day0)/864e5*100).toFixed(2);
  const open=FXS.filter(s=>sessNext[s.k].open).map(s=>s.k),ov=open.length>1?open.join(' + '):'';
  if(!el.dataset.built){ el.dataset.built=1; el.innerHTML=`<div class="ph"><h2>Sessões do forex</h2><span class="meta">hora de Lisboa</span></div><div class="fx-st" id="fxSt"></div>
    <div class="fx-tl" aria-hidden="true"><div class="fx-hrs">${[0,6,12,18,24].map(h=>`<span style="left:${h/24*100}%">${String(h).padStart(2,'0')}</span>`).join('')}</div>${FXS.map((s,i)=>`<div class="fx-lane"><span class="fx-lk">${esc(s.k)}</span><div class="fx-tr" data-k="${i}"></div></div>`).join('')}<div class="fx-now" id="fxNow"></div></div>
    <div class="fx-rows" id="fxRows"></div><p class="fx-note">O forex não tem bolsa central: estes são os horários convencionais de cada praça (abre domingo às 17:00 e fecha sexta às 17:00 de Nova Iorque). Não contam com feriados. A sobreposição Londres e Nova Iorque costuma ser a parte do dia com mais volume.</p>`;
    el.querySelectorAll('.fx-tr').forEach((tr,i)=>{ const w=W.find(x=>x.k===FXS[i].k)?.w||[]; tr.innerHTML=w.map(([a,b])=>`<i style="left:${pc(a)}%;width:${(pc(b)-pc(a)).toFixed(2)}%;--sw:var(${FXS[i].col})"></i>`).join(''); }); }
  $('fxNow').style.left=`calc((100% - 72px) * ${pc(now)/100})`;
  const nx=fxOn?null:FXS.map(s=>sessNext[s.k].next).sort((a,b)=>a-b)[0];
  $('fxSt').innerHTML=`<span class="tv-mk${fxOn?' on':''}">${fxOn?'Forex aberto':'Forex fechado'}</span><span>${fxOn?(ov?'Sobreposição: '+esc(ov):open.length?'Sessão de '+esc(open[0]):'Entre sessões principais'):'Reabre '+fTvWd.format(nx)}</span>`;
  $('fxRows').innerHTML=FXS.map(s=>{ const c=sessNext[s.k]; return `<div class="fx-r${c.open?' on':''}"><i class="fx-d" style="--sw:var(${s.col})"></i><div><b>${esc(s.k)}</b><span>${c.open?'Fecha':'Abre'} às ${fHM.format(c.next)} · ${String(s.o).padStart(2,'0')}–${s.c} h locais</span></div><em>${c.open?'aberta':'fechada'}<small>${dur(c.next-now)}</small></em><span class="fx-px">${s.px.filter(id=>st.quotes[id]).map(id=>`<button class="chip" data-asset="${esc(id)}">${esc(nameOf(id))}</button>`).join('')}</span></div>`; }).join(''); }

// ---------- painel flutuante: escolhido no menu de ícones por cima do gráfico (clicar no ícone aberto, no X ou Esc fecha-o) ----------
tv.side=store('tvSide2')||'';
function sideUi(){ const l=$('tv'); if(!l) return; l.classList.toggle('open',!!tv.side); document.querySelectorAll('#tvRail [data-side]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.side===tv.side)));
  if(tv.side) document.querySelectorAll('#tvSide .tvs-p').forEach(p=>p.hidden=p.dataset.p!==tv.side); if(tv.side==='sessoes') renderHours(); }
function setSide(k){ tv.side=k; store('tvSide2',k); sideUi(); }
$('tvRail')?.addEventListener('click',e=>{ const b=e.target.closest('[data-side]'); if(b) setSide(tv.side===b.dataset.side?'':b.dataset.side); });
$('tvSide')?.addEventListener('click',e=>{ if(e.target.closest('[data-sidex]')) setSide(''); });
sideUi();
