// ================= Trading de notícias: regras puras sobre o calendário do Investing =================
// Sem DOM. No navegador fica global (usado por trade.js); em Node é exportado (test/trade-core.test.js).
// Evento (vem da extensão): {id, t (ISO UTC), cur, imp 1-3, name, actual, forecast, previous, color 'green'|'red'|'', speech}

const TR_CUR=['USD','EUR','GBP','JPY','CAD','AUD','NZD','CHF'];  /* a ordem desempata */
const TR_PAIR={EUR:'EURUSD',GBP:'GBPUSD',JPY:'USDJPY',CAD:'USDCAD',AUD:'AUDUSD',NZD:'NZDUSD',CHF:'USDCHF'};  /* USD sozinho: EURUSD */
const TR_INVERTED=/unemploy|jobless|claimant|continuing claims|vote cut/i;  /* acima do previsto é mau para a moeda */
const TR_NOSIGNAL=/inventor|stock|storage|rig count|cftc|crude|gasoline|distillate|refinery|natural gas|opec|vote unchanged/i;  /* não dizem para que lado vai a moeda */

function trNum(s){ const m=String(s??'').replace(/,/g,'').match(/^\s*(-?\d+(?:\.\d+)?)\s*([KMBT])?/i); if(!m) return null;
  return parseFloat(m[1])*({K:1e3,M:1e6,B:1e9,T:1e12}[(m[2]||'').toUpperCase()]||1); }
const trPolarity=name=>TR_NOSIGNAL.test(name)?0:TR_INVERTED.test(name)?-1:1;

/* +1 moeda mais forte, -1 mais fraca, 0 igual ao previsto, null ainda não saiu ou não dá para saber */
function trEventSignal(e){ if(e.speech||!e.actual||!trPolarity(e.name)) return null;
  if(e.color==='green') return 1; if(e.color==='red') return -1;
  const a=trNum(e.actual),f=trNum(e.forecast); return a===null||f===null?null:Math.sign(a-f)*trPolarity(e.name); }
/* várias da mesma moeda à mesma hora: sentidos opostos = 'mixed' */
function trCombine(signals){ const s=signals.filter(x=>x!==null); if(!s.length) return null;
  const up=s.includes(1),down=s.includes(-1); return up&&down?'mixed':up?1:down?-1:0; }
/* o que o par faz: 'up' | 'down' | 'mixed' | 'flat' | null (por sair) */
function trPairSignal(pair,sig){ const b=sig[pair.slice(0,3)]??null,q=sig[pair.slice(3)]??null;
  if(b==='mixed'||q==='mixed') return 'mixed'; if(b===null&&q===null) return null;
  const x=b||0,y=q||0; return x&&x===y?'mixed':x>y?'up':x<y?'down':'flat'; }

/* o primeiro par é o de quem tem a maioria; se for o USD sozinho, EURUSD (os outros ficam em "Também") */
function trPairs(currencies){ const lead=currencies.filter(c=>c.lead),rest=currencies.filter(c=>!c.lead);
  const own=list=>list.filter(c=>c.cur!=='USD').map(c=>TR_PAIR[c.cur]);
  const main=own(lead).length?own(lead):['EURUSD'];
  return [...new Set([...main,...own(rest)])]; }

/* só 2 e 3 estrelas das moedas negociadas, um grupo por minuto exato; a maioria (soma de estrelas) vem primeiro */
function trGroups(events){ const by=new Map();
  for(const e of events){ if(!e||!TR_CUR.includes(e.cur)||!(e.imp>=2)||!Date.parse(e.t)) continue;
    if(!by.has(e.t)) by.set(e.t,[]); by.get(e.t).push(e); }
  return [...by].sort((a,b)=>Date.parse(a[0])-Date.parse(b[0])).map(([t,list])=>{
    const currencies=TR_CUR.filter(c=>list.some(e=>e.cur===c)).map(cur=>{
      const ev=list.filter(e=>e.cur===cur).sort((a,b)=>b.imp-a.imp);
      return {cur,events:ev,stars:ev.reduce((n,e)=>n+e.imp,0),signal:trCombine(ev.map(trEventSignal))}; })
      .sort((a,b)=>b.stars-a.stars);
    currencies.forEach(c=>{ c.lead=c.stars===currencies[0].stars; });
    const sig=Object.fromEntries(currencies.map(c=>[c.cur,c.signal]));
    const pairs=trPairs(currencies).map(p=>({pair:p,signal:trPairSignal(p,sig)}));
    return {t,time:Date.parse(t),currencies,pairs,stars:list.reduce((n,e)=>n+e.imp,0)}; }); }

