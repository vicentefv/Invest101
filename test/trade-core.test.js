const test=require('node:test'),assert=require('node:assert');
const T=require('../src/trade-core.js');
const ev=o=>({id:'1',t:'2026-12-16T13:30:00Z',cur:'USD',imp:3,name:'Retail Sales',actual:'',forecast:'0.5%',previous:'0.4%',color:'',speech:false,...o});

test('só 2 e 3 estrelas das moedas negociadas, um grupo por minuto',()=>{
  const g=T.trGroups([ev(),ev({imp:1}),ev({cur:'CNY'}),ev({cur:'EUR',imp:2}),ev({cur:'GBP',t:'2026-12-16T13:45:00Z'})]);
  assert.deepStrictEqual(g.map(x=>x.currencies.map(c=>c.cur)),[['USD','EUR'],['GBP']]); });

test('maioria por soma de estrelas, nada é escondido',()=>{
  const g=T.trGroups([ev(),ev({cur:'CAD',imp:2}),ev({cur:'CAD',imp:2})])[0];
  assert.deepStrictEqual(g.currencies.map(c=>[c.cur,c.stars,c.lead]),[['CAD',4,true],['USD',3,false]]);
  assert.strictEqual(g.pairs[0].pair,'USDCAD'); });

test('empate: as duas em destaque; USD sozinho vigia EURUSD',()=>{
  assert.deepStrictEqual(T.trGroups([ev(),ev({cur:'GBP'})])[0].currencies.map(c=>c.lead),[true,true]);
  assert.strictEqual(T.trGroups([ev()])[0].pairs[0].pair,'EURUSD'); });

test('USD sozinho em maioria: o par é EURUSD e a minoria fica ao lado',()=>{
  const g=T.trGroups([ev(),ev(),ev({cur:'CHF',imp:2})])[0];
  assert.deepStrictEqual(g.pairs.map(p=>p.pair),['EURUSD','USDCHF']); });

test('USD forte: EURUSD desce, USDJPY sobe',()=>{
  assert.strictEqual(T.trPairSignal('EURUSD',{USD:1}),'down');
  assert.strictEqual(T.trPairSignal('USDJPY',{USD:1}),'up');
  assert.strictEqual(T.trPairSignal('EURUSD',{USD:1,EUR:1}),'mixed');
  assert.strictEqual(T.trPairSignal('EURUSD',{USD:-1,EUR:1}),'up');
  assert.strictEqual(T.trPairSignal('EURUSD',{}),null); });

test('cor do Investing manda; sem cor compara com o previsto; desemprego é invertido',()=>{
  assert.strictEqual(T.trEventSignal(ev({actual:'0.1%',color:'green'})),1);
  assert.strictEqual(T.trEventSignal(ev({actual:'0.6%'})),1);
  assert.strictEqual(T.trEventSignal(ev({actual:'0.5%'})),0);
  assert.strictEqual(T.trEventSignal(ev({name:'Initial Jobless Claims',actual:'250K',forecast:'230K'})),-1);
  assert.strictEqual(T.trEventSignal(ev()),null); });

test('mesma moeda, sentidos opostos: misto',()=>{
  const g=T.trGroups([ev({actual:'1%',color:'green'}),ev({actual:'0%',color:'red'})])[0];
  assert.strictEqual(g.currencies[0].signal,'mixed'); assert.strictEqual(g.pairs[0].signal,'mixed'); });

test('cenário antes de sair',()=>{
  assert.strictEqual(T.trScenario(ev(),'EURUSD'),'down');
  assert.strictEqual(T.trScenario(ev(),'USDJPY'),'up');
  assert.strictEqual(T.trScenario(ev({name:'Unemployment Rate'}),'EURUSD'),'up');
  assert.strictEqual(T.trScenario(ev({speech:true}),'EURUSD'),null);
  assert.strictEqual(T.trScenario(ev({forecast:''}),'EURUSD'),null);
  assert.strictEqual(T.trScenario(ev({name:'Crude Oil Inventories'}),'EURUSD'),null);
  for(const name of ['EIA Weekly Distillates Stocks','API Weekly Crude Oil Stock','Natural Gas Storage']) assert.strictEqual(T.trScenario(ev({name}),'EURUSD'),null); });

