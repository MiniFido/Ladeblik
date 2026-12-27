"use strict";

const RAW_ID = '__raw__';
const months = ['Januar','Februar','Marts','April','Maj','Juni','Juli','August','September','Oktober','November','December'];
const emptyMonths = () => Array(12).fill(null);
const emptySpot = () => ({DK1:emptyMonths(), DK2:emptyMonths()});
const defaultDsoList = () => [
  {id:'radius', name:'Radius Elnet', area:'DK2', summer:0.1327, winter:0.1327},
  {id:'cerius', name:'Cerius', area:'DK2', summer:0.1442, winter:0.1442},
  {id:'n1', name:'N1', area:'DK1', summer:0.1099, winter:0.1099},
  {id:'trefor', name:'TREFOR El-net', area:'DK1', summer:0.0536, winter:0.0536},
  {id:'dinel', name:'Dinel', area:'DK1', summer:0.0769, winter:0.0769},
  {id:'konstant', name:'Konstant Net', area:'DK1', summer:0.062, winter:0.062},
  {id:'vores-elnet', name:'Vores Elnet', area:'DK1', summer:0.0961, winter:0.0961},
  {id:'nord-energi', name:'Nord Energi Net', area:'DK1', summer:0.0914, winter:0.0914},
  {id:'rah', name:'RAH Net', area:'DK1', summer:0.0875, winter:0.0875}
];
const defaultRaw = () => ({
  area:'DK2',
  dsoId:'radius',
  customNet:0.13,
  markup:0.05,
  refund:false,
  publicPct:0,
  publicPrice:3.99,
  monthPublicPct:emptyMonths(),
  monthPublicPrice:emptyMonths()
});
const emptyYear = () => ({kwh:emptyMonths(), bill:emptyMonths(), providers:[], selected:RAW_ID, plan:'box', raw:defaultRaw()});
const emptyRatesYear = () => ({
  subscription:emptyMonths(),
  subscriptionNoBox:emptyMonths(),
  surcharge:emptyMonths(),
  elafgift:0.01,
  elafgiftRefund:0,
  energinet:0.1438,
  spot:emptySpot()
});
const defaultRates = () => ({version:1, repo:'', branch:'main', dso:defaultDsoList(), years:{}});
const startYear = 2026;
const seedData = () => ({version:1, year:startYear, years:{[startYear]:emptyYear()}});
const hasContent = y => !!y && (y.providers.length>0 || y.kwh.some(v=>v!==null) || y.bill.some(v=>v!==null));
const digits = { kwh:3, bill:2, unit:4, flat:2, pct:1 };
const fmtCache = new Map();
function fmt(n,min=2,max=min,group=true) {
  if(n==null || !Number.isFinite(n)) return '–';
  const key = [min,max,group].join(',');
  if(!fmtCache.has(key)) fmtCache.set(key,new Intl.NumberFormat('da-DK',{minimumFractionDigits:min,maximumFractionDigits:max,useGrouping:group}));
  return fmtCache.get(key).format(n);
}
const writeNumber = (n,type) => n==null ? '' : fmt(n,type==='kwh'?1:type==='pct'?0:2,digits[type],false);
function readNumber(raw,type) {
  const precision=digits[type];
  let s=String(raw).trim().replace(/[\u00A0\u202F ]+/g,'');
  if(s==='') return null;
  if(s.includes(',') && s.includes('.')){
    if(/^\d{1,3}(\.\d{3})+,\d*$/.test(s)) s=s.replaceAll('.','');
    else if(/^\d{1,3}(,\d{3})+\.\d*$/.test(s)) s=s.replaceAll(',','');
    else return NaN;
  } else if(precision===2 && /^\d{1,3}(\.\d{3})+$/.test(s)) s=s.replaceAll('.','');
  s=s.replace(',','.');
  const maxVal = type==='pct' ? 100 : 999999;
  if(!/^(\d+\.?\d*|\.\d+)$/.test(s) || (s.split('.')[1]||'').length>precision || Number(s)>maxVal) return NaN;
  return Number(s);
}
const cents = v => Math.round(v*100);
const total = a => a.length ? a.reduce((acc,v)=>acc+v,0) : null;
const known = v => v!=null;
const monthCount = n => n+' måned'+(n===1?'':'er');