/* cenário antes de sair: para onde vai o par se o número sair acima do previsto (abaixo é o contrário) */
function trScenario(e,pair){ const pol=trPolarity(e.name); if(e.speech||!pol||trNum(e.forecast)===null) return null;
  return (pair.slice(0,3)===e.cur?pol:-pol)>0?'up':'down'; }

/* pares do dia por peso: soma das estrelas das notícias das moedas de cada par principal */
function trWatch(groups){ const w={}; for(const g of groups){ const p=g.pairs[0].pair; w[p]=(w[p]||0)+g.stars; }
  return Object.entries(w).sort((a,b)=>b[1]-a[1]).map(x=>x[0]); }

/* tema de cada notícia, pela ordem em que se testa (o primeiro que apanhar o nome fica) */
const TR_CB=/fed|fomc|ecb|boe|boj|boc|rba|rbnz|snb|mpc|\bgov\b|governor|lagarde|powell|bailey|ueda|macklem|buba/i;
const TR_MATCH=[
  ['juros',/interest rate|rate decision|rate statement|cash rate|bank rate|deposit facility|lending facility|fomc|\bmpc\b|monetary policy|press conference|minutes|deliberations|summary of opinions|inflation letter|quarterly bulletin|buba monthly/i],
  ['energia',/crude|gasoline|distillate|natural gas|rig count|heating oil|refinery|opec/i],
  ['atividade',/\bpmi\b/i],
  ['casas',/housing|home sales|building|house price|\bhpi\b|mortgage|nahb|construction|\bmba\b|halifax|nationwide|rightmove/i],
  ['inflacao',/\bcpi\b|\bppi\b|\bpce\b|hicp|\brpi\b|\bwpi\b|rmpi|ippi|inflation|price|\bprices\b/i],
  ['emprego',/employ|payroll|jobless|claimant|jolts|\bjobs?\b|earnings|wages|challenger/i],
  ['consumo',/retail|consumer|consumption|personal spending|personal income|card spending|car registration|vehicle sales|redbook|michigan|gfk/i],
  ['comercio',/trade balance|current account|exports|imports|capital flow|\btic\b|foreign|transactions/i],
  ['pib',/gdp/i],
  ['atividade',/\bism\b|\bifo\b|\bzew\b|manufactur|industr|factory|durable|goods|machinery|business|capacity|philad|philly|empire|richmond|tankan|assessment|expectations|climate|leading index|services|activity|distributive|chicago|dallas|kansas/i]];
function trTopic(e){ if(e.speech||/speaks|testifies|speech/i.test(e.name)) return TR_CB.test(e.name)?'juros':'discurso';
  return TR_MATCH.find(m=>m[1].test(e.name))?.[0]||'outros'; }

