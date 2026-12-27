'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  RAW_ID, seedData, exampleData, emptyYear, emptyRatesYear, hasContent, readNumber, comparison,
  summary, effective, readBackup, exportBackup, clearYear, mergeYears, otherCost,
  autoBill, resolvedBill, readRates, exportRates, validateRates, defaultDsoList, rawBreakdown, rawProvider
} = require('./model.js');
const build = require('./build.cjs');

test('2026 starter tomt, og eksemplet er en selvstændig kopi', () => {
  const clean = seedData();
  const example = exampleData();
  assert.equal(clean.year, 2026);
  assert.deepEqual(Object.keys(clean.years), ['2026']);
  assert.deepEqual(clean.years[2026],emptyYear());
  assert.equal(hasContent(clean.years[2026]),false);
  assert.equal(summary(clean.years[2026]).price,null);
  example.years[2026].kwh[0] = 45;
  assert.equal(exampleData().years[2026].kwh[0],300);
  assert.equal(clean.years[2026].kwh[0],null);
});

test('Vejledningens eksempel skifter fra 150 kr. billigere til 200 kr. dyrere', () => {
  const y = exampleData().years[2026];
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
  const p = exampleData().years[2026].providers[0];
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
  assert.equal(hasContent(cleared.years[2026]),false);
  assert.equal(cleared.years[2028].kwh[0],10);
  copy.years[2028].kwh[0] = 25;
  const restored = mergeYears(cleared,copy,[2026]);
  assert.deepEqual(restored,state);
  restored.years[2026].providers[0].rates[4] = 3.125;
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
    change(data.years[2026]);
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
  assert.match(html,/id="embeddedRates"/);
});

test('Automatisk beregning ud fra abonnement og energitillæg samt manuel overskrivning', () => {
  const ry = emptyRatesYear();
  ry.subscription[0] = 799;
  ry.subscriptionNoBox[0] = 899;
  ry.surcharge[0] = 0.12;
  ry.subscription[1] = 849;
  ry.subscriptionNoBox[1] = 999;
  ry.surcharge[1] = 1.35;
  ry.subscription[2] = 849;
  ry.subscriptionNoBox[2] = 999;
  ry.surcharge[2] = null;

  assert.equal(autoBill(300, ry, 0, 'box'), 835);
  assert.equal(autoBill(300, ry, 0, 'nobox'), 935);
  assert.equal(autoBill(300, ry, 1, 'box'), 1254);
  assert.equal(autoBill(300, ry, 1, 'nobox'), 1404);
  assert.equal(autoBill(0, ry, 2, 'box'), 849);
  assert.equal(autoBill(0, ry, 2, 'nobox'), 999);
  assert.equal(autoBill(100, ry, 2, 'box'), null);
  assert.equal(autoBill(null, ry, 0, 'box'), null);
  // Afrunding til hele øre
  ry.surcharge[3] = 0.3333;
  ry.subscription[3] = 799;
  assert.equal(autoBill(10, ry, 3), 802.33);

  const y = emptyYear();
  y.kwh[0] = 300;
  y.kwh[1] = 300;
  y.bill[1] = 1200; // manuel overskrivning
  assert.deepEqual(resolvedBill(y, 0, ry), { value: 835, mode: 'auto', auto: 835 });
  y.plan = 'nobox';
  assert.deepEqual(resolvedBill(y, 0, ry), { value: 935, mode: 'auto', auto: 935 });
  y.plan = 'box';
  assert.deepEqual(resolvedBill(y, 1, ry), { value: 1200, mode: 'manual', auto: 1254 });
  assert.equal(summary(y, ry).bills, 2035);
  assert.equal(summary(y, ry).n, 2);
  assert.equal(effective(y, 0, ry), 835 / 300);

  const p = { id: 'ok', name: 'OK', type: 'unit', fee: 0, rates: Array(12).fill(3.5) };
  assert.equal(comparison(y, p, ry).rows[0].diff, 300 * 350 - 83500);
});

