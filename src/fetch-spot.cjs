'use strict';
// Fetches monthly average Danish electricity spot prices between 00:00 and 06:00 (DK time),
// converted to DKK/kWh incl. 25% VAT, from Energi Data Service:
// - Elspotprices (hourly) up to 2025-09-30
// - DayAheadPrices (15-min MTU) from 2025-10-01 onwards
// Usage: node src/fetch-spot.cjs [year1 year2 ...]

const fs = require('node:fs');
const path = require('node:path');

const VAT = 1.25;
const RATES_PATH = path.join(__dirname, '../clever-rates.json');
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function fetchDataset(dataset, start, end, columns) {
  const filter = encodeURIComponent(JSON.stringify({ PriceArea: ['DK1', 'DK2'] }));
  const url = `https://api.energidataservice.dk/dataset/${dataset}?start=${start}&end=${end}&filter=${filter}&columns=${columns}&limit=0`;
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url);
    if (res.status === 429) {
      const wait = Number(res.headers.get('retry-after')) || (2 + attempt * 2);
      console.log(`  Rate-limited (429), venter ${wait}s...`);
      await sleep(wait * 1000);
      continue;
    }
    if (!res.ok) throw new Error(`${dataset} HTTP ${res.status}`);
    const data = await res.json();
    return data.records || [];
  }
  throw new Error(`${dataset} HTTP 429 efter gentagne forsøg`);
}

async function fetchYearSpot(year) {
  const buckets = {
    DK1: Array.from({ length: 12 }, () => ({ sum: 0, count: 0 })),
    DK2: Array.from({ length: 12 }, () => ({ sum: 0, count: 0 }))
  };

  const addRecord = (area, ts, priceMwh) => {
    if (!buckets[area] || typeof ts !== 'string' || !Number.isFinite(priceMwh)) return;
    const y = Number(ts.slice(0, 4));
    const m = Number(ts.slice(5, 7)) - 1;
    const h = Number(ts.slice(11, 13));
    if (y !== year || m < 0 || m > 11 || h < 0 || h >= 6) return;
    buckets[area][m].sum += (priceMwh / 1000) * VAT;
    buckets[area][m].count += 1;
  };

  const start = `${year}-01-01`;
  const end = `${year + 1}-01-01`;

  if (year < 2025) {
    const recs = await fetchDataset('Elspotprices', start, end, 'HourDK,PriceArea,SpotPriceDKK');
    for (const r of recs) addRecord(r.PriceArea, r.HourDK, r.SpotPriceDKK);
  } else if (year === 2025) {
    const oldRecs = await fetchDataset('Elspotprices', '2025-01-01', '2025-10-01', 'HourDK,PriceArea,SpotPriceDKK');
    for (const r of oldRecs) addRecord(r.PriceArea, r.HourDK, r.SpotPriceDKK);
    await sleep(1500);
    const newRecs = await fetchDataset('DayAheadPrices', '2025-10-01', '2026-01-01', 'TimeDK,PriceArea,DayAheadPriceDKK');
    for (const r of newRecs) addRecord(r.PriceArea, r.TimeDK, r.DayAheadPriceDKK);
  } else {
    const recs = await fetchDataset('DayAheadPrices', start, end, 'TimeDK,PriceArea,DayAheadPriceDKK');
    for (const r of recs) addRecord(r.PriceArea, r.TimeDK, r.DayAheadPriceDKK);
  }

  const finish = area => buckets[area].map(b => (b.count > 0 ? Math.round((b.sum / b.count) * 10000) / 10000 : null));
  return { DK1: finish('DK1'), DK2: finish('DK2') };
}

async function main() {
  const rates = JSON.parse(fs.readFileSync(RATES_PATH, 'utf8'));
  const argYears = process.argv.slice(2).map(Number).filter(Number.isInteger);
  const currentYear = new Date().getUTCFullYear();
  const targetYears = argYears.length
    ? argYears
    : Object.keys(rates.years).map(Number).filter(y => y <= currentYear);

  for (let i = 0; i < targetYears.length; i++) {
    const year = targetYears[i];
    const key = String(year);
    if (!rates.years[key]) continue;
    if (i > 0) await sleep(1500);
    console.log(`Henter 00–06 spotpriser for ${year}...`);
    rates.years[key].spot = await fetchYearSpot(year);
    console.log(`  DK1:`, rates.years[key].spot.DK1);
    console.log(`  DK2:`, rates.years[key].spot.DK2);
  }

  fs.writeFileSync(RATES_PATH, JSON.stringify(rates, null, 2) + '\n');
  console.log('Opdaterede clever-rates.json');
}

if (require.main === module) {
  main().catch(err => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { fetchYearSpot };
