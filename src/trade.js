// ================= Separador Trading: próxima notícia em grande + o dia em linha do tempo =================
// Os dados chegam da extensão (extension/) por postMessage e ficam só neste browser. Regras em trade-core.js.
const TR_KEY='i101-trade';
const TR_FLAG={USD:'us',EUR:'eu',GBP:'gb',JPY:'jp',CAD:'ca',AUD:'au',NZD:'nz',CHF:'ch'};
const TR_WORD={up:'sobe',down:'desce',mixed:'misto',flat:'sem surpresa'};
const TR_LINE={up:'2,26 12,20 20,23 31,12 39,16 54,3',down:'2,4 12,10 20,7 31,18 39,14 54,27',mixed:'2,15 10,6 19,23 28,8 37,22 46,10 54,15',flat:'2,15 54,15'};
const TR_VS={above:'acima do previsto',below:'abaixo do previsto',equal:'igual ao previsto'};
const TR_KEEP=10*60000;  /* depois de sair, a notícia fica em grande 10 minutos */
const TR_INV='https://www.investing.com/economic-calendar/';
const trHM=new Intl.DateTimeFormat('pt-PT',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Lisbon'});
const trDay=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Lisbon'});
const tr={data:null,sel:null,audio:null,beeped:new Set(),key:''};
try{ tr.data=trParse(localStorage.getItem(TR_KEY)); }catch(e){}

function trMini(sig,label){ return `<svg class="tr-mini ${sig}" viewBox="0 0 56 30" role="img" aria-label="${label||TR_WORD[sig]}"><polyline points="${TR_LINE[sig]}"/></svg>`; }
const trFlag=c=>`<img class="tr-flag" src="https://flagcdn.com/${TR_FLAG[c]}.svg" alt="" width="24" height="16">`;
function trLeft(ms){ const s=Math.abs(Math.round(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60),p=n=>String(n).padStart(2,'0');
  const t=h?`${h} h ${p(m)} min`:`${p(m)}:${p(s%60)}`; return ms>0?`faltam ${t}`:`saiu há ${t}`; }
const trNext=(gs,now)=>gs.find((g,i)=>g.time>now-TR_KEEP&&!(g.time<=now&&gs[i+1]?.time-now<=120000))||null;

function trEventRow(e,pair,now){
  const sig=trEventSignal(e),out=!!e.actual,up=trScenario(e,pair);
  let right;
  if(e.speech||!(e.actual||e.forecast||e.previous)) right=`<p class="tr-note">${e.speech?'Discurso':'Sem números'}. Atenção a movimentos bruscos.</p>`;
  else if(out) right=`<dl class="tr-nums"><div class="real"><dt>Real</dt><dd class="${trVsForecast(e)||''}">${esc(e.actual)}</dd></div><div><dt>Previsto</dt><dd>${esc(e.forecast||'n/d')}</dd></div></dl>`+
    (sig===null?'':`<span class="tr-res">${trMini(trPairSignal(pair,{[e.cur]:sig}),`${pair} ${TR_WORD[trPairSignal(pair,{[e.cur]:sig})]}`)}</span>`);
  else right=`<dl class="tr-nums"><div class="real"><dt>Previsto</dt><dd>${esc(e.forecast||'n/d')}</dd></div><div><dt>Anterior</dt><dd>${esc(e.previous||'n/d')}</dd></div></dl>`+
    (now>=Date.parse(e.t)?'<p class="tr-note">A aguardar o valor real…</p>':!up?'<p class="tr-note">Sem cenário: não dá para saber o lado antes de sair.</p>':`<div class="tr-if"><span>Acima ${trMini(up,`se sair acima, ${pair} ${TR_WORD[up]}`)}</span><span>Abaixo ${trMini(up==='up'?'down':'up',`se sair abaixo, ${pair} ${TR_WORD[up==='up'?'down':'up']}`)}</span></div>`);
  return `<li><div class="tr-name">${bars(e.imp)}<span>${esc(e.name)}</span></div><div class="tr-vals">${right}</div></li>`;
}

function trHero(g,now){
  const main=g.pairs[0],more=g.pairs.slice(1),only=g.currencies.length===1;
  return `<article class="tr-hero" aria-label="Notícia em destaque">
    <header><time>${trHM.format(g.time)}</time><span id="trCd" role="timer">${trLeft(g.time-now)}</span></header>
    <div class="tr-pair"><span class="tr-lbl">Vigia</span><strong>${main.pair}</strong>${main.signal?`${trMini(main.signal)}<em class="${main.signal}">${TR_WORD[main.signal]}</em>`:''}</div>
    ${more.length?`<p class="tr-also">Também: ${more.map(p=>`<span>${p.pair}${p.signal?' '+trMini(p.signal):''}</span>`).join('')}</p>`:''}
    ${g.currencies.map(c=>{ const pair=(g.pairs.find(p=>p.pair.includes(c.cur))||main).pair;
      return `<section class="tr-cur${c.lead?'':' dim'}"><h3>${trFlag(c.cur)}${c.cur}<small>${only?'':c.lead?'mais peso':'menos peso'}</small><span class="tr-on">${pair}</span></h3>
        <ul>${c.events.map(e=>trEventRow(e,pair,now)).join('')}</ul></section>`; }).join('')}
  </article>`;
}

/* a situação de uma notícia numa frase, só a partir dos números do Investing */
function trSit(e){
  if(e.speech) return 'Discurso, sem números.';
  const vs=trVsForecast(e),a=`<b class="${vs||''}">${esc(e.actual)}</b>`;
  if(e.actual) return vs?`Saiu ${a}, ${TR_VS[vs]} (${esc(e.forecast)}).`:`Saiu ${a}.`;
  const f=trNum(e.forecast),p=trNum(e.previous);
  if(e.forecast) return f===null||p===null?`O mercado espera <b>${esc(e.forecast)}</b>.`:`O mercado espera <b>${esc(e.forecast)}</b>, ${f>p?'mais do que antes':f<p?'menos do que antes':'o mesmo que antes'} (${esc(e.previous)}).`;
  return e.previous?`Sem previsão. Antes foi <b>${esc(e.previous)}</b>.`:'Sem números.';
}

function trOverview(g){
  const topics=trTopics(g),lead=g.currencies.filter(c=>c.lead).map(c=>c.cur).join(' e ');
  const count=g.currencies.map((c,i)=>`${c.events.length}${i?'':c.events.length>1?' notícias':' notícia'} do ${c.cur}`).join(', ');
  return `<article class="tr-over" aria-label="Visão geral">
    <header><h2>Visão geral das ${trHM.format(g.time)}</h2><p>${count}. ${g.currencies.length>1?`Pesa mais: <b>${lead}</b>.`:''}</p></header>
    ${topics.map(t=>{ const x=TR_TOPIC[t.id],curs=[...new Set(t.events.map(e=>e.cur))];
      return `<section class="tr-topic${t.lead?'':' dim'}"><h3>${x.name}${curs.map(c=>`<span>${trFlag(c)}${c}</span>`).join('')}</h3>
        <ul>${t.events.map(e=>`<li><span>${curs.length>1?e.cur+': ':''}${esc(e.name)}</span>${trSit(e)}</li>`).join('')}</ul>
        <dl><dt>Porque importa</dt><dd>${x.why}</dd><dt>Porque mexe no preço</dt><dd>${x.how}</dd></dl>
        ${x.up?`<div class="tr-if"><span>${x.up}: ${curs.join(', ')} ${trMini('up',`${curs.join(' e ')} sobe`)}</span><span>${x.down}: ${curs.join(', ')} ${trMini('down',`${curs.join(' e ')} desce`)}</span></div>`:''}
        ${x.note&&t.events.some(e=>x.note[0].test(e.name))?`<p class="tr-note">${x.note[1]}</p>`:''}</section>`; }).join('')}
  </article>`;
}

function trTimeline(gs,shown,now){
  return `<ol class="tr-line" aria-label="Notícias do dia">${gs.map(g=>{ const main=g.pairs[0];
    return `<li class="${g.time<now-TR_KEEP?'past':''}"><button data-t="${esc(g.t)}" aria-current="${g===shown}">
      <time>${trHM.format(g.time)}</time>
      <span class="tr-cs">${g.currencies.map(c=>`<span class="${c.lead?'':'dim'}">${trFlag(c.cur)}<b>${c.cur}</b>${bars(c.events[0].imp)}${c.events.length>1?`<small>${c.events.length} notícias</small>`:''}</span>`).join('')}</span>
      <span class="tr-p">${main.pair}${main.signal?trMini(main.signal):''}</span></button></li>`; }).join('')}</ol>`;
}

/* o mesmo estado serve para desenhar e para saber quando voltar a desenhar */
function trState(now){ const d=tr.data,fresh=!!d&&trDay.format(d.readAt)===trDay.format(now),gs=fresh?trGroups(d.events):[],next=trNext(gs,now);
  return {fresh,gs,next,key:`${fresh}|${next?.t}|${!!next&&now>=next.time}`}; }

function trRender(){
  const box=$('trBody'); if(!box) return; const d=tr.data,now=Date.now(),{fresh,gs,next,key}=trState(now); tr.key=key;
  $('trRead').textContent=d?`Lido do Investing às ${trHM.format(d.readAt)}`:'';
  if(!fresh){
    box.innerHTML=`<div class="tr-empty"><h2>${d?'Os dados são de outro dia':'Ainda não há notícias de hoje'}</h2>
      <ol><li>Abre o Chrome com a extensão «Trading Notícias» ligada.</li><li>Carrega no ícone da extensão.</li><li>As notícias aparecem aqui sozinhas.</li></ol>
      <a class="btn primary" href="${TR_INV}" target="_blank" rel="noopener">Abrir o calendário do Investing</a></div>`; return; }
  if(!gs.length){ box.innerHTML='<div class="tr-empty"><h2>Hoje não há notícias de 2 ou 3 estrelas nas tuas moedas</h2></div>'; return; }
  const shown=gs.find(g=>g.t===tr.sel)||next||gs[gs.length-1];
  const watch=trWatch(gs.filter(g=>g.time>now-TR_KEEP));
  const focused=document.activeElement?.dataset?.t;  /* redesenhar não pode tirar o foco do teclado */
  box.innerHTML=`<div class="tr-watch">${watch.length?`<span>Hoje vigia</span>${watch.slice(0,3).map(p=>`<b>${p}</b>`).join('')}`:'<span>Por hoje não sai mais nada de 2 ou 3 estrelas.</span>'}
      ${tr.sel?'<button class="btn sm" data-tr="next">Voltar à próxima</button>':''}</div>
    <div class="tr-grid"><div class="tr-left">${trHero(shown,now)}${trOverview(shown)}</div>${trTimeline(gs,shown,now)}</div>`;
  if(focused) [...box.querySelectorAll('[data-t]')].find(b=>b.dataset.t===focused)?.focus({preventScroll:true});
}

function trBeep(times){ const a=tr.audio; if(!a) return;
  for(let i=0;i<times;i++){ const o=a.createOscillator(),g=a.createGain(),t=a.currentTime+i*.25; o.frequency.value=880; g.gain.setValueAtTime(.2,t); g.gain.exponentialRampToValueAtTime(.001,t+.18); o.connect(g).connect(a.destination); o.start(t); o.stop(t+.2); } }

function trTick(){
  const now=Date.now(),{gs,next,key}=trState(now);
  for(const g of gs){ const left=g.time-now;
    for(const [tag,from,to,n] of [['5m',300000,210000,2],['0',0,-75000,4]]) if(tr.audio&&left<=from&&left>to&&!tr.beeped.has(tag+g.t)){ tr.beeped.add(tag+g.t); trBeep(n); } }
  if(next?.t!==tr.nextT){ tr.nextT=next?.t; tr.sel=null; }  /* nova próxima notícia: volta ao painel automático */
  if(st.view!=='trading') return;
  if(tr.key!==key) return trRender();
  const cd=$('trCd'),g=tr.sel?gs.find(x=>x.t===tr.sel):next; if(cd&&g) cd.textContent=trLeft(g.time-now);
}

$('v-trading').addEventListener('click',e=>{
  const t=e.target.closest('[data-t]'); if(t){ const {next}=trState(Date.now()); tr.nextT=next?.t; tr.sel=t.dataset.t===next?.t?null:t.dataset.t; return trRender(); }
  const b=e.target.closest('[data-tr]'); if(!b) return;
  if(b.dataset.tr==='next'){ tr.sel=null; trRender(); }
  else if(tr.audio){ tr.audio.close(); tr.audio=null; b.textContent='Ativar som'; b.setAttribute('aria-pressed','false'); }
  else { tr.audio=new AudioContext(); b.textContent='Som ligado'; b.setAttribute('aria-pressed','true'); trBeep(1); }
});
window.addEventListener('message',e=>{ if(e.source!==window||e.data?.type!=='i101-trade') return;
  const d=trParse(e.data.payload); if(!d||(tr.data&&d.readAt<tr.data.readAt)) return;
  tr.data=d; try{ localStorage.setItem(TR_KEY,e.data.payload); }catch(_){}
  if(st.view==='trading') trRender(); });
window.postMessage({type:'i101-trade-ready'},'*');
setInterval(trTick,1000);
