#!/usr/bin/env node
/**
 * Quick CLI helper for testing VNDB Kana API v2 queries without editing repo files.
 *
 * Examples:
 *   node .agents/skills/vndb-kana-api/scripts/query-vndb.mjs stats --get
 *   node .agents/skills/vndb-kana-api/scripts/query-vndb.mjs vn \
 *     --filters '["id","=","v11"]' \
 *     --fields 'id,title,rating,image{url,sexual,violence}' \
 *     --results 1
 */

const API_BASE = 'https://api.vndb.org/kana';

const args = process.argv.slice(2);
if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
  console.log(`Usage:
  node query-vndb.mjs <endpoint> [--get] [--filters '<json>'] [--fields '<str>'] [--sort '<str>'] [--reverse] [--results <n>] [--page <n>]

Endpoints: vn, release, producer, character, staff, tag, trait, quote, stats, user`);
  process.exit(0);
}

const endpoint = args[0];
let isGet = false;
const body = {};

for (let i = 1; i < args.length; i++) {
  const flag = args[i];
  if (flag === '--get') {
    isGet = true;
  } else if (flag === '--reverse') {
    body.reverse = true;
  } else if (flag === '--filters' && args[i + 1]) {
    body.filters = JSON.parse(args[++i]);
  } else if (flag === '--fields' && args[i + 1]) {
    body.fields = args[++i];
  } else if (flag === '--sort' && args[i + 1]) {
    body.sort = args[++i];
  } else if (flag === '--results' && args[i + 1]) {
    body.results = Number(args[++i]);
  } else if (flag === '--page' && args[i + 1]) {
    body.page = Number(args[++i]);
  }
}

const url = `${API_BASE}/${endpoint}`;
const init = isGet
  ? { method: 'GET' }
  : {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    };

const res = await fetch(url, init);
const text = await res.text();
console.error(`HTTP ${res.status} ${res.statusText} (${init.method} ${url})`);

try {
  console.log(JSON.stringify(JSON.parse(text), null, 2));
} catch {
  console.log(text);
}

if (!res.ok) {
  process.exit(1);
}