test('clever-rates.json er gyldig og kan rundtur-eksporteres', () => {
  const raw = fs.readFileSync(path.join(__dirname, '../clever-rates.json'), 'utf8');
  const parsed = readRates(raw);
  assert.equal(parsed.version, 1);
  assert.equal(parsed.years['2025'].subscription[0], 799);
  assert.equal(parsed.years['2026'].surcharge[10], 1.35);
  assert.equal(parsed.years['2026'].subscription[8], 849);
  assert.deepEqual(readRates(exportRates(parsed)), parsed);
  assert.throws(() => validateRates({ version: 2, years: {} }));
  assert.throws(() => validateRates({ version: 1, repo: 'ugyldig', years: {} }));
});

test('Rå elpris: 00–06 spot, nettarif, tillæg, afgifter/refusion og udeladning med månedsoverskrivning', () => {
  const ry = emptyRatesYear();
  ry.subscription[0] = 799;
  ry.surcharge[0] = 0.1;
  ry.elafgift = 0.9;
  ry.elafgiftRefund = 0.89;
  ry.energinet = 0.1688;
  ry.spot.DK2[0] = 1.0; // inkl. moms
  ry.spot.DK2[1] = 1.0;
  ry.spot.DK1[0] = 0.8;

  const y = emptyYear();
  y.kwh[0] = 300;
  y.kwh[1] = 300;
  y.selected = RAW_ID;
  y.raw.area = 'DK2';
  y.raw.dsoId = 'radius'; // 0.1327
  y.raw.markup = 0.05;
  y.raw.refund = false;
  y.raw.publicPct = 20;
  y.raw.publicPrice = 3.99;
  // Overskriv februar til 50% udeladning til 4,50 kr./kWh
  y.raw.monthPublicPct[1] = 50;
  y.raw.monthPublicPrice[1] = 4.5;

  const dso = defaultDsoList();
  const bJan = rawBreakdown(y, 0, ry, dso);
  // Hjemme: 1.0 + 0.1327 + 0.05 + (0.1688 + 0.90) = 2.2515
  assert.equal(Math.round(bJan.home * 10000) / 10000, 2.2515);
  // Blended (80% hjemme + 20% à 3.99): 2.2515*0.8 + 3.99*0.2 = 2.5992
  assert.equal(bJan.blended, 2.5992);

  // Med elafgiftsrefusion (-0.89)
  y.raw.refund = true;
  const bJanRef = rawBreakdown(y, 0, ry, dso);
  // Hjemme: 2.2515 - 0.89 = 1.3615
  assert.equal(Math.round(bJanRef.home * 10000) / 10000, 1.3615);

  // Februar bruger månedens egen ude-% (50%) og ude-pris (4,50)
  const bFebRef = rawBreakdown(y, 1, ry, dso);
  assert.equal(bFebRef.pct, 50);
  assert.equal(bFebRef.pubPrice, 4.5);
  assert.equal(bFebRef.blended, 2.9308);

  // Clever-regningen påvirkes IKKE af udeladning (stadig 799 + 300*0,1 = 829 kr.)
  const rp = rawProvider(y, ry, dso);
  const cmp = comparison(y, rp, ry);
  assert.equal(cmp.rows[0].clever, 82900);
  assert.equal(cmp.rows[0].alt, Math.round(300 * bJanRef.blended * 100));
});

test('parseCleverSurcharges udtrækker SurchargeCleverOne korrekt fra NUXT_DATA', () => {
  const { parseCleverSurcharges } = require('./fetch-clever.cjs');
  const payload = [
    'delivery_cleverdk.energy_surcharges.SurchargeCleverOne',
    '2026-11-01',
    1.345,
    '2026-10-01',
    0.619,
    { source_full_name: 0, from: 1, value: 2 },
    { source_full_name: 0, from: 3, value: 4 }
  ];
  const html = `<script id="__NUXT_DATA__">${JSON.stringify(payload)}</script>`;
  const res = parseCleverSurcharges(html);
  assert.equal(res['2026'][10], 1.35);
  assert.equal(res['2026'][9], 0.62);
  assert.equal(res['2026'][0], null);
});
