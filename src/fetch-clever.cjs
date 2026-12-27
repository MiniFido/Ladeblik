'use strict';
// Fetches official monthly Clever One energitillæg (kr./kWh) from clever.dk
// and updates clever-rates.json.
// Usage: node src/fetch-clever.cjs

const fs = require('node:fs');
const path = require('node:path');

const URL = 'https://clever.dk/satser-tillaeg-og-priser/energitillaeg/tidligere-energitillaegssatser/';
const RATES_PATH = path.join(__dirname, '../clever-rates.json');

function parseCleverSurcharges(html) {
  const match = html.match(/<script[^>]*id="__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!match) throw new Error('Kunne ikke finde __NUXT_DATA__ på clever.dk');
  const arr = JSON.parse(match[1]);
  if (!Array.isArray(arr)) throw new Error('Uventet __NUXT_DATA__-format');

  const out = {};
  for (const item of arr) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const fullName = typeof item.source_full_name === 'number' ? arr[item.source_full_name] : null;
    if (fullName !== 'delivery_cleverdk.energy_surcharges.SurchargeCleverOne') continue;
    const from = typeof item.from === 'number' ? arr[item.from] : null;
    const rawVal = typeof item.value === 'number' ? arr[item.value] : null;
    if (typeof from !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(from) || typeof rawVal !== 'number' || !Number.isFinite(rawVal)) continue;

    const year = from.slice(0, 4);
    const monthIndex = Number(from.slice(5, 7)) - 1;
    if (monthIndex < 0 || monthIndex > 11) continue;
    // Clever displays and bills the surcharge rounded to 2 decimals (whole øre)
    const rounded = Math.round(rawVal * 100) / 100;
    if (!out[year]) out[year] = Array(12).fill(null);
    out[year][monthIndex] = rounded;
  }
  return out;
}

async function fetchCleverSurcharges() {
  const res = await fetch(URL, {
    headers: { 'User-Agent': 'Ladeblik-Rates-Updater/1.0 (+https://github.com/WantedLange/Ladeblik)' }
  });
  if (!res.ok) throw new Error(`clever.dk HTTP ${res.status}`);
  return parseCleverSurcharges(await res.text());
}

function emptyYearFromPrevious(rates) {
  const years = Object.keys(rates.years).sort();
  const prev = years.length ? rates.years[years[years.length - 1]] : null;
  const lastSub = prev?.subscription?.slice().reverse().find(v => v != null) ?? 849;
  const lastSubNoBox = prev?.subscriptionNoBox?.slice().reverse().find(v => v != null) ?? 999;
  return {
    subscription: Array(12).fill(lastSub),
    subscriptionNoBox: Array(12).fill(lastSubNoBox),
    surcharge: Array(12).fill(null),
    elafgift: prev?.elafgift ?? 0.01,
    elafgiftRefund: prev?.elafgiftRefund ?? 0,
    energinet: prev?.energinet ?? 0.1438,
    spot: { DK1: Array(12).fill(null), DK2: Array(12).fill(null) }
  };
}

async function main() {
  const rates = JSON.parse(fs.readFileSync(RATES_PATH, 'utf8'));
  console.log('Henter officielle Clever-energitillæg fra clever.dk...');
  const parsed = await fetchCleverSurcharges();
  const knownYears = Object.keys(parsed).sort();
  if (!knownYears.length) throw new Error('Ingen SurchargeCleverOne-satser fundet på clever.dk');

  let updated = 0;
  for (const year of knownYears) {
    // Opdatér kun eksisterende år eller nye år fra 2025 og frem
    if (!rates.years[year]) {
      if (Number(year) < 2025) continue;
      rates.years[year] = emptyYearFromPrevious(rates);
    }
    for (let m = 0; m < 12; m++) {
      const val = parsed[year][m];
      if (val != null && rates.years[year].surcharge[m] !== val) {
        rates.years[year].surcharge[m] = val;
        updated++;
      }
    }
    console.log(`  ${year}:`, rates.years[year].surcharge);
  }

  fs.writeFileSync(RATES_PATH, JSON.stringify(rates, null, 2) + '\n');
  console.log(`Færdig (${updated} opdaterede månedssatser i clever-rates.json).`);
}

if (require.main === module) {
  main().catch(err => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { parseCleverSurcharges, fetchCleverSurcharges };
