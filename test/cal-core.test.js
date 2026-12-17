const test=require('node:test'),assert=require('node:assert');
const C=require('../src/cal-core.js');
const ev=(o)=>({title:'CPI m/m',country:'USD',date:'2026-11-24T08:30:00-05:00',impact:'High',forecast:'0.3%',previous:'0.2%',...o});
test('impacto em estrelas: High 3, Medium 2, Low 1, Holiday 0',()=>{
  const imp=i=>Object.values(Object.values(C.calFromFF([ev({impact:i})]))[0].items)[0][4];
  assert.deepStrictEqual(['High','Medium','Low','Holiday','Non-Economic'].map(imp),[3,2,1,0,0]); });
test('hora de Lisboa no inverno e no verão',()=>{
  assert.deepStrictEqual(C.calLocal('2026-11-24T08:30:00-05:00'),{day:'2026-11-24',time:'13:30'});
  assert.deepStrictEqual(C.calLocal('2026-07-03T08:30:00-04:00'),{day:'2026-07-03',time:'13:30'});
  assert.deepStrictEqual(C.calLocal('2026-11-22T19:00:00-05:00'),{day:'2026-11-23',time:'00:00'}); });
test('números e unidades',()=>{
  assert.deepStrictEqual(C.calNum('29K'),{v:29,u:'K',d:0}); assert.deepStrictEqual(C.calNum('-0.5%'),{v:-0.5,u:'%',d:1});
  assert.deepStrictEqual(C.calNum('<0.1%'),{v:0.1,u:'%',d:1}); assert.strictEqual(C.calNum(''),null); assert.strictEqual(C.calNum(undefined),null); });
test('nomes em português, país pelo prefixo e recurso em inglês',()=>{
  assert.deepStrictEqual(C.calName('CPI m/m'),{n:'IPC (Mensal)',co:null});
  assert.deepStrictEqual(C.calName('German ifo Business Climate'),{n:'Clima empresarial Ifo',co:'Alemanha'});
  assert.strictEqual(C.calName('Fed Chair Powell Speaks').n,'Presidente da Fed Powell discursa');
  assert.strictEqual(C.calName('Crude Oil Inventories').n,'Inventários de petróleo bruto');
  assert.strictEqual(C.calName('Some New Thing').n,'Some New Thing'); });
test('linha no formato do site, categoria, polaridade e id estável',()=>{
  const d=C.calFromFF([ev(),ev({title:'Unemployment Claims',impact:'Medium',forecast:'215K',previous:'220K'})],'X');
  const day=d['2026-11-24'],rows=Object.values(day.items);
  assert.deepStrictEqual(rows[0],['13:30','USD','E.U.A.','IPC (Mensal)',3,'I',null,0.3,0.2,'%',0,1,null,1]);
  assert.strictEqual(rows[1][5],'E'); assert.strictEqual(rows[1][11],-1); assert.strictEqual(day.updatedAt,'X');
  assert.strictEqual(Object.keys(d['2026-11-24'].items)[0],Object.keys(C.calFromFF([ev()])['2026-11-24'].items)[0]); });
test('fundir guarda o valor real que já existia',()=>{
  const n=C.calFromFF([ev()],'X'),id=Object.keys(n['2026-11-24'].items)[0],old={'2026-11-24':{items:{[id]:['13:30','USD','E.U.A.','IPC',3,'I',0.4]}},'2026-11-01':{items:{a:[1]}}};
  const m=C.calMerge(old,n); assert.strictEqual(m['2026-11-24'].items[id][6],0.4); assert.ok(m['2026-11-01']); });
