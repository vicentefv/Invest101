const test=require('node:test'),assert=require('node:assert');
const T=require('../src/tv-core.js');
const near=(a,b,e=1e-9)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);

test('médias simples e exponenciais',()=>{
  assert.deepStrictEqual(T.tvSma([1,2,3,4,5],3),[null,null,2,3,4]);
  const e=T.tvEma([1,2,3,4,5],3); assert.strictEqual(e[1],null); near(e[2],2); near(e[3],3); near(e[4],4);
});
test('RSI: só subidas dá 100, só descidas dá 0',()=>{
  assert.strictEqual(T.tvRsi([1,2,3,4,5,6],3).at(-1),100);
  assert.strictEqual(T.tvRsi([6,5,4,3,2,1],3).at(-1),0);
});
test('Bollinger fecha sobre a média quando o preço é constante',()=>{ const b=T.tvBB([5,5,5,5],2,2); assert.strictEqual(b.up[3],5); assert.strictEqual(b.lo[3],5); });
test('MACD de série constante é zero',()=>{ const m=T.tvMacd(Array(60).fill(3),12,26,9); near(m.macd.at(-1),0); near(m.hist.at(-1),0); });
test('estocástico no máximo do intervalo dá 100',()=>{ const h=[1,2,3,4],l=[0,1,2,3],c=[1,2,3,4]; assert.strictEqual(T.tvStoch(h,l,c,3,1,1).k.at(-1),100); });
test('Heikin Ashi: fecho é a média das quatro',()=>{ const r=T.tvHeikin([1],[4],[0],[3]); near(r.c[0],2); near(r.o[0],2); });
test('tempo <-> índice entre velas e no futuro',()=>{ const t=[0,60,120];
  near(T.tvIdx(t,90,60),1.5); near(T.tvIdx(t,240,60),4); near(T.tvIdx(t,-60,60),-1);
  for(const i of [-2,0,0.5,1.25,2,5]) near(T.tvIdx(t,T.tvTime(t,i,60),60),i); });
test('distância a segmento e a raio',()=>{ near(T.tvSegDist(5,1,0,0,10,0),1); near(T.tvSegDist(15,0,0,0,10,0),5); near(T.tvSegDist(15,0,0,0,10,0,[0,1]),0); });
test('pips: iene a 0,01, resto a 0,0001',()=>{ near(T.tvPips('EURUSD',0.0025),25); near(T.tvPips('USDJPY',0.5),50); assert.ok(T.tvFx('GBPUSD')); });
test('forex fecha sexta 17:00 e abre domingo 17:00 em Nova Iorque',()=>{
  assert.strictEqual(T.tvFxOpen(Date.UTC(2026,10,27,21,59)),true);  // sexta 16:59 NY (EST, UTC-5)
  assert.strictEqual(T.tvFxOpen(Date.UTC(2026,10,27,22,1)),false);
  assert.strictEqual(T.tvFxOpen(Date.UTC(2026,10,29,21,59)),false); // domingo 16:59 NY
  assert.strictEqual(T.tvFxOpen(Date.UTC(2026,10,29,22,1)),true);
});
test('sessão de Londres: aberta às 10:00, fecha às 17:00 locais',()=>{ const L={k:'Londres',tz:'Europe/London',o:8,c:17},ms=Date.UTC(2026,10,24,10,0);
  assert.strictEqual(T.tvSessAt(L,ms),true); assert.strictEqual(T.tvSessNext(L,ms),Date.UTC(2026,10,24,17,0));
  assert.strictEqual(T.tvSessNext(L,Date.UTC(2026,10,24,18,0)),Date.UTC(2026,10,25,8,0)); });
test('sessão de Londres à sexta à noite só reabre na segunda',()=>{ const L={k:'Londres',tz:'Europe/London',o:8,c:17};
  assert.strictEqual(T.tvSessNext(L,Date.UTC(2026,10,27,18,0)),Date.UTC(2026,10,30,8,0)); });
test('motor: marcas da escala de preços em passos redondos',()=>{ const {niceTicks}=require('../src/chart-engine.js');
  assert.deepStrictEqual(niceTicks(1.0972,1.1025,5),[1.098,1.099,1.1,1.101,1.102]);
  assert.deepStrictEqual(niceTicks(0,100,4),[0,25,50,75,100]); assert.deepStrictEqual(niceTicks(5,5,4),[]); });
test('faixa provável: preço parado não abre; volatilidade abre com a raiz do tempo',()=>{
  const z=T.tvCone(Array(50).fill(2),4); assert.strictEqual(z.length,5); assert.ok(z.every(p=>p.a===2&&p.b===2));
  const c=[]; for(let i=0;i<101;i++) c.push(100*Math.exp((i%2?1:-1)*0.01)); const r=T.tvCone(c,4,100),s=(k)=>Math.log(r[k].b/r[k].c);
  near(s(4)/s(1),2,1e-9); assert.ok(r[4].b2<r[4].b&&r[4].a2>r[4].a&&r[4].a<r[4].c); });
