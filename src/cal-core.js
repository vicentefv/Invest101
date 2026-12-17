// ================= Calendário económico por código: feed semanal da ForexFactory -> formato dos dias do site =================
// Sem DOM e sem IA. No navegador fica global (usado por live.js); em Node é exportado (tools/fetch-calendar.js e testes).
// Cada evento vira [hora, moeda, país, nome, impacto 0-3, categoria, real, previsão, anterior, unidade, s, polaridade, referência, casas decimais].
// O feed gratuito não traz o valor real: fica null.

const CAL_TZ='Europe/Lisbon';
const CAL_IMP={High:3,Medium:2,Low:1};
const CAL_CO={USD:'E.U.A.',EUR:'Zona Euro',GBP:'Reino Unido',JPY:'Japão',AUD:'Austrália',NZD:'Nova Zelândia',CAD:'Canadá',CHF:'Suíça',CNY:'China',ALL:'Global'};
const CAL_ADJ=[[/^French /,'França'],[/^German /,'Alemanha'],[/^Spanish /,'Espanha'],[/^Italian /,'Itália']];
// partes de nomes, da mais específica para a mais geral (o resto fica em inglês)
const CAL_PT=[
  [/^Non-Farm Employment Change/,'Payroll não-agrícola'],[/^ADP Non-Farm Employment Change/,'Emprego privado ADP'],[/^Unemployment Claims/,'Pedidos de subsídio de desemprego'],
  [/^Unemployment Rate/,'Taxa de desemprego'],[/^Average Hourly Earnings/,'Ganho médio por hora'],[/^Claimant Count Change/,'Variação de pedidos de subsídio'],[/^Employment Change/,'Variação do emprego'],
  [/^JOLTS Job Openings/,'Ofertas de emprego JOLTS'],[/^Core PCE Price Index/,'Índice de preços PCE subjacente'],[/^Core CPI Flash Estimate/,'IPC subjacente (estimativa rápida)'],
  [/^CPI Flash Estimate/,'IPC (estimativa rápida)'],[/^Flash CPI/,'IPC (estimativa rápida)'],[/^Core CPI/,'IPC subjacente'],[/^Prelim CPI/,'IPC preliminar'],[/^CPI/,'IPC'],[/^Core PPI/,'IPP subjacente'],[/^PPI/,'IPP'],
  [/^Federal Funds Rate/,'Taxa dos fundos federais'],[/^FOMC Statement/,'Comunicado do FOMC'],[/^FOMC Meeting Minutes/,'Atas do FOMC'],[/^FOMC Press Conference/,'Conferência de imprensa do FOMC'],
  [/^Main Refinancing Rate/,'Taxa de refinanciamento do BCE'],[/^Monetary Policy Statement/,'Comunicado de política monetária'],[/^ECB Press Conference/,'Conferência de imprensa do BCE'],
  [/^Official Bank Rate/,'Taxa de juro do Banco de Inglaterra'],[/^Cash Rate/,'Taxa de juro (RBA)'],[/^Overnight Rate/,'Taxa de juro (Banco do Canadá)'],[/^BOJ Policy Rate/,'Taxa de juro do BoJ'],[/^SNB Policy Rate/,'Taxa de juro do BNS'],
  [/^Advance GDP/,'PIB (primeira estimativa)'],[/^Prelim GDP/,'PIB preliminar'],[/^Final GDP/,'PIB final'],[/^Flash GDP/,'PIB (estimativa rápida)'],[/^GDP/,'PIB'],
  [/^Core Retail Sales/,'Vendas a retalho subjacentes'],[/^Retail Sales/,'Vendas a retalho'],[/^ISM Manufacturing PMI/,'PMI industrial ISM'],[/^ISM Services PMI/,'PMI de serviços ISM'],
  [/^Flash Manufacturing PMI/,'PMI industrial (preliminar)'],[/^Flash Services PMI/,'PMI de serviços (preliminar)'],[/^Final Manufacturing PMI/,'PMI industrial final'],[/^Final Services PMI/,'PMI de serviços final'],
  [/^Manufacturing PMI/,'PMI industrial'],[/^Services PMI/,'PMI de serviços'],[/^Chicago PMI/,'PMI de Chicago'],[/^CB Consumer Confidence/,'Confiança do consumidor (Conference Board)'],
  [/^Prelim UoM Consumer Sentiment/,'Sentimento do consumidor (Michigan, preliminar)'],[/^Revised UoM Consumer Sentiment/,'Sentimento do consumidor (Michigan, revisto)'],[/^Consumer Confidence/,'Confiança do consumidor'],
  [/^ifo Business Climate/,'Clima empresarial Ifo'],[/^ZEW Economic Sentiment/,'Sentimento económico ZEW'],[/^Empire State Manufacturing Index/,'Índice industrial Empire State'],[/^Philly Fed Manufacturing Index/,'Índice industrial da Fed de Filadélfia'],
  [/^Durable Goods Orders/,'Encomendas de bens duradouros'],[/^Core Durable Goods Orders/,'Encomendas de bens duradouros subjacentes'],[/^Industrial Production/,'Produção industrial'],[/^Factory Orders/,'Encomendas à indústria'],
  [/^Building Permits/,'Licenças de construção'],[/^Housing Starts/,'Construção de casas iniciada'],[/^Existing Home Sales/,'Vendas de casas usadas'],[/^New Home Sales/,'Vendas de casas novas'],[/^Pending Home Sales/,'Vendas de casas pendentes'],
  [/^Trade Balance/,'Balança comercial'],[/^Current Account/,'Balança corrente'],[/^Crude Oil Inventories/,'Inventários de petróleo bruto'],[/^Natural Gas Storage/,'Armazenamento de gás natural'],
  [/^Bank Holiday/,'Feriado bancário'],[/^Money Supply/,'Oferta monetária'],[/Bond Auction$/,'Leilão de obrigações']];
