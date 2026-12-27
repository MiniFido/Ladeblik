"use strict";

const months = ['Januar','Februar','Marts','April','Maj','Juni','Juli','August','September','Oktober','November','December'];
const emptyMonths = () => Array(12).fill(null);
const emptyYear = () => ({kwh:emptyMonths(), bill:emptyMonths(), providers:[], selected:null, plan:'box'});
const emptyRatesYear = () => ({subscription:emptyMonths(), subscriptionNoBox:emptyMonths(), surcharge:emptyMonths()});
const defaultRates = () => ({version:1, repo:'', branch:'main', years:{}});
const startYear = 2027;
const seedData = () => ({version:1, year:startYear, years:{[startYear]:emptyYear()}});
const hasContent = y => !!y && (y.providers.length>0 || y.kwh.some(v=>v!==null) || y.bill.some(v=>v!==null));
const digits = { kwh:3, bill:2, unit:4, flat:2 };
const fmtCache = new Map();
function fmt(n,min=2,max=min,group=true) {
  if(n==null || !Number.isFinite(n)) return '–';
  const key = [min,max,group].join(',');
  if(!fmtCache.has(key)) fmtCache.set(key,new Intl.NumberFormat('da-DK',{minimumFractionDigits:min,maximumFractionDigits:max,useGrouping:group}));
  return fmtCache.get(key).format(n);
}
const writeNumber = (n,type) => n==null ? '' : fmt(n,type==='kwh'?1:2,digits[type],false);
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
  if(!/^(\d+\.?\d*|\.\d+)$/.test(s) || (s.split('.')[1]||'').length>precision || Number(s)>999999) return NaN;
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
    years[key]={kwh:validateSeries(data.kwh,'kwh',fail),bill:validateSeries(data.bill,'bill',fail),providers,
      selected:ids.has(data.selected)?data.selected:null,plan};
  }
  return {version:1,year:input.year,years};
}
function validateRates(input) {
  const fail=()=>{throw new Error('Ugyldig satsfil');};
  if(!input || typeof input!=='object' || input.version!==1 || !input.years || typeof input.years!=='object' || Array.isArray(input.years)) fail();
  const repo = input.repo==null ? '' : String(input.repo).trim();
  if(repo && !/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repo)) fail();
  const branch = input.branch==null || !String(input.branch).trim() ? 'main' : String(input.branch).trim();
  if(!/^[a-zA-Z0-9._\/-]+$/.test(branch)) fail();
  const years={};
  for(const [key,data] of Object.entries(input.years)) {
    if(!validYear(+key)||String(+key)!==key||!data||typeof data!=='object') fail();
    years[key]={
      subscription:validateSeries(data.subscription,'bill',fail),
      subscriptionNoBox:data.subscriptionNoBox==null ? emptyMonths() : validateSeries(data.subscriptionNoBox,'bill',fail),
      surcharge:validateSeries(data.surcharge,'unit',fail)
    };
  }
  return {version:1, repo, branch, years};
}
function readRates(text) {
  return validateRates(JSON.parse(text.replace(/^\uFEFF/,'')));
}
function exportRates(current) {
  const clean = validateRates(current);
  const sortedYears = {};
  for(const k of Object.keys(clean.years).sort((a,b)=>Number(a)-Number(b))) sortedYears[k] = clean.years[k];
  return JSON.stringify({version:1, repo:clean.repo, branch:clean.branch, years:sortedYears}, null, 2) + '\n';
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
    version:1, repo:'', branch:'main',
    years:{
      [startYear]:{
        subscription:Array(12).fill(849),
        subscriptionNoBox:Array(12).fill(999),
        surcharge:[0.17,0.12,0.14,0.08,0.10,0.12,0.13,0.08,0.11,0.14,0.14,0.18]
      }
    }
  });
}
if(typeof module!=='undefined') module.exports={
  exampleData,exampleRates,readBackup,exportBackup,mergeYears,clearYear,hasContent,summary,comparison,
  cents,otherCost,readNumber,writeNumber,seedData,effective,emptyYear,emptyRatesYear,defaultRates,
  validate,validateRates,readRates,exportRates,autoBill,resolvedBill,subscriptionFor,fmt
};
