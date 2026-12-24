'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  seedData, exampleData, emptyYear, hasContent, readNumber, comparison,
  summary, effective, readBackup, exportBackup, clearYear, mergeYears, otherCost
} = require('./model.js');
const build = require('./build.cjs');

test('2027 starter tomt, og eksemplet er en selvstændig kopi', () => {
  const clean = seedData();
  const example = exampleData();
  assert.equal(clean.year, 2027);
  assert.deepEqual(Object.keys(clean.years), ['2027']);
  assert.deepEqual(clean.years[2027],emptyYear());
  assert.equal(hasContent(clean.years[2027]),false);
  assert.equal(summary(clean.years[2027]).price,null);
  example.years[2027].kwh[0] = 45;
  assert.equal(exampleData().years[2027].kwh[0],300);
  assert.equal(clean.years[2027].kwh[0],null);
});

test('Vejledningens eksempel skifter fra 150 kr. billigere til 200 kr. dyrere', () => {
  const y = exampleData().years[2027];
  const [unit,flat] = y.providers;
  assert.equal(summary(y).price,10660 / 3685);
  assert.equal(effective(y,0),3);
  assert.equal(comparison(y,unit).rows[0].diff,15000);
  assert.equal(comparison(y,unit).diff,167150);
  assert.equal(comparison(y,flat).diff,-46000);
  y.kwh[0] = 200;
  assert.equal(effective(y,0),4.5);
  assert.equal(comparison(y,unit).rows[0].diff,-20000);
});

test('Gennemsnittet er vægtet. Nul og manglende tal behandles forskelligt', () => {
  const y = emptyYear();
  y.kwh.splice(0,5,100,300,0,null,500);
  y.bill.splice(0,4,400,600,50,100);
  assert.equal(effective(y,2),null);
  assert.equal(summary(y).price,1050/400);
  const p = exampleData().years[2027].providers[0];
  p.rates[1] = null;
  assert.equal(comparison(y,p).n,2);
  assert.equal(comparison(y,p).rows[2].diff,-5000);
});

test('Decimalkomma, abonnement, fast pris og afrunding til øre', () => {
  assert.equal(readNumber('1.125,50','bill'),1125.5);
  assert.equal(readNumber('32,125','kwh'),32.125);
  assert.equal(readNumber('3,0001','unit'),3.0001);
  assert.equal(readNumber('','bill'),null);
  assert(Number.isNaN(readNumber('-20','bill')));
  assert.equal(otherCost(150,3.2,{type:'unit',fee:29.95}),50995);
  assert.equal(otherCost(1,2.005,{type:'unit',fee:0}),201);
  assert.equal(otherCost(250,875,{type:'flat',fee:0}),87500);
});

test('En kopi kan redigeres, gemmes og læses igen uden at erstatte andre år', () => {
  const state = exampleData();
  state.years[2028] = emptyYear();
  state.years[2028].kwh[0] = 10;
  const copy = readBackup('\uFEFF'+exportBackup(state));
  assert.deepEqual(copy,state);
  const cleared = clearYear(state);
  assert.equal(hasContent(cleared.years[2027]),false);
  assert.equal(cleared.years[2028].kwh[0],10);
  copy.years[2028].kwh[0] = 25;
  const restored = mergeYears(cleared,copy,[2027]);
  assert.deepEqual(restored,state);
  restored.years[2027].providers[0].rates[4] = 3.125;
  assert.deepEqual(readBackup(exportBackup(restored)),restored);
  assert.throws(()=>mergeYears(cleared,copy,[]));
  assert.throws(()=>mergeYears(cleared,copy,[2030]));
});

test('Ugyldige filer afvises', () => {
  for(const s of ['{','null','{}','[]','{"version":2}']) assert.throws(()=>readBackup(s));
  for (const change of [
    y=>y.kwh.pop(),y=>y.bill[1]=-5,y=>y.kwh[2]=true,y=>y.providers[0].id='"',
    y=>y.providers[0].rates[5]='abc',y=>y.providers[1].fee=-10,
    y=>y.providers[1].name=y.providers[0].name
  ]) {
    const data = exampleData();
    change(data.years[2027]);
    assert.throws(()=>readBackup(JSON.stringify(data)));
  }
});

test('HTML-filen matcher kildekoden og indeholder sine egne ressourcer', () => {
  const html = fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
  assert.equal(html===build(),true,'Kør node src/build.cjs fra projektets rod.');
  assert.doesNotMatch(html,/(?:src|href)="(?!data:)/i);
  assert.doesNotMatch(html.split('<style>')[1].split('</style>')[0],/url\((?!data:)/i);
  assert.equal((html.match(/<script>/g)||[]).length,2);
  assert.match(html,/data:image\/webp;base64/);
  assert.match(html,/SIL OPEN FONT LICENSE/i);
});