// Calculate Clever One monthly bill: subscription + (kWh * surcharge), rounded once to whole øre.
function subscriptionFor(rateYear, i, plan='box') {
  if(!rateYear) return null;
  return plan==='nobox' ? rateYear.subscriptionNoBox?.[i] : rateYear.subscription?.[i];
}
function autoBill(k, rateYear, i, plan='box') {
  if(!known(k) || !rateYear) return null;
  const sub = subscriptionFor(rateYear, i, plan);
  const sur = rateYear.surcharge?.[i];
  if(!known(sub)) return null;
  if(k===0) return cents(sub)/100;
  if(!known(sur)) return null;
  const product = BigInt(Math.round(k*1000)) * BigInt(Math.round(sur*10000));
  const surCents = Number((product+50000n)/100000n);
  return (cents(sub)+surCents)/100;
}
function resolvedBill(d, i, rateYear=null) {
  const auto = autoBill(d.kwh[i], rateYear, i, d.plan||'box');
  if(known(d.bill[i])) return {value:d.bill[i], mode:'manual', auto};
  if(known(auto)) return {value:auto, mode:'auto', auto};
  return {value:null, mode:'empty', auto:null};
}
function dsoTariff(dsoList, dsoId, customNet, monthIndex) {
  if(dsoId==='custom') return known(customNet) ? customNet : 0;
  const list = Array.isArray(dsoList) && dsoList.length ? dsoList : defaultDsoList();
  const entry = list.find(o=>o.id===dsoId);
  if(!entry) return 0;
  const isSummer = monthIndex>=3 && monthIndex<=8;
  return isSummer ? entry.summer : entry.winter;
}
function rawBreakdown(d, i, rateYear, dsoList, liveSpotYear=null) {
  const raw = d.raw || defaultRaw();
  const area = raw.area==='DK1' ? 'DK1' : 'DK2';
  const liveVal = liveSpotYear?.[area]?.[i];
  const baseVal = rateYear?.spot?.[area]?.[i];
  const spot = known(liveVal) ? liveVal : (known(baseVal) ? baseVal : null);
  const pct = known(raw.monthPublicPct?.[i]) ? raw.monthPublicPct[i] : (raw.publicPct ?? 0);
  const pubPrice = known(raw.monthPublicPrice?.[i]) ? raw.monthPublicPrice[i] : (raw.publicPrice ?? 3.99);
  if(pct===100) {
    return {spot, net:0, markup:0, tax:0, home:null, pct:100, pubPrice, blended:Math.round(pubPrice*10000)/10000};
  }
  if(!known(spot)) return null;
  const net = dsoTariff(dsoList, raw.dsoId, raw.customNet, i);
  const markup = raw.markup ?? 0;
  const elafgift = rateYear?.elafgift ?? 0.01;
  const elafgiftRefund = raw.refund ? (rateYear?.elafgiftRefund ?? 0) : 0;
  const energinet = rateYear?.energinet ?? 0.1438;
  const tax = energinet + Math.max(0, elafgift - elafgiftRefund);
  const home = spot + net + markup + tax;
  const blended = Math.round((home*(1 - pct/100) + pubPrice*(pct/100))*10000)/10000;
  return {spot, net, markup, tax, home, pct, pubPrice, blended};
}
function rawProvider(d, rateYear, dsoList, liveSpotYear=null) {
  const breakdown = months.map((_,i)=>rawBreakdown(d,i,rateYear,dsoList,liveSpotYear));
  return {
    id:RAW_ID,
    name:'Rå elpris',
    type:'unit',
    fee:0,
    isRaw:true,
    rates:breakdown.map(b=>b ? b.blended : null),
    breakdown
  };
}
function summary(d, rateYear=null) {
  const bills = months.map((_,i)=>resolvedBill(d,i,rateYear).value);
  const k = d.kwh.filter(known), b=bills.filter(known);
  const both=d.kwh.map((v,i)=>i).filter(i=>known(d.kwh[i])&&known(bills[i]));
  const pairedK=total(both.map(i=>Math.round(d.kwh[i]*1000)))/1000;
  const pairedB=total(both.map(i=>cents(bills[i])));
  return {
    kwh: total(k), bills:b.length?total(b.map(cents))/100:null, kCount:k.length, bCount:b.length,
    price:pairedK>0?pairedB/100/pairedK:null, pairedK, n:both.length
  };
}
function effective(d,i,rateYear=null) {
  const b = resolvedBill(d,i,rateYear).value;
  return d.kwh[i]>0 && known(b) ? b/d.kwh[i] : null;
}
// Monetary totals and differences stay in whole øre. Round each charge only once.
function otherCost(k,rate,p) {
  if(rate==null) return null;
  if(p.type==='flat') return cents(rate);
  if(k==null) return null;
  const product=BigInt(Math.round(k*1000))*BigInt(Math.round(rate*10000));
  return Number((product+50000n)/100000n)+cents(p.fee);
}
function comparison(d,p,rateYear=null) {
  const rows=d.kwh.map((k,i)=>{
    const alt=otherCost(k,p.rates[i],p);
    const b=resolvedBill(d,i,rateYear).value;
    const clever=known(b) ? cents(b):null;
    const diff=known(alt)&&known(clever)&&known(k) ? alt-clever:null;
    return {alt,clever,diff};
  });
  const comparable=rows.filter(r=>known(r.diff));
  return {rows, n:comparable.length, alt:total(comparable.map(r=>r.alt)),
    clever:total(comparable.map(r=>r.clever)), diff:total(comparable.map(r=>r.diff))};
}
const validYear=y=>Number.isInteger(y)&&y>=2000&&y<=2100;
function validateSeries(array,type,fail) {
  if(!Array.isArray(array)||array.length!==12||!array.every(v=>v===null||(Number.isFinite(v)&&readNumber(v,type)===v))) fail();
  return array.slice();
}
function validateRaw(input, fail) {
  const def = defaultRaw();
  if(input==null) return def;
  if(typeof input!=='object' || Array.isArray(input)) fail();
  const area = input.area==null ? def.area : input.area;
  if(!['DK1','DK2'].includes(area)) fail();
  const dsoId = input.dsoId==null ? def.dsoId : String(input.dsoId).trim();
  if(!/^[a-zA-Z0-9_-]{1,40}$/.test(dsoId)) fail();
  const num = (v, type, fallback) => {
    if(v==null) return fallback;
    if(!Number.isFinite(v) || readNumber(v,type)!==v) fail();
    return v;
  };
  return {
    area,
    dsoId,
    customNet: num(input.customNet, 'unit', def.customNet),
    markup: num(input.markup, 'unit', def.markup),
    refund: Boolean(input.refund),
    publicPct: num(input.publicPct, 'pct', def.publicPct),
    publicPrice: num(input.publicPrice, 'unit', def.publicPrice),
    monthPublicPct: input.monthPublicPct==null ? emptyMonths() : validateSeries(input.monthPublicPct, 'pct', fail),
    monthPublicPrice: input.monthPublicPrice==null ? emptyMonths() : validateSeries(input.monthPublicPrice, 'unit', fail)
  };
}
function validate(input) {
  const fail=()=>{throw new Error('Ugyldig sikkerhedskopi');};
  if(input?.version!==1||!validYear(input.year)||Array.isArray(input.years)||!input.years?.[input.year]) fail();
  const years={};
  for(const [key,data] of Object.entries(input.years)) {
    if(!validYear(+key)||String(+key)!==key||!Array.isArray(data.providers)) fail();
    const ids=new Set(), names=new Set();
    const providers=data.providers.map(p=>{
      if(!['flat','unit'].includes(p.type)||!Number.isFinite(p.fee)||p.fee!==readNumber(p.fee,'bill')||
        typeof p.name!=='string'||!p.name.trim()||p.name.length>32||typeof p.id!=='string'||!/^[a-zA-Z0-9-]{1,60}$/.test(p.id)||
        ids.has(p.id)||names.has(p.name.toLowerCase())) fail();
      ids.add(p.id); names.add(p.name.toLowerCase());
      return {id:p.id,name:p.name,type:p.type,fee:p.type==='unit'?p.fee:0,rates:validateSeries(p.rates,p.type,fail)};
    });
    const plan = data.plan==null ? 'box' : data.plan;
    if(!['box','nobox'].includes(plan)) fail();
    const selected = data.selected===RAW_ID ? RAW_ID : (ids.has(data.selected)?data.selected:null);
    years[key]={
      kwh:validateSeries(data.kwh,'kwh',fail),
      bill:validateSeries(data.bill,'bill',fail),
      providers,
      selected,
      plan,
      raw:validateRaw(data.raw,fail)
    };
  }
  return {version:1,year:input.year,years};
}
function validateDsoList(input, fail) {
  if(input==null) return defaultDsoList();
  if(!Array.isArray(input)) fail();
  const ids = new Set();
  return input.map(o=>{
    if(!o || typeof o!=='object') fail();
    const id = String(o.id||'').trim(), name = String(o.name||'').trim();
    const area = o.area==='DK1' ? 'DK1' : (o.area==='DK2' ? 'DK2' : null);
    if(!/^[a-zA-Z0-9_-]{1,40}$/.test(id) || id==='custom' || ids.has(id) || !name || name.length>40 || !area) fail();
    if(!Number.isFinite(o.summer) || readNumber(o.summer,'unit')!==o.summer) fail();
    if(!Number.isFinite(o.winter) || readNumber(o.winter,'unit')!==o.winter) fail();
    ids.add(id);
    return {id, name, area, summer:o.summer, winter:o.winter};
  });
}
function validateRates(input) {
  const fail=()=>{throw new Error('Ugyldig satsfil');};
  if(!input || typeof input!=='object' || input.version!==1 || !input.years || typeof input.years!=='object' || Array.isArray(input.years)) fail();
  const repo = input.repo==null ? '' : String(input.repo).trim();
  if(repo && !/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo)) fail();
  const branch = input.branch==null || !String(input.branch).trim() ? 'main' : String(input.branch).trim();
  if(!/^[a-zA-Z0-9._\/-]+$/.test(branch)) fail();
  const dso = validateDsoList(input.dso, fail);
  const years={};
  const optUnit = (v, fallback) => {
    if(v==null) return fallback;
    if(!Number.isFinite(v) || readNumber(v,'unit')!==v) fail();
    return v;
  };
  for(const [key,data] of Object.entries(input.years)) {
    if(!validYear(+key)||String(+key)!==key||!data||typeof data!=='object') fail();
    const spotIn = data.spot || {};
    years[key]={
      subscription:validateSeries(data.subscription,'bill',fail),
      subscriptionNoBox:data.subscriptionNoBox==null ? emptyMonths() : validateSeries(data.subscriptionNoBox,'bill',fail),
      surcharge:validateSeries(data.surcharge,'unit',fail),
      elafgift:optUnit(data.elafgift, Number(key)<=2025 ? 0.9 : 0.01),
      elafgiftRefund:optUnit(data.elafgiftRefund, Number(key)<=2025 ? 0.89 : 0),
      energinet:optUnit(data.energinet, Number(key)<=2025 ? 0.1688 : 0.1438),
      spot:{
        DK1:spotIn.DK1==null ? emptyMonths() : validateSeries(spotIn.DK1,'unit',fail),
        DK2:spotIn.DK2==null ? emptyMonths() : validateSeries(spotIn.DK2,'unit',fail)
      }
    };
  }
  return {version:1, repo, branch, dso, years};
}
function readRates(text) {
  return validateRates(JSON.parse(text.replace(/^\uFEFF/,'')));
}
function exportRates(current) {
  const clean = validateRates(current);
  const sortedYears = {};
  for(const k of Object.keys(clean.years).sort((a,b)=>Number(a)-Number(b))) sortedYears[k] = clean.years[k];
  return JSON.stringify({version:1, repo:clean.repo, branch:clean.branch, dso:clean.dso, years:sortedYears}, null, 2) + '\n';
}
// Read the original Ladeblik JSON format. Import only years chosen by the visitor.
function readBackup(text){
  return validate(JSON.parse(text.replace(/^\uFEFF/,'')));
}
function exportBackup(current){
  return JSON.stringify(validate(current),null,2);
}
function mergeYears(local, incoming, selected){
  const years={...local.years};
  if(!selected.length) throw Error('Vælg mindst ét år.');
  for(const y of selected){
    if(!validYear(y) || !incoming.years[y]) throw Error('Ukendt år.');
    years[y]=incoming.years[y];
  }
  const year=selected.includes(incoming.year)?incoming.year:Math.max(...selected);
  return validate({version:1,years,year});
}
function clearYear(current){
  return {...current,years:{...current.years,[current.year]:emptyYear()}};
}
// These fictional figures are only used in the separate demo view.
function exampleData(){
  const data=seedData(), y=data.years[startYear];
  y.kwh=[300,225,360,330,265,215,390,310,240,290,355,405];
  y.bill=[900,875,900,875,875,875,900,875,875,890,900,920];
  y.providers=[
    {id:'lyn',name:'Lynladning',type:'unit',fee:0,
      rates:[3.50,3.40,3.35,3.25,3.30,3.25,3.15,3.30,3.20,3.45,3.40,3.55]},
    {id:'fast',name:'Fast pris',type:'flat',fee:0,rates:Array(12).fill(850)}
  ];
  y.selected=y.providers[0].id;
  return data;
}
function exampleRates(){
  return validateRates({
    version:1, repo:'', branch:'main', dso:defaultDsoList(),
    years:{
      [startYear]:{
        subscription:Array(12).fill(849),
        subscriptionNoBox:Array(12).fill(999),
        surcharge:[0.17,0.12,0.14,0.08,0.10,0.12,0.13,0.08,0.11,0.14,0.14,0.18],
        elafgift:0.01,
        elafgiftRefund:0,
        energinet:0.1438,
        spot:{
          DK1:[0.92,0.85,0.74,0.62,0.58,0.61,0.55,0.68,0.79,0.88,1.02,0.96],
          DK2:[0.95,0.88,0.78,0.65,0.60,0.64,0.59,0.72,0.82,0.91,1.05,0.99]
        }
      }
    }
  });
}
if(typeof module!=='undefined') module.exports={
  RAW_ID,exampleData,exampleRates,readBackup,exportBackup,mergeYears,clearYear,hasContent,summary,comparison,
  cents,otherCost,readNumber,writeNumber,seedData,effective,emptyYear,emptyRatesYear,emptySpot,defaultRates,
  defaultRaw,defaultDsoList,validate,validateRates,readRates,exportRates,autoBill,resolvedBill,subscriptionFor,
  dsoTariff,rawBreakdown,rawProvider,fmt
};
