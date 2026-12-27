"use strict";

const $=id=>document.getElementById(id);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const paths={
  link:'M10 13a5 5 0 0 0 7.5.5l4-4a5 5 0 0 0-7-7l-2.3 2.3 M14 11a5 5 0 0 0-7.5-.5l-4 4a5 5 0 0 0 7 7l2.3-2.3',
  reset:'M3 11a9 9 0 1 1 2.4 7M3 4v7h7',
  chart:'M4 20V4m0 16h17M8 15l4-5 3 2 6-7',
  lock:'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2M7 10V7a5 5 0 0 1 10 0v3M12 14v3',
  check:'M5 12l4 4L19 6',
  saved:'M22 11v1a10 10 0 1 1-5.8-9.1 M8 11.5l4 4 10-11',
  down:'m6 9 6 6 6-6',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 4.7 2.46c-1 .65-1.7 1-1.7 2.54 M12 17h.01',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 11v5m0-9v.15',
  calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4m8-4v4',
  bolt:'M13.5 2 3.8 13h7.1L10 22l10.2-12H13z',
  wallet:'M19 8V5a1 1 0 0 0-1.3-1L5 6.1Q3 6.5 3 8.5v10Q3 21 5.5 21h13Q21 21 21 18.5V10q0-2-2-2H3.5M21 12h-4a2.5 2.5 0 0 0 0 5h4',
  gauge:'M4 19a10 10 0 1 1 16 0zM12 15l4-6 M5 13h1m1-5 .7.7M12 6v1m6 6h1',
  plus:'M12 4v16M4 12h16',
  download:'M4 15v4q0 1.5 1.5 1.5h13Q20 20.5 20 19v-4M12 3v12m-5-5 5 5 5-5',
  upload:'M4 15v4q0 1.5 1.5 1.5h13Q20 20.5 20 19v-4M12 16V3m-5 5 5-5 5 5',
  grid:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M3 9h18M3 15h18M10 9v12',
  close:'m6 6 12 12M6 18 18 6',
  edit:'M16 4l4 4M4 16 17 3Q18.5 1.5 21 4q1.5 1.5 0 3L8 20l-5 1z',
  delete:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
  below:'M3 5l7 7 4-4 7 9m-6 0h6v-6',
  above:'M3 18l7-7 4 4 7-9m-6 0h6v6',
  balance:'M4 6h16m-8-3v18m-5 0h10M5 6l-4 9a5 5 0 0 0 8 0L5 6m14 0-4 9a5 5 0 0 0 8 0l-4-9M1 15h8m6 0h8',
  sliders:'M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3M1 14h6m2-6h6m2 8h6',
  copy:'M9 9h10q2 0 2 2v8q0 2-2 2H9q-2 0-2-2v-8q0-2 2-2M5 15H4q-2 0-2-2V5q0-2 2-2h8q2 0 2 2v1',
  external:'M15 3h6v6M10 14 21 3M18 13v6q0 2-2 2H5q-2 0-2-2V8q0-2 2-2h6'
};
const icon=(name,size=18)=>'<svg width="'+size+'" height="'+size+'" class="icon i-'+name+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
document.querySelectorAll('i[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon));
const money=v=>known(v)?fmt(v)+' kr.':'–';
const kwhText=v=>fmt(v,1,3);
const unitText=v=>known(v)?fmt(v)+' kr./kWh':'–';
const pathPrefix=location.pathname.replace(/\/index\.html$/i,'/');
const storageKey='ladeblik.public.1:'+pathPrefix;
const ratesStorageKey='ladeblik.rates.1:'+pathPrefix;
const demo=new URLSearchParams(location.search).get('demo')==='1';
const publicPage=['https:','http:'].includes(location.protocol);
$('share').hidden=!publicPage;
for(const id of ['saved','files','privacy','dataInfo','tryDemo']) $(id).hidden=demo;
for(const id of ['demoLabel','demoNotice','exitDemo']) $(id).hidden=!demo;
let state=demo?exampleData():seedData(), blockWrites=false, toastTimer, editingId, pendingImport=null;
let revision=null, writeIssue=false;

function loadEmbeddedRates(){
  try{
    const el=$('embeddedRates');
    if(el && el.textContent.trim()) return readRates(el.textContent);
  }catch{}
  return defaultRates();
}
const cloneRates=r=>validateRates(JSON.parse(JSON.stringify(r)));
let baseRates=demo?exampleRates():loadEmbeddedRates();
let rates=cloneRates(baseRates);
let hasLocalRates=false, adminYear=state.year;

if(!demo){
  try{
    revision=localStorage.getItem(storageKey);
    if(revision!==null) state=readBackup(revision);
  }catch(e){ blockWrites=true; }
  try{
    const savedRates=localStorage.getItem(ratesStorageKey);
    if(savedRates!==null){
      rates=readRates(savedRates);
      hasLocalRates=exportRates(rates)!==exportRates(baseRates);
    }
  }catch{}
}
const d=()=>state.years[state.year];
const active=()=>d().providers.find(p=>p.id===d().selected);
const currentRatesYear=()=>rates.years[String(state.year)]||null;
const ensureRatesYear=y=>{
  const k=String(y);
  if(!rates.years[k]) rates.years[k]=emptyRatesYear();
  return rates.years[k];
};
function syncAdminBadge(){
  $('adminBtn')?.classList.toggle('has-local',hasLocalRates);
}
function saveLocalRates(){
  hasLocalRates=exportRates(rates)!==exportRates(baseRates);
  syncAdminBadge();
  if(demo) return;
  try{
    if(hasLocalRates) localStorage.setItem(ratesStorageKey,exportRates(rates));
    else localStorage.removeItem(ratesStorageKey);
  }catch{}
}
function detectGitHubRepo(){
  if(rates.repo) return rates.repo;
  const host=location.hostname.toLowerCase();
  if(host.endsWith('.github.io')){
    const owner=host.slice(0,-'.github.io'.length);
    const seg=location.pathname.split('/').filter(Boolean)[0];
    if(owner && seg) return owner+'/'+seg;
  }
  return '';
}
async function fetchRemoteRates(){
  if(demo || !publicPage) return;
  for(const url of ['./clever-rates.json','../clever-rates.json']){
    try{
      const res=await fetch(url,{cache:'no-store'});
      if(!res.ok) continue;
      const incoming=readRates(await res.text());
      baseRates=incoming;
      if(!hasLocalRates){
        rates=cloneRates(baseRates);
        refresh();
      } else {
        hasLocalRates=exportRates(rates)!==exportRates(baseRates);
        syncAdminBadge();
      }
      return;
    }catch{}
  }
}

function save(){
  if(demo) return;
  let ok=false;
  try {
    if(!blockWrites){
      if(localStorage.getItem(storageKey)!==revision) blockWrites=true;
      else {
        const updated=JSON.stringify(state);
        localStorage.setItem(storageKey,updated);
        revision=updated;
        ok=true;
      }
    }
  } catch(e) {}
  writeIssue=!ok;
  $('storageNotice').hidden=ok;
  $('storageNotice').textContent=ok?'':'Automatisk lagring er sat på pause. Vælg Gem fil, før du lukker siden. Kontrollér også, om siden er åben i en anden fane.';
  $('saved').innerHTML=icon(ok?'saved':'info',17)+'<span>'+(ok?'Gemt lokalt':'Ikke gemt')+'</span>';
  $('saved').classList.toggle('warn',!ok);
  $('saved').setAttribute('aria-label',ok?'Gemt i denne browser':'Kunne ikke gemme i denne browser');
}
function toast(message){
  clearTimeout(toastTimer);
  $('toast').hidden=false; $('toast').textContent=message;
  toastTimer=setTimeout(()=>$('toast').hidden=true,3500);
}
function rowField(i,key,type,label,unit){
  let n, isAuto=false;
  if(key==='rate') n=active().rates[i];
  else if(key==='bill'){
    const rb=resolvedBill(d(),i,currentRatesYear());
    n=rb.value; isAuto=rb.mode==='auto';
  } else n=d()[key][i];
  return `<label class="field${isAuto?' auto-field':''}"><input inputmode="decimal" autocomplete="off" spellcheck="false" maxlength="16" type="text" data-type="${type}" data-key="${key}" data-index="${i}" aria-label="${esc(months[i]+' · '+label)}" value="${writeNumber(n,type)}" placeholder="–"><span>${unit}</span></label>`;
}
const pickProvider=()=>`<label class="picker compare-choice"><select id="choose" aria-label="Sammenlign med">
  <option value="">Kun Clever</option>${d().providers.map(p=>`<option value="${p.id}"${active()===p?' selected':''}>Clever og ${esc(p.name)}</option>`).join('')}</select>${icon('down')}</label>`;
function drawTable(){
  const p=active(), rateUnit=p?.type==='unit'?'kr./kWh':'kr.';
  $('sheet').classList.toggle('comparing',!!p);
  $('providerChoice').innerHTML=d().providers.length ? pickProvider()+(p?`<button class="icon-btn" data-action="edit" data-id="${p.id}" aria-label="Redigér udbyder" title="Redigér udbyder">${icon('edit',16)}</button>`:'') : '<span class="plan">'+icon('bolt',16)+' Clever One · '+(d().plan==='nobox'?'uden ladeboks':'med ladeboks')+'</span>';
  if($('choose')) $('choose').onchange=e=>selectProvider(e.target.value||null);
  const hint='<button class="hint" data-action="help" aria-label="Sådan beregnes prisen" title="Sådan beregnes prisen">'+icon('info',15)+'</button>';
  const main=`<table>
    <thead><tr><th scope="col">Måned</th>
    <th scope="col">Opladet<span class="mobile-unit">kWh</span></th>
    <th scope="col">${p?'Clever':'<span class="big">Betalt til </span>Clever'}<span class="mobile-unit">kr.</span></th>
    ${p?`<th scope="col"><span class="colname" title="${esc(p.name)}">${esc(p.name)}</span><span class="unit-type">${rateUnit}</span></th>
    <th scope="col">Clever er</th>`:`<th scope="col">Pris pr. kWh ${hint}</th>`}
    </tr></thead><tbody>`+
  months.map((month,i)=>`<tr>
    <th scope="row"><span class="full-month">${month}</span><span class="short-month">${month.slice(0,3)}</span></th>
    <td class="energy"><span class="mob-title">Opladet · kWh</span>${rowField(i,'kwh','kwh','Opladet i kWh','kWh')}</td>
    <td class="paid"><span class="mob-title">Clever · kr.</span>${rowField(i,'bill','bill','Betalt til Clever i kr.','kr.')}<span class="rate-meta" id="billMeta${i}"></span>${p?`<span class="detail" id="price${i}"></span>`:''}</td>
    ${p?`<td class="other"><span class="mob-title">${esc(p.name)} · ${rateUnit}</span>${rowField(i,'rate',p.type,p.name+' i '+rateUnit,rateUnit)}<span class="detail" id="other${i}"></span></td>
    <td class="verdict" id="diff${i}"></td>`:`<td class="result" id="price${i}"></td>`}
  </tr>`).join('')+`</tbody><tfoot id="totals"></tfoot></table>`;
  $('tableSlot').innerHTML=main;
  $('monthNote').innerHTML=`<button data-action="help">${icon('info',16)}Sådan regner vi</button>
    <button data-action="csv" title="Hent ${state.year} som CSV til Excel">${icon('grid',16)}Hent CSV</button>
    <button data-action="reset" title="Start forfra i det valgte år">${icon('reset',16)}Nulstil ${state.year}</button>`;
}
const tone=n=>!n?'same':n>0?'cheaper':'dearer';
function verdict(n) {
  if(!known(n)) return '<span class="muted">–</span>';
  if(!n) return '<span class="same">Samme pris</span>';
  return `<span class="outcome ${tone(n)}"><b>${money(Math.abs(n)/100)}</b> ${n>0?'billigere':'dyrere'}</span>`;
}
function refresh(){
  const ry=currentRatesYear(), s=summary(d(),ry), p=active(), c=p&&comparison(d(),p,ry);
  const reset=$('monthNote').querySelector('[data-action="reset"]');
  if(demo){
    reset.textContent='Gendan eksempel';
    reset.title='Hent de oprindelige eksempeltal igen';
  } else reset.disabled=!hasContent(d());
  $('mobileNote').textContent=s.n&&(s.n!==s.kCount||s.n!==s.bCount)?'Gennemsnittet bygger på '+monthCount(s.n)+' med begge tal.':'';
  ['totalKwh','totalBill','average'].forEach((id,i)=>{
    const value=[kwhText(s.kwh),fmt(s.bills),fmt(s.price)][i];
    $(id).classList.toggle('compact',value.length>(i===0?8:9));
  });
  $('totalKwh').textContent=kwhText(s.kwh??0);
  $('totalBill').textContent=fmt(s.bills??0);
  $('average').textContent=fmt(s.price);
  $('kwhNote').textContent=s.kCount?monthCount(s.kCount):'Ingen opladninger';
  $('billNote').textContent=s.bCount?monthCount(s.bCount):'Ingen betalinger';
  $('avgNote').textContent=s.pairedK?'Baseret på '+kwhText(s.pairedK)+' kWh':'Afventer kWh og beløb';
  months.forEach((m,i)=>{
    const rb=resolvedBill(d(),i,ry);
    const billInput=$('tableSlot').querySelector('[data-key="bill"][data-index="'+i+'"]');
    if(billInput){
      if(document.activeElement!==billInput) billInput.value=writeNumber(rb.value,'bill');
      billInput.closest('.field')?.classList.toggle('auto-field',rb.mode==='auto');
    }
    const meta=$('billMeta'+i);
    if(meta){
      if(rb.mode==='auto'){
        const sub=subscriptionFor(ry,i,d().plan||'box'), sur=ry.surcharge[i];
        const surLabel=d().kwh[i]===0&&!known(sur)?'0,00':fmt(sur,2,4);
        meta.innerHTML=`<span class="auto-tag" title="Automatisk beregnet ud fra abonnement og energitillæg">Auto: ${fmt(sub,0,2)} + ${surLabel} kr./kWh</span>`;
      } else if(rb.mode==='manual' && known(rb.auto)){
        meta.innerHTML=`<span class="manual-tag">Manuel</span><button type="button" class="auto-reset" data-action="reset-bill" data-index="${i}" title="Brug automatisk beregning (${fmt(rb.auto)} kr.)">↺ Auto</button>`;
      } else {
        meta.innerHTML='';
      }
    }
    const price=effective(d(),i,ry), elt=$('price'+i);
    elt.innerHTML=p?unitText(price):known(price)?fmt(price)+' <span>kr.</span>':'<span class="muted">–</span>';
    if(p){
      const o=c.rows[i];
      $('other'+i).textContent=p.type==='flat'?unitText(d().kwh[i]>0 && known(o.alt)?o.alt/100/d().kwh[i]:null):known(o.alt)?money(o.alt/100):'–';
      $('diff'+i).innerHTML=verdict(o.diff);
    }
  });
  $('totals').innerHTML=p ?
    `<tr><th scope="row">I alt<span class="detail">${monthCount(c.n)}</span></th><td></td><td>${c.n?money(c.clever/100):'–'}</td><td>${c.n?money(c.alt/100):'–'}</td><td>${verdict(c.diff)}</td></tr>`:
    `<tr><th scope="row">I alt</th><td>${kwhText(s.kwh)} <span>kWh</span></td><td>${money(s.bills)}</td><td>${money(s.price)}</td></tr>`;
  drawComparison();
  drawGraph();
  syncAdminBadge();
}
function render(persist=true){
  const y=state.year;
  const allYears=[...Object.keys(state.years),...Object.keys(rates.years)].map(Number);
  const min=Math.max(2000,Math.min(startYear-3,y-2,...allYears));
  const max=Math.min(2100,Math.max(startYear+5,y+2,...allYears));
  $('year').innerHTML=Array.from({length:max-min+1},(_,i)=>'<option'+(min+i===y?' selected':'')+'>'+(min+i)+'</option>').join('');
  if($('plan')) $('plan').value=d().plan||'box';
  drawTable(); refresh(); if(persist) save();
}
function selectProvider(id){
  d().selected=id; drawTable(); refresh(); save();
}
function problem(type) { return 'Brug et tal fra 0 til 999.999 med højst '+digits[type]+' decimaler.'; }
$('tableSlot').addEventListener('focusin',e=>{
  if(e.target.matches('input')){ e.target.dataset.before=e.target.value; e.target.select(); }
});
$('tableSlot').addEventListener('input',e=>{
  const field=e.target;
  const {key,index,type}=field.dataset;
  if(!key) return;
  const val=readNumber(field.value,type), bad=Number.isNaN(val);
  field.setAttribute('aria-invalid',String(bad));
  if(bad) {field.title=problem(type); return;}
  field.title='';
  const series=key==='rate'?active().rates:d()[key];
  series[index]=val;
  save();refresh();
});
$('tableSlot').addEventListener('focusout',e=>{
  const field=e.target, {key,index,type}=field.dataset;
  if(!key) return;
  if(field.getAttribute('aria-invalid')==='true'){
    const original=readNumber(field.dataset.before||'',type);
    if(!Number.isNaN(original)){ (key==='rate'?active().rates:d()[key])[index]=original; save();refresh(); }
    toast('Tallet blev ikke gemt. '+problem(type));
    field.removeAttribute('aria-invalid');
    field.title='';
  }
  const val=key==='bill'?resolvedBill(d(),+index,currentRatesYear()).value:(key==='rate'?active().rates:d()[key])[index];
  field.value=writeNumber(val,type);
});
$('tableSlot').addEventListener('keydown',e=>{
  if(!e.target.dataset.key||!['Enter','ArrowDown','ArrowUp'].includes(e.key)) return;
  e.preventDefault();
  const next=+e.target.dataset.index+(e.key==='ArrowUp'||e.shiftKey?-1:1);
  const field=$('tableSlot').querySelector('[data-key="'+e.target.dataset.key+'"][data-index="'+next+'"]');
  if(field) field.focus(); else e.target.blur();
});
$('year').onchange=e=>{
  state.year=+e.target.value;
  state.years[state.year]??=emptyYear();
  render();
};
$('plan').onchange=e=>{
  d().plan=e.target.value==='nobox'?'nobox':'box';
  drawTable(); refresh(); save();
};
$('measure').onchange=drawGraph;

// Preserve gaps for missing months and keep each segment within its two values.
function graphPath(points) {
  let prev=null, out=[];
  for(const pt of points){
    if(!pt){prev=null; continue;}
    const [x,y]=pt;
    if(!prev) out.push({from:x,to:x,line:'M'+x+' '+y});
    else {
      const part=out[out.length-1], dx=(x-prev[0])*0.38;
      part.line+=' C'+(prev[0]+dx)+' '+prev[1]+' '+(x-dx)+' '+y+' '+x+' '+y;
      part.to=x;
    }
    prev=pt;
  }
  return out;
}
function drawGraph(){
  const m=$('measure').value, ry=currentRatesYear();
  const title={kwh:'Forbrug',bill:'Betaling',price:'Pris pr. kWh'};
  $('graphTitle').textContent=title[m];
  const p=active(), second=p&&m!=='kwh';
  const unit={kwh:'kWh',price:'kr./kWh',bill:'kr.'}[m], print=v=>known(v)?(m==='kwh'?kwhText(v):fmt(v))+' '+unit:'–';
  const datasets=[{values:months.map((_,i)=>m==='price'?effective(d(),i,ry):m==='bill'?resolvedBill(d(),i,ry).value:d().kwh[i]),label:'Clever',color:'#26d8ed'}];
  if(second){
    const c=comparison(d(),p,ry);
    const values=c.rows.map(({alt},i)=>alt==null?null:m==='bill'?alt/100:d().kwh[i]>0?alt/100/d().kwh[i]:null);
    datasets.push({values,label:p.name,color:'#b298ff'});
  }
  const numbers=datasets.flatMap(o=>o.values).filter(known);
  const el=$('plot');
  const w=Math.max(210,el.clientWidth),h=el.clientHeight||212;
  if(!numbers.length){
    const field={kwh:'kWh',bill:'din betaling',price:'kWh og betaling'}[m];
    el.innerHTML=`<div class="no-data"><div class="chart-symbol">${icon('chart',27)}</div>
      <span>Indtast ${field} i tabellen for at se grafen for ${state.year}.</span></div>`;
    $('legend').innerHTML='';return;
  }
  const peak=Math.max(0,...numbers)||({price:4,bill:1200,kwh:600})[m];
  const magnitude=Math.pow(10,Math.floor(Math.log10(peak/4)));
  const tick=[1,1.25,1.5,2,2.5,3,3.5,4,5,6,7,7.5,8,9,10].find(v=>v*magnitude>=peak/4)*magnitude;
  const ticks=Array.from({length:5},(_,i)=>fmt(tick*i,0,m==='price'?3:2));
  const l=Math.max(35,Math.max(...ticks.map(v=>v.length))*7.7+12),r=w-12,top=10,base=h-29;
  const x=i=>l+(r-l)*i/11, y=v=>base-(base-top)*v/(4*tick);
  let lines=ticks.map((v,i)=>`<text x="0" y="${y(tick*i)+4}">${v}</text><path d="M${l} ${y(tick*i)}H${r}" stroke="#303b49" ${i?'stroke-dasharray="3,4"':''}/>`).join('');
  lines+=months.map((n,i)=>w>=355||i%2===0?`<text text-anchor="middle" x="${x(i)}" y="${h-3}">${n.slice(0,3)}</text>`:'').join('');
  let markers='';
  datasets.forEach(({color,values},j)=>{
    const points=values.map((v,i)=>known(v)?[x(i),y(v)]:null);
    for(const s of graphPath(points)){
      if(j===0) lines+=`<path d="${s.line}L${s.to} ${base}H${s.from}Z" fill="url(#area)"/>`;
      lines+=`<path d="${s.line}" stroke="${color}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
    }
    markers+=points.map(pt=>pt?`<circle cx="${pt[0]}" cy="${pt[1]}" r="3.45" stroke-width="2.1" fill="#121b25" stroke="${color}"/>`:'').join('');
  });
  const targets=months.map((name,i)=>{
    const text=name+', '+datasets.map(o=>(m==='kwh'?'':o.label+' ')+print(o.values[i])).join(', ');
    const box=Math.min((r-l)/11,20)*.65;
    return `<button class="hit" style="left:${x(i)-box}px;width:${2*box}px" aria-label="${esc(text)}" data-i="${i}"></button>`;
  }).join('');
  el.innerHTML=`<svg width="100%" height="100%" aria-hidden="true"><defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0dd7ee" stop-opacity=".33"/><stop offset="100%" stop-color="#0dd7ee" stop-opacity=".015"/></linearGradient></defs>${lines}${markers}</svg>${targets}<div class="graph-tip" hidden></div>`;
  const tip=el.querySelector('.graph-tip');
  const show=e=>{
    const i=+e.currentTarget.dataset.i;
    tip.innerHTML='<b>'+months[i]+'</b>'+datasets.map(o=>'<div style="color:'+o.color+'">'+(m==='kwh'?'':esc(o.label)+' ')+print(o.values[i])+'</div>').join('');
    tip.hidden=false;
    tip.style.left=Math.max(-8,Math.min(w-tip.offsetWidth+6,x(i)-tip.offsetWidth/2))+'px';
  };
  el.querySelectorAll('.hit').forEach(el=>{
    el.onmouseenter=el.onfocus=el.onclick=show;
    el.onmouseleave=el.onblur=()=>tip.hidden=true;
  });
  $('legend').innerHTML=second?datasets.map(o=>'<span style="--key:'+o.color+'">'+esc(o.label)+'</span>').join(''):'';
}
let lastWidth=0;
new ResizeObserver(entries=>{
  const w=entries[0].contentRect.width;
  if(w!==lastWidth){ lastWidth=w; drawGraph(); }
}).observe($('plot'));

const charger=`<svg viewBox="0 0 170 142" class="charger" fill="none" aria-hidden="true">
<defs>
 <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#1b4353"/><stop offset="1" stop-color="#0e1e2b"/></linearGradient>
 <radialGradient id="halo"><stop stop-color="#0c879e" stop-opacity=".38"/><stop offset="1" stop-color="#0c879e" stop-opacity="0"/></radialGradient>
</defs>
<ellipse cx="92" cy="85" rx="79" ry="55" fill="url(#halo)"/>
<g stroke="#265362" stroke-width="1"><path d="m6 118 42-11m-2 23 98-26m-96-3 100 25m-75-30 98 23m-153-6 97 25" opacity=".8"/>
<path d="M28 104V77h10V67h9v16h8v20m59-4V65h8V53h11v14h6v24h6V77h7v24" opacity=".7"/>
<ellipse cx="86" cy="114" rx="45" ry="9"/><ellipse cx="86" cy="114" rx="64" ry="15" opacity=".6"/></g>
<g stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">
 <path d="M59 111v-77l14-6 40 7v74l-14 8z" fill="#102b37" stroke="#28889d"/>
 <path d="M59 34l40 6v77l-40-6z" fill="url(#metal)" stroke="#47c8d8"/>
 <path d="M99 40l14-5M60 102l39 6 14-6" stroke="#228095"/>
 <path d="M66 44l26 4v22l-26-4z" fill="#0b1720" stroke="#3298a8"/>
 <path d="M81 49l-8 9 5 .6-1 6 8-9-5-.6z" stroke="#26e4f2" fill="#21cddd"/>
 <path d="M68 76l8 1" stroke="#48f0ed"/>
 <path d="M109 56q16 4 16 24v13c0 12-17 10-17-2V77q0-4-4-5" stroke="#1bbbbf" stroke-width="2.6"/>
 <path d="M103 68l7-1 4 5-2 9-5 1-1-8-3-1z" fill="#0d2731" stroke="#46cede"/>
 <path d="M34 50h6m-3-3v6m91-25h8m-4-4v8m15 17h4m-2-2v4" stroke="#38919f"/>
</g></svg>`;
function drawComparison(){
  const list=d().providers, p=active(), ry=currentRatesYear();
  if(!list.length) {
    $('comparison').innerHTML=`<div class="intro">${charger}<h2>Sammenlign priser</h2>
      <p>Se, hvad dit forbrug ville koste hos en anden udbyder.</p></div>
      <button class="btn outlined" data-action="add">${icon('plus')}Tilføj udbyder</button>
      ${demo?'':'<button class="text-btn example-link" data-action="sample">Prøv med eksempeltal</button>'}`;
    return;
  }
  const rows=list.map(o=>{
    const c=comparison(d(),o,ry);
    const msg=!c.n?'Indtast priser':!c.diff?'Samme pris':money(Math.abs(c.diff)/100)+' '+(c.diff>0?'billigere':'dyrere');
    return `<div class="provider ${p===o?'selected':''}">
      <button data-action="select" data-id="${o.id}" aria-pressed="${p===o}">
        <span class="provider-title"><b>${esc(o.name)}</b><span>${monthCount(c.n)}</span></span>
        <span class="${tone(c.diff)}">${c.diff?icon(c.diff>0?'below':'above',16):''}${c.n?'Clever er ':''}${!c.diff&&c.n?'lige så billig':msg}</span>
      </button>
      <button data-action="edit" class="icon-btn" data-id="${o.id}" aria-label="Redigér ${esc(o.name)}" title="Redigér udbyder">${icon('edit',16)}</button></div>`;
  }).join('');
  let breakdown='';
  if(p){
    const c=comparison(d(),p,ry);
    breakdown=c.n?`<div class="breakdown"><span>Clever <b>${money(c.clever/100)}</b></span><span>${esc(p.name)} <b>${money(c.alt/100)}</b></span></div><p>Kun måneder med alle tre tal tæller med.</p>`:'<p>Udfyld kWh, Clever-beløb og udbyderens pris i samme måned.</p>';
    if(p.fee) breakdown+='<p>Prisen hos '+esc(p.name)+' inkluderer '+money(p.fee)+' pr. måned i abonnement.</p>';
  }
  $('comparison').innerHTML='<h2>Sammenligning</h2><div class="other-list">'+rows+'</div>'+breakdown;
}

const modal=$('modal');
function openDialog(title,content,wide=false){
  modal.classList.toggle('wide',wide);
  modal.innerHTML=`<div class="dialog-head"><h2 id="modalHeading">${esc(title)}</h2><button class="icon-btn" data-action="close" aria-label="Luk">${icon('close',22)}</button></div>${content}`;
  if(!modal.open) modal.showModal();
  modal.scrollTop=0;
}
const done='<div class="dialog-actions"><button class="btn primary" data-action="close">Luk</button></div>';
const cancel='<button class="btn secondary" type="button" data-action="close">Annuller</button>';
function help(){
  if(demo){
    openDialog('Prøv Ladeblik',`<div class="prose"><p>Alle tal i eksemplet er opdigtede. Prøv at ændre januars forbrug fra 300 til 200 kWh, og se forskellen.</p>
    <p>Klik på <b>Satser</b> øverst for at se admin-modulet med abonnement og energitillæg, eller klik <b>↺ Auto</b> ved en måned for at lade beløbet beregne automatisk.</p>
    <p>Vælg Brug egne tal for at komme tilbage til din egen oversigt. Eksemplet gemmer ingen ændringer.</p></div>${done}`);
    return;
  }
  openDialog('Sådan bruger du Ladeblik',`<div class="prose">
  <h3>Automatisk beregning med Clever-satser</h3>
  <p>Indtast dit månedlige forbrug i kWh. Når der er registreret abonnement og energitillæg for måneden, beregner Ladeblik automatisk din Clever-regning som <b>abonnement + (kWh × energitillæg)</b>.</p>
  <p>Du kan altid overskrive beløbet manuelt for en enkelt måned og klikke <b>↺ Auto</b> for at vende tilbage til den automatiske beregning.</p>
  <h3>Admin-modul og opdatering på GitHub</h3>
  <p>Klik på <b>Satser</b> i toppen for at redigere abonnement og energitillæg pr. måned. Ændringerne vises med det samme som forhåndsvisning i din browser. Kopiér eller download <code>clever-rates.json</code> og commit filen på GitHub for at dele opdaterede satser med alle.</p>
  <h3>Sammenlign samme forbrug</h3>
  <p>Tilføj en udbyder i det valgte år. Angiv en kWh-pris og eventuelt et abonnement, eller vælg en fast månedspris. <b class="cheaper">Grøn</b> betyder, at Clever er billigere. <b class="dearer">Rød</b> betyder, at Clever er dyrere.</p>
  <h3>Gem og indlæs</h3>
  <p>Gem fil henter alle år som én JSON-fil. Vælg Indlæs fil for at hente dine tal tilbage. Brug Hent CSV til at åbne det valgte år i et regneark.</p>
  </div>${done}`);
}
function adminGitHubUrl(){
  const repo=detectGitHubRepo();
  if(!repo) return '';
  return 'https://github.com/'+repo+'/edit/'+(rates.branch||'main')+'/clever-rates.json';
}
function adminDialog(targetYear=state.year){
  adminYear=targetYear;
  const ry=ensureRatesYear(adminYear);
  const allYears=[...Object.keys(state.years),...Object.keys(rates.years)].map(Number);
  const min=Math.max(2000,Math.min(startYear-3,adminYear-2,...allYears));
  const max=Math.min(2100,Math.max(startYear+5,adminYear+2,...allYears));
  const yearOpts=Array.from({length:max-min+1},(_,i)=>'<option'+(min+i===adminYear?' selected':'')+'>'+(min+i)+'</option>').join('');
  const rows=months.map((month,i)=>`<tr>
    <th scope="row">${month}</th>
    <td><label class="field"><input inputmode="decimal" autocomplete="off" spellcheck="false" maxlength="16" type="text" data-admin-field="subscription" data-index="${i}" aria-label="${esc(month+' · Med ladeboks i kr./md.')}" value="${writeNumber(ry.subscription[i],'bill')}" placeholder="–"><span>kr.</span></label></td>
    <td><label class="field"><input inputmode="decimal" autocomplete="off" spellcheck="false" maxlength="16" type="text" data-admin-field="subscriptionNoBox" data-index="${i}" aria-label="${esc(month+' · Uden ladeboks i kr./md.')}" value="${writeNumber(ry.subscriptionNoBox[i],'bill')}" placeholder="–"><span>kr.</span></label></td>
    <td><label class="field"><input inputmode="decimal" autocomplete="off" spellcheck="false" maxlength="16" type="text" data-admin-field="surcharge" data-index="${i}" aria-label="${esc(month+' · Energitillæg i kr./kWh')}" value="${writeNumber(ry.surcharge[i],'unit')}" placeholder="–"><span>kr./kWh</span></label></td>
  </tr>`).join('');
  openDialog('Admin · Clever-satser',`
    <p class="admin-lead">Redigér månedligt abonnement (med/uden ladeboks) og energitillæg. Ændringer vises straks i beregneren og kan gemmes i <code>clever-rates.json</code> på GitHub.</p>
    <div id="adminLocalBanner" class="admin-banner"${hasLocalRates?'':' hidden'}>
      <span>Lokale ændringer er aktive som forhåndsvisning.</span>
      <button type="button" class="text-btn" data-action="admin-reset">Nulstil til GitHub</button>
    </div>
    <div class="admin-bar">
      <label class="picker years"><select id="adminYear" aria-label="Vælg år til satser">${yearOpts}</select>${icon('down')}</label>
      <div class="bulk-fill">
        <label class="picker bulk-kind"><select id="bulkKind" aria-label="Vælg abonnementstype til udfyldning">
          <option value="subscription">Med ladeboks</option>
          <option value="subscriptionNoBox">Uden ladeboks</option>
        </select>${icon('down')}</label>
        <label class="field"><input id="bulkSub" inputmode="decimal" autocomplete="off" maxlength="16" type="text" placeholder="F.eks. 849" aria-label="Abonnement for hele året"><span>kr./md.</span></label>
        <button type="button" class="btn secondary" data-action="admin-fill-sub">Udfyld hele ${adminYear}</button>
      </div>
    </div>
    <div class="admin-table-wrap">
      <table class="admin-table">
        <thead><tr><th scope="col">Måned</th><th scope="col">Med ladeboks</th><th scope="col">Uden ladeboks</th><th scope="col">Energitillæg</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <div class="admin-repo">
      <label class="input-label">GitHub-repo (valgfrit, f.eks. <code>bruger/Ladeblik</code>)
        <input type="text" id="adminRepo" autocomplete="off" spellcheck="false" maxlength="100" value="${esc(rates.repo)}" placeholder="${esc(detectGitHubRepo()||'Auto-detekteres på GitHub Pages')}">
      </label>
    </div>
    <div class="dialog-actions admin-actions">
      <button type="button" class="btn secondary" data-action="admin-copy">${icon('copy',16)}Kopiér JSON</button>
      <button type="button" class="btn secondary" data-action="admin-download">${icon('download',16)}Download JSON</button>
      <a id="adminGhLink" class="btn outlined" target="_blank" rel="noopener">${icon('external',16)}Redigér på GitHub</a>
      <button type="button" class="btn primary" data-action="close">Luk</button>
    </div>`,true);

  updateAdminMeta();
  $('adminYear').onchange=e=>adminDialog(+e.target.value);
  $('adminRepo').oninput=e=>{
    const val=e.target.value.trim();
    const ok=!val || /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(val);
    e.target.setAttribute('aria-invalid',String(!ok));
    if(!ok) return;
    rates.repo=val;
    saveLocalRates();
    updateAdminMeta();
  };
  modal.querySelector('.admin-table').addEventListener('focusin',e=>{
    if(e.target.matches('input')){ e.target.dataset.before=e.target.value; e.target.select(); }
  });
  modal.querySelector('.admin-table').addEventListener('input',e=>{
    const field=e.target, kind=field.dataset.adminField;
    if(!kind) return;
    const type=kind==='surcharge'?'unit':'bill';
    const val=readNumber(field.value,type), bad=Number.isNaN(val);
    field.setAttribute('aria-invalid',String(bad));
    if(bad){ field.title=problem(type); return; }
    field.title='';
    ensureRatesYear(adminYear)[kind][+field.dataset.index]=val;
    saveLocalRates();
    updateAdminMeta();
    if(adminYear===state.year) refresh();
  });
  modal.querySelector('.admin-table').addEventListener('focusout',e=>{
    const field=e.target, kind=field.dataset.adminField;
    if(!kind) return;
    const type=kind==='surcharge'?'unit':'bill';
    if(field.getAttribute('aria-invalid')==='true'){
      const original=readNumber(field.dataset.before||'',type);
      if(!Number.isNaN(original)){
        ensureRatesYear(adminYear)[kind][+field.dataset.index]=original;
        saveLocalRates();
        if(adminYear===state.year) refresh();
      }
      toast('Tallet blev ikke gemt. '+problem(type));
      field.removeAttribute('aria-invalid');
      field.title='';
    }
    field.value=writeNumber(ensureRatesYear(adminYear)[kind][+field.dataset.index],type);
  });
  modal.querySelector('.admin-table').addEventListener('keydown',e=>{
    const kind=e.target.dataset.adminField;
    if(!kind||!['Enter','ArrowDown','ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    const next=+e.target.dataset.index+(e.key==='ArrowUp'||e.shiftKey?-1:1);
    const nextField=modal.querySelector('[data-admin-field="'+kind+'"][data-index="'+next+'"]');
    if(nextField) nextField.focus(); else e.target.blur();
  });
}
function updateAdminMeta(){
  const banner=$('adminLocalBanner');
  if(banner) banner.hidden=!hasLocalRates;
  const link=$('adminGhLink');
  if(link){
    const url=adminGitHubUrl();
    link.href=url||'#';
    link.classList.toggle('is-disabled',!url);
    if(url){ link.removeAttribute('aria-disabled'); link.removeAttribute('title'); }
    else { link.setAttribute('aria-disabled','true'); link.title='Angiv GitHub-repo ovenfor for at åbne filen direkte'; }
  }
}
function adminFillSub(){
  const input=$('bulkSub');
  const kind=$('bulkKind')?.value==='subscriptionNoBox'?'subscriptionNoBox':'subscription';
  const val=readNumber(input.value,'bill');
  if(val===null || Number.isNaN(val)){
    toast('Skriv et gyldigt abonnementsbeløb (f.eks. 849).');
    input.focus();
    return;
  }
  const ry=ensureRatesYear(adminYear);
  ry[kind]=Array(12).fill(val);
  saveLocalRates();
  modal.querySelectorAll('[data-admin-field="'+kind+'"]').forEach(el=>{
    el.value=writeNumber(val,'bill');
    el.removeAttribute('aria-invalid');
  });
  updateAdminMeta();
  if(adminYear===state.year) refresh();
  const label=kind==='subscriptionNoBox'?'Uden ladeboks':'Med ladeboks';
  toast(label+' sat til '+fmt(val)+' kr./md. for hele '+adminYear+'.');
}
async function adminCopyJson(){
  const json=exportRates(rates);
  try{
    await navigator.clipboard.writeText(json);
    toast('clever-rates.json er kopieret til udklipsholderen.');
  }catch{
    download(json,'clever-rates.json','application/json;charset=utf-8');
    toast('Kunne ikke kopiere automatisk – filen blev downloadet i stedet.');
  }
}
function adminDownloadJson(){
  download(exportRates(rates),'clever-rates.json','application/json;charset=utf-8');
  toast('clever-rates.json er downloadet. Commit filen til GitHub for at dele.');
}
function adminResetLocal(){
  rates=cloneRates(baseRates);
  saveLocalRates();
  adminDialog(adminYear);
  refresh();
  toast('Lokale satsændringer er nulstillet til GitHub-versionen.');
}
function providerForm(id){
  const original=d().providers.find(o=>o.id===id);
  editingId=original?.id;
  openDialog(original?'Redigér udbyder':'Tilføj udbyder',`
    <form id="providerForm" novalidate>
      <label class="input-label">Udbyderens navn<input type="text" id="name" maxlength="32" placeholder="F.eks. OK" autocomplete="off" value="${esc(original?.name||'')}" required></label>
      <fieldset><legend>Pristype</legend>
        <div class="modes">
          <label><input type="radio" name="type" value="unit" ${original?.type!=='flat'?'checked':''}>Pris pr. kWh</label>
          <label><input type="radio" name="type" value="flat" ${original?.type==='flat'?'checked':''}>Fast månedspris</label>
        </div>
      </fieldset>
      <div class="form-pair">
        <label class="input-label"><span id="rateLabel"></span>
          <span class="field"><input type="text" id="rate" inputmode="decimal" maxlength="16" placeholder="Valgfrit"><span id="unit"></span></span>
        </label>
        <label class="input-label" id="feeWrap">Abonnement
          <span class="field"><input type="text" id="fee" inputmode="decimal" maxlength="16" placeholder="0,00" value="${original?.fee?writeNumber(original.fee,'bill'):''}"><span>kr./md.</span></span>
        </label>
      </div>
      <p class="form-info" id="formInfo"></p>
      <p role="alert" id="formError"></p>
      <div class="dialog-actions">
        ${original?'<button type="button" class="icon-btn danger" title="Slet udbyder" aria-label="Slet udbyder" data-action="remove">'+icon('delete',20)+'</button>':''}
        ${cancel}<button class="btn primary" type="submit">${original?'Gem ændringer':'Tilføj udbyder'}</button>
      </div>
    </form>`);
  const form=$('providerForm');
  function updateForm(){
    const t=form.elements.type.value, isFlat=t==='flat';
    $('feeWrap').hidden=isFlat;
    $('unit').textContent=isFlat?'kr./md.':'kr./kWh';
    $('rateLabel').textContent=isFlat?'Fast månedspris':'Pris pr. kWh';
    $('formInfo').textContent=!original?'Udfyld prisen for hele '+state.year+', eller lad feltet stå tomt. Du kan indtaste og rette hver måned i tabellen.':
      original.type===t?'Lad prisen stå tom for at beholde dine månedspriser. En ny pris erstatter priserne for hele '+state.year+'.':
      'Når du skifter pristype, erstattes alle månedspriser for '+state.year+'.';
    $('formError').textContent='';
  }
  Array.from(form.elements.type).forEach(input=>input.onchange=updateForm);
  updateForm(); $('name').focus();
  function invalid(input,msg){ $('formError').textContent=msg;$(input).focus(); }
  form.onsubmit=e=>{
    e.preventDefault();
    const name=$('name').value.trim(), type=form.elements.type.value;
    if(!name) return invalid('name','Skriv et navn på udbyderen.');
    if(['clever','clever one',...d().providers.filter(o=>o!==original).map(o=>o.name.toLowerCase())].includes(name.toLowerCase())) return invalid('name','Navnet er allerede i brug. Vælg et andet navn.');
    const rate=readNumber($('rate').value,type), fee=type==='unit'?readNumber($('fee').value,'bill')??0:0;
    if(Number.isNaN(rate)) return invalid('rate',problem(type));
    if(Number.isNaN(fee)) return invalid('fee',problem('bill'));
    const ratesList=original&&original.type===type&&rate===null ? original.rates:emptyMonths().fill(rate);
    const obj={id:original?.id||crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'), name,type,fee,rates:ratesList};
    if(original) Object.assign(original,obj);
    else d().providers.push(obj);
    modal.close(); selectProvider(obj.id);
    toast(original?'Ændringerne er gemt':name+' er tilføjet for '+state.year);
    if(!known(rate)&&!original){
      const first=$('tableSlot').querySelector('[data-key="rate"]');
      first.focus({preventScroll:true});
      if(first.getBoundingClientRect().bottom>innerHeight) $('sheet').scrollIntoView({block:'start'});
    }
  };
}
function confirmRemove(){
  const o=d().providers.find(p=>p.id===editingId);
  openDialog('Slet '+o.name+'?',`<p>Alle priser for ${esc(o.name)} i ${state.year} bliver slettet. Dine Clever-tal bevares.</p><div class="dialog-actions">${cancel}<button class="btn destructive" data-action="delete">Slet udbyder</button></div>`);
}
function download(text,name,mime){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([text],{type:mime})); a.download=name;
  document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function csv(){
  const csvField=v=>{
    if(v==null) return '';
    if(typeof v==='number') return String(v).replace('.',',');
    return '"'+String(v).replace(/^[=+@\-\t\r]/,s=>"'"+s).replaceAll('"','""')+'"';
  };
  const ry=currentRatesYear();
  const providers=d().providers.map(p=>({...p,calc:comparison(d(),p,ry)}));
  const rows=[['År','Måned','Opladet (kWh)','Betalt til Clever (kr.)','Clever (kr./kWh)',...providers.flatMap(p=>[
    p.name+(p.type==='unit'?' (kr./kWh)':' (kr./md.)'),p.name+' abonnement (kr.)',p.name+' i alt (kr.)','Besparelse med Clever ift. '+p.name+' (kr.)'])]];
  months.forEach((name,i)=>{
    const rb=resolvedBill(d(),i,ry);
    const price=effective(d(),i,ry);
    rows.push([state.year,name,d().kwh[i],rb.value,known(price)?+price.toFixed(5):null,...providers.flatMap(p=>{
      const {alt,diff}=p.calc.rows[i];
      return [p.rates[i],p.type==='unit'&&known(p.rates[i])?p.fee:null,known(alt)?alt/100:null,known(diff)?diff/100:null];
    })]);
  });
  const s=summary(d(),ry);
  rows.push([state.year,'I alt / gennemsnit',known(s.kwh)?+s.kwh.toFixed(3):null,s.bills,known(s.price)?+s.price.toFixed(5):null,...providers.flatMap(p=>[null,null,null,p.calc.n?p.calc.diff/100:null])]);
  download('\uFEFF'+rows.map(row=>row.map(csvField).join(';')).join('\r\n'),'Ladeblik-'+state.year+'.csv','text/csv;charset=utf-8');
}
function backup(){
  try{
    const date=new Date();
    const part=n=>String(n).padStart(2,'0');
    const stamp=[date.getFullYear(),part(date.getMonth()+1),part(date.getDate())].join('-')
      +'-'+[date.getHours(),date.getMinutes(),date.getSeconds()].map(part).join('');
    download(exportBackup(state),'Ladeblik-'+stamp+'.json','application/json;charset=utf-8');
    toast('Alle år er med i den nye JSON-fil. Gem den privat.');
  }catch{
    toast('Filen kunne ikke oprettes. Behold siden åben, og kontrollér dine tal.');
  }
}
function storageDialog(){
  openDialog('Dine data',`<div class="prose">
    <h3>På denne enhed</h3>
    <p>${writeIssue?'Automatisk lagring er sat på pause. Hent en fil, før du lukker siden.':'Ladeblik gemmer automatisk dine tal i denne browser. Andre, som bruger samme browserprofil, kan se dem.'} Dine indtastninger sendes ikke til en server.</p>
    <h3>Din egen kopi</h3>
    <p>Gem fil henter alle år, priser og udbydere som én JSON-fil. Brug Indlæs fil på en anden enhed. Hver gang du gemmer, får du en ny fil med dato og klokkeslæt. Behold den seneste kopi.</p>
    <p>Gem kun dine filer et privat sted. Hvis du rydder browseren, kan du fortsætte fra den seneste fil.</p>
    <div class="dialog-actions storage-actions"><button class="text-btn danger" data-action="clear-all">Ryd alle år</button><button class="btn primary" data-action="backup">${icon('download')}Gem fil</button></div></div>`);
}
function confirmClear(all){
  if(demo){
    openDialog('Gendan eksemplet?',`<p>Du får de oprindelige eksempeltal tilbage. Dine egne tal er uændrede.</p><div class="dialog-actions">${cancel}<button class="btn primary" data-action="repeat-demo">Gendan eksempel</button></div>`);
    return;
  }
  const scope=all?'alle år':String(state.year);
  openDialog('Nulstil '+scope+'?',`
    <p>Du fjerner dine opladninger, betalinger og udbydere for <b>${scope}</b> i denne browser. ${all?'Ladeblik starter herefter med et tomt '+startYear+'.':'Alle andre år bevares.'} Filer, du allerede har hentet, bevares.</p>
    <button class="text-btn" data-action="backup">${icon('download',16)}Gem en kopi først</button>
    <div class="dialog-actions">${cancel}<button class="btn destructive" data-action="${all?'reset-all':'reset-year'}">Nulstil ${scope}</button></div>`);
}
function resetData(all){
  if(demo) return;
  const previous=state.year;
  state=all?seedData():clearYear(state);
  if(all){
    try{localStorage.removeItem(storageKey);revision=null;blockWrites=false;}catch{}
  }
  modal.close();render();
  toast(writeIssue?'Nulstillingen gælder kun i denne fane.':all?'Alle år er ryddet.':previous+' er nulstillet.');
}
function chosenYears(){
  return Array.from(modal.querySelectorAll('input[name=importYear]:checked'),i=>Number(i.value));
}
function updateImport(){
  const selected=chosenYears();
  const conflict=selected.filter(y=>hasContent(state.years[y])&&
    JSON.stringify(state.years[y])!==JSON.stringify(pendingImport.years[y]));
  const go=$('restoreButton');
  go.disabled=!selected.length;
  go.textContent=conflict.length?'Indlæs og erstat':'Indlæs';
  $('conflict').textContent=conflict.length
    ?'Dine nuværende tal og udbydere for '+conflict.join(', ')+' bliver erstattet.':'';
  $('beforeImport').hidden=!conflict.length;
}
function importSelection(){
  if(!pendingImport) return;
  const selected=chosenYears();
  if(!selected.length) return;
  state=mergeYears(state,pendingImport,selected);
  pendingImport=null;
  modal.close();render();
  toast('Filen er indlæst. Du kan nu rette tallene for '+state.year+'.');
}
modal.addEventListener('close',()=>{pendingImport=null;modal.classList.remove('wide');});
$('file').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file) return;
  let incoming;
  try{
    if(file.size>5000000) throw Error();
    incoming=readBackup(await file.text());
  }catch{
    openDialog('Filen kunne ikke indlæses','<p>Vælg en JSON-fil på højst 5 MB fra Ladeblik. Du kan også bruge en sikkerhedskopi fra den tidligere version. Dine nuværende tal er uændrede.</p>'+done);
    return;
  }
  pendingImport=incoming;
  const rows=Object.entries(incoming.years).sort(([a],[b])=>b-a).map(([year,entry])=>{
    const count=entry.kwh.filter((v,i)=>known(v)||known(entry.bill[i])).length;
    const providers=entry.providers.length;
    const label=hasContent(entry)?monthCount(count)+' · '+providers+' udbyder'+(providers===1?'':'e'):'Tomt år';
    const checked=hasContent(entry)||!hasContent(state.years[year]);
    return `<label class="import-row"><input type="checkbox" name="importYear" value="${year}" ${checked?'checked':''}><b>${year}</b><span>${label}</span></label>`;
  }).join('');
  openDialog('Indlæs fil',`
    <div class="file-label">${icon('upload',16)}<span>${esc(file.name)}</span></div>
    <p>Vælg de år, du vil indlæse. Andre år i browseren bevares.</p>
    <div class="import-list">${rows}</div>
    <div id="conflict" role="status"></div>
    <button class="text-btn" data-action="backup" id="beforeImport">${icon('download',16)}Gem en kopi først</button>
    <div class="dialog-actions">${cancel}<button class="btn primary" data-action="restore" id="restoreButton">Indlæs</button></div>`);
  modal.querySelectorAll('input[name=importYear]').forEach(i=>i.onchange=updateImport);
  updateImport();
};

function showExample(enabled){
  const url=new URL(location.href);
  url.search=enabled?'?demo=1':'';
  url.hash='';
  location.assign(url.href);
}
async function copyLink(){
  if(!publicPage) return;
  // Never include a query, fragment, or a visitor's numbers in a shared link.
  const link=location.origin+location.pathname;
  try{
    await navigator.clipboard.writeText(link);
    toast('Linket er kopieret. Dine tal følger ikke med.');
  } catch {
    openDialog('Del Ladeblik',`<p>Kopiér linket til beregneren. Dine tal følger ikke med.</p>
      <label class="input-label">Link<input id="publicURL" type="text" readonly value="${esc(link)}"></label>${done}`);
    $('publicURL').select();
  }
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-action]'),action=el?.dataset.action;

  if(e.target===modal){
    const r=modal.getBoundingClientRect();
    if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom) modal.close();
  }
  switch(action){
    case 'admin':adminDialog(state.year);break;
    case 'admin-fill-sub':adminFillSub();break;
    case 'admin-copy':adminCopyJson();break;
    case 'admin-download':adminDownloadJson();break;
    case 'admin-reset':adminResetLocal();break;
    case 'reset-bill':{
      const idx=+el.dataset.index;
      d().bill[idx]=null;
      save();refresh();
      break;
    }
    case 'sample':showExample(true);break;
    case 'exit-demo':showExample(false);break;
    case 'repeat-demo':modal.close();state=exampleData();rates=exampleRates();render(false);break;
    case 'share':copyLink();break;
    case 'help':help();break;
    case 'storage':if(!demo) storageDialog();break;
    case 'reset':confirmClear(false);break;
    case 'clear-all':confirmClear(true);break;
    case 'reset-year':resetData(false);break;
    case 'reset-all':resetData(true);break;
    case 'add':providerForm();break;
    case 'edit':providerForm(el.dataset.id);break;
    case 'select':selectProvider(el.dataset.id);break;
    case 'close':modal.close();break;
    case 'remove':confirmRemove();break;
    case 'delete':
      d().providers=d().providers.filter(o=>o.id!==editingId);
      modal.close();selectProvider(d().selected===editingId?d().providers[0]?.id||null:d().selected);break;
    case 'csv':csv();break;
    case 'backup':if(!demo) backup();break;
    case 'load':if(!demo) $('file').click();break;
    case 'restore':importSelection();break;
  }
});
if(!demo) window.addEventListener('storage',e=>{
  if(e.key!==storageKey&&e.key!==null) return;
  if(e.newValue===revision||blockWrites) return;
  if(modal.open||document.activeElement?.matches('input')||writeIssue){
    blockWrites=true;save();return;
  }
  try{
    const received=e.newValue===null?seedData():readBackup(e.newValue);
    revision=e.newValue;
    state=received;render(false);toast('Tallene blev opdateret i en anden fane.');
  }catch{ blockWrites=true;save(); }
});
render();
fetchRemoteRates();
if(location.hash==='#admin') adminDialog(state.year);

// A browser may restore a previous page from its back-forward cache.
window.addEventListener('pageshow',event=>{
  if(!event.persisted || demo || writeIssue) return;
  try {
    if(localStorage.getItem(storageKey)!==revision) location.reload();
  } catch { blockWrites=true;save(); }
});