const CAL_SPK=[[/ Speaks$/,' discursa'],[/ Testifies$/,' fala no Congresso'],[/^Fed Chair /,'Presidente da Fed '],[/^ECB President /,'Presidente do BCE '],[/^BOE Gov /,'Governador do BoE '],[/^BOJ Gov /,'Governador do BoJ ']];
const CAL_PER=[[/ m\/m$/,' (Mensal)'],[/ y\/y$/,' (Anual)'],[/ q\/q$/,' (Trimestral)']];
const CAL_CAT=[[/Bond Auction/i,'O'],[/(Rate|Statement|Minutes|Speaks|Press Conference|Monetary Policy|Testifies|FOMC|MPC)/,'C'],[/(CPI|PPI|PCE|Inflation|Price Index|HICP|RPI)/,'I'],
  [/(Employment|Unemployment|Claims|Payroll|Earnings|JOLTS|Claimant|Job)/,'E'],[/(PMI|Confidence|Sentiment|ZEW|ifo|Climate|Empire|Philly|Richmond|Tankan|Survey)/,'S'],[/(Trade Balance|Current Account|Capital Flows|TIC)/,'B'],[/(Money Supply|M2|M3|Credit|Lending|Loans)/,'K']];
function calName(title){ let t=String(title||'').trim(),co=null,per=''; for(const [re,c] of CAL_ADJ) if(re.test(t)){ co=c; t=t.replace(re,''); break; }
  for(const [re,p] of CAL_PER) if(re.test(t)){ per=p; t=t.replace(re,''); break; }
  for(const [re,pt] of CAL_PT) if(re.test(t)){ t=t.replace(re,pt); break; }
  for(const [re,pt] of CAL_SPK) t=t.replace(re,pt);
  return {n:t+per,co}; }
// «0.8%», «29K», «-0.5%», «<0.1%», «1.25B» -> {v,u,d}; vazio -> null
function calNum(s){ const m=/^\s*[<>]?\s*(-?\d+(?:\.(\d+))?)\s*([%KMBT]?)\s*$/.exec(String(s??'')); if(!m) return null; return {v:+m[1],u:m[3]||'',d:m[2]?m[2].length:0}; }
function calId(s){ let h=5381; for(let i=0;i<s.length;i++) h=((h<<5)+h+s.charCodeAt(i))|0; return 'ff'+(h>>>0).toString(36); }
const CAL_F=new Intl.DateTimeFormat('en-CA',{timeZone:CAL_TZ,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
function calLocal(iso){ const ms=Date.parse(iso); if(!isFinite(ms)) return null; const p={}; CAL_F.formatToParts(new Date(ms)).forEach(x=>p[x.type]=x.value); return {day:`${p.year}-${p.month}-${p.day}`,time:`${p.hour}:${p.minute}`}; }
function calFromFF(list,now=new Date().toISOString()){ const out={};
  for(const e of Array.isArray(list)?list:[]){ const L=calLocal(e?.date); if(!L||!e.title) continue; const cur=String(e.country||'').toUpperCase(),{n,co}=calName(e.title);
    const f=calNum(e.forecast),v=calNum(e.previous),u=(f||v)?.u||'',d=Math.max(f?.d??0,v?.d??0),cat=(CAL_CAT.find(([re])=>re.test(e.title))||[,'A'])[1];
    const row=[L.time,cur,co||CAL_CO[cur]||cur,n,CAL_IMP[e.impact]??0,cat,null,f?f.v:null,v?v.v:null,u,0,/(Unemployment|Claims|Claimant)/.test(e.title)?-1:1,null,d];
    ((out[L.day] ||= {items:{},updatedAt:now}).items)[calId(e.date+'|'+cur+'|'+e.title)]=row; }
  return out; }
// junta dias novos aos que já existem: os dias do feed substituem os antigos, mas guardam um valor real que já lá estivesse
function calMerge(old,neu){ const o={...old}; for(const [day,doc] of Object.entries(neu)){ const prev=old?.[day]?.items||{},items={};
    for(const [id,r] of Object.entries(doc.items)){ const p=prev[id]; items[id]=p&&p[6]!=null?Object.assign([...r],{6:p[6]}):r; } o[day]={items,updatedAt:doc.updatedAt}; } return o; }

if(typeof module!=='undefined') module.exports={calFromFF,calMerge,calName,calNum,calId,calLocal};