test('dados de fora: forma errada é rejeitada, valores limitados',()=>{
  assert.strictEqual(T.trParse('nada'),null); assert.strictEqual(T.trParse('{"events":1}'),null);
  const d=T.trParse(JSON.stringify({readAt:1,events:[null,ev({imp:9,color:'x"><b>'})]}));
  assert.deepStrictEqual([d.events.length,d.events[0].imp,d.events[0].color],[1,3,'']); });

test('tema pelo nome real do Investing',()=>{
  const cases={juros:['BoE Interest Rate Decision (Dec)','BoE MPC vote cut (Dec)','Deposit Facility Rate (Dec)','ECB Press Conference','RBA Meeting Minutes','FOMC Member Williams Speaks'],
    inflacao:['CPI (YoY) (Nov)','Core PCE Price Index (MoM)','RMPI (MoM) (Nov)','Import Price Index (MoM)','GDP Price Index (QoQ) (Q3)'],
    emprego:['Initial Jobless Claims','Employment Change 3M/3M (MoM) (Oct)','Average Earnings Index +Bonus (Oct)','Wages in euro zone (YoY) (Q3)','Philly Fed Employment (Dec)'],
    consumo:['Core Retail Sales (MoM)','CB Consumer Confidence (Dec)','Personal Spending (MoM)'],
    atividade:['HCOB Germany Manufacturing PMI (Dec)','German Ifo Business Climate Index (Dec)','Philadelphia Fed Manufacturing Index (Dec)','Core Durable Goods Orders (MoM)','German Current Assessment (Dec)'],
    pib:['GDP (QoQ) (Q3)','Atlanta Fed GDPNow (Q4)'], casas:['Building Permits (Nov)','New Housing Price Index (MoM)','Pending Home Sales (MoM)'],
    comercio:['Trade Balance (Oct)','Current Account (Q3)','Foreign Securities Purchases (Oct)'], energia:['Crude Oil Inventories','Natural Gas Storage']};
  for(const [id,names] of Object.entries(cases)) for(const name of names) assert.strictEqual(T.trTopic(ev({name})),id,name);
  assert.strictEqual(T.trTopic(ev({name:'Euro Summit',speech:true})),'discurso');
  for(const [id] of T.TR_MATCH) assert.ok(T.TR_TOPIC[id],id); });

test('grupo separado por tema, a moeda de mais peso primeiro',()=>{
  const g=T.trGroups([ev(),ev({name:'Initial Jobless Claims'}),ev({cur:'CAD',imp:2,name:'CPI (MoM)'})])[0];
  assert.deepStrictEqual(T.trTopics(g).map(t=>[t.id,t.lead]),[['consumo',true],['emprego',true],['inflacao',false]]); });

test('acima ou abaixo do previsto, mesmo quando acima é mau para a moeda',()=>{
  assert.strictEqual(T.trVsForecast(ev({actual:'0.9%'})),'above');
  assert.strictEqual(T.trVsForecast(ev({actual:'-0.1%'})),'below');
  assert.strictEqual(T.trVsForecast(ev({actual:'0.5%'})),'equal');
  assert.strictEqual(T.trVsForecast(ev({actual:'250K',forecast:'230K',name:'Initial Jobless Claims'})),'above');
  assert.strictEqual(T.trVsForecast(ev()),null); });

test('votos do BoE: mais cortes pesa na libra, mais manter não tem lado',()=>{
  assert.strictEqual(T.trScenario(ev({cur:'GBP',name:'BoE MPC vote cut (Dec)',forecast:'5'}),'GBPUSD'),'down');
  assert.strictEqual(T.trScenario(ev({cur:'GBP',name:'BoE MPC vote unchanged (Dec)',forecast:'4'}),'GBPUSD'),null); });