/* porque importa, porque mexe no preço e o que faz a moeda; sem up/down não há lado */
const TR_TOPIC={
  juros:{name:'Juros e bancos centrais',why:'O banco central decide quanto custa o dinheiro, e isso pesa em toda a economia.',
    how:'Juros altos atraem dinheiro para a moeda. Uma decisão já esperada mexe pouco; o que costuma mexer é o tom e o que dizem sobre as próximas reuniões.',
    up:'Juros ou tom mais duros',down:'Juros ou tom mais suaves',note:[/vote/i,'Nos votos, mais gente a querer cortar os juros pesa na moeda.']},
  inflacao:{name:'Inflação',why:'Mostra a que ritmo os preços sobem. É o que o banco central mais segue para decidir os juros.',
    how:'Se os preços sobem mais do que o esperado, o mercado conta com juros altos por mais tempo e compra a moeda. Se sobem menos, conta com cortes.',
    up:'Preços acima do previsto',down:'Preços abaixo do previsto'},
  emprego:{name:'Emprego',why:'Com mais gente a trabalhar e salários a subir há mais consumo e mais pressão nos preços.',
    how:'Um mercado de trabalho forte deixa o banco central manter os juros altos. Um fraco empurra para cortes.',
    up:'Emprego mais forte',down:'Emprego mais fraco',note:[/unemploy|jobless|claimant|claims/i,'No desemprego e nos pedidos de subsídio é ao contrário: um número mais alto quer dizer emprego mais fraco.']},
  consumo:{name:'Consumo',why:'As compras das famílias são a maior parte da economia.',
    how:'Famílias a gastar e confiantes indicam uma economia forte, o que apoia a moeda.',up:'Consumo mais forte',down:'Consumo mais fraco'},
  atividade:{name:'Atividade das empresas',why:'Inquéritos, encomendas e produção mostram como vai a economia antes de sair o PIB.',
    how:'Mais atividade do que o esperado apoia a moeda.',up:'Atividade acima do previsto',down:'Atividade abaixo do previsto',
    note:[/\bpmi\b|\bism\b/i,'Nos PMI e no ISM, acima de 50 a atividade cresce e abaixo encolhe.']},
  pib:{name:'Crescimento (PIB)',why:'É o retrato mais completo da economia.',
    how:'Crescer mais do que o esperado apoia a moeda. Como o PIB sai com atraso, parte costuma já estar no preço.',up:'PIB acima do previsto',down:'PIB abaixo do previsto'},
  casas:{name:'Casas',why:'A compra e a construção de casas reagem cedo aos juros, por isso mostram se estes estão a travar a economia.',
    how:'Costuma mexer pouco. Só uma surpresa grande move o par.',up:'Mercado das casas mais forte',down:'Mercado das casas mais fraco'},
  comercio:{name:'Trocas com o exterior',why:'Mostra se entra ou sai mais dinheiro do país.',
    how:'Quem compra as exportações precisa da moeda do país, por isso um saldo melhor apoia-a. O efeito costuma ser curto.',up:'Saldo melhor do que o previsto',down:'Saldo pior do que o previsto'},
  energia:{name:'Petróleo e gás',why:'Mostra se há energia a mais ou a faltar.',
    how:'Mexe sobretudo no preço do petróleo ou do gás e, por aí, no dólar canadiano. O lado no Forex não é claro, por isso não há cenário.'},
  discurso:{name:'Discursos e cimeiras',why:'Podem trazer anúncios sobre tarifas, orçamento ou geopolítica.',
    how:'Não há número para comparar. O mercado reage ao que for dito, em qualquer momento do discurso.'},
  outros:{name:'Outros',why:'O Investing dá-lhe 2 ou 3 estrelas, mas não entra nos temas habituais.',
    how:'Compara o valor real com o previsto e vê a reação no gráfico antes de entrar.'}};

/* notícias de um grupo separadas por tema; primeiro o que mexe com a moeda de mais peso */
function trTopics(g){ const by=new Map();
  for(const c of g.currencies) for(const e of c.events){ const id=trTopic(e); if(!by.has(id)) by.set(id,{id,events:[],lead:false,stars:0});
    const t=by.get(id); t.events.push(e); t.stars+=e.imp; t.lead=t.lead||c.lead; }
  return [...by.values()].sort((a,b)=>b.lead-a.lead||b.stars-a.stars); }

/* o número saiu acima ou abaixo do previsto (não diz se é bom para a moeda) */
function trVsForecast(e){ const a=trNum(e.actual),f=trNum(e.forecast); return a===null||f===null?null:a>f?'above':a<f?'below':'equal'; }

/* dados vindos de fora (extensão ou armazenamento): só passa o que tem a forma certa */
function trParse(json){ try{ const d=JSON.parse(json); if(!d||!Array.isArray(d.events)||!Number.isFinite(d.readAt)) return null;
  const s=v=>String(v??'').slice(0,200);
  return {readAt:d.readAt,events:d.events.slice(0,600).filter(Boolean).map(e=>({id:s(e.id),t:s(e.t),cur:s(e.cur),imp:Math.min(3,Math.max(0,Math.round(+e.imp)||0)),
    name:s(e.name),actual:s(e.actual),forecast:s(e.forecast),previous:s(e.previous),color:e.color==='green'||e.color==='red'?e.color:'',speech:!!e.speech}))}; }catch(_){ return null; } }

if(typeof module!=='undefined') module.exports={trNum,trEventSignal,trCombine,trPairSignal,trGroups,trScenario,trWatch,trParse,trTopic,trTopics,trVsForecast,TR_TOPIC,TR_MATCH};
