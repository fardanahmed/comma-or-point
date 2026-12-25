// Writes the same 1,000 amounts in five ways and lets each reader say how much it is.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DuckDBInstance } from '@duckdb/node-api';
import { PGlite } from '@electric-sql/pglite';
import { NumberParser } from '@internationalized/number';
import accounting from 'accounting';
import currency from 'currency.js';
import numeral from 'numeral';
import 'numeral/locales/de.js';
import { amount, separator } from './separator.mjs';

// All numbers are kept as whole thousandths, so that nothing gets rounded.
// 250 amounts below 1,000 and 250 each of four, five and six digits, spread evenly and then mixed.
const sorted = [[1, 1e3], [1e3, 1e4], [1e4, 1e5], [1e5, 1e6]].flatMap(([from, to]) =>
  Array.from({ length: 250 }, (_, i) => Math.floor(from + ((to - from) * (i + 0.5)) / 250) * 1000 + ((i * 37 + 11) % 100) * 10));
const withCents = sorted.map((_, i) => sorted[(i * 617 + 5) % 1000]);
const whole = withCents.map((n) => n - (n % 1000));
// Every price of a litre of petrol from 1.000 to 1.999. In Germany it is written 1,749.
const petrol = Array.from({ length: 1000 }, (_, i) => 1000 + ((i * 617 + 5) % 1000));

// How each country writes an amount comes from the browser's own tables (Intl).
const styles = { 'USA 1,234.56': 'en-US', 'Germany 1.234,56': 'de-DE', 'France 1 234,56': 'fr-FR', 'Switzerland 1’234.56': 'de-CH', 'India 1,23,456.78': 'en-IN' };
const columns = [];
for (const [kind, truth, digits] of [['with cents', withCents, 2], ['whole amounts', whole, 0], ['petrol prices', petrol, 3]])
  for (const [style, country] of Object.entries(styles))
    columns.push({ kind, style, truth, text: truth.map((n) => (n / 1000).toLocaleString(country, { minimumFractionDigits: digits, maximumFractionDigits: digits })) });

const each = (read) => (column) => column.map((text) => read(text));
const pg = new PGlite();
const db = await (await DuckDBInstance.create()).connect();
const file = join(mkdtempSync(join(tmpdir(), 'amounts-')), 'amounts.csv');
const postgres = (expression) => async (column) => {
  const out = [];
  for (const text of column) out.push(await pg.query(`select (${expression})::text as n`, [text]).then((r) => Number(r.rows[0].n), () => null));
  return out;
};
const duckdb = (options) => async (column) => {
  writeFileSync(file, `amount\n${column.map((text) => `"${text}"`).join('\n')}\n`);
  try {
    const rows = (await db.runAndReadAll(`select amount::varchar, typeof(amount) from read_csv('${file}', header = true${options})`)).getRows();
    return rows.map(([n, type]) => (type === 'VARCHAR' ? null : Number(n)));
  } catch {
    return column.map(() => null); // It took the column for numbers and then met one it can't read.
  }
};
const parsers = { us: new NumberParser('en-US'), de: new NumberParser('de-DE') };

const readers = {
  'JavaScript Number(text)': each(Number),
  'JavaScript parseFloat(text)': each(parseFloat),
  "JavaScript parseFloat(text.replace(/,/g, ''))": each((text) => parseFloat(text.replace(/,/g, ''))),
  "JavaScript parseFloat(text.replace(',', '.'))": each((text) => parseFloat(text.replace(',', '.'))),
  "JavaScript Number(text.replaceAll('.', '').replace(',', '.'))": each((text) => Number(text.replaceAll('.', '').replace(',', '.'))),
  'numeral': each((text) => numeral(text).value()),
  'numeral, locale de': each((text) => {
    numeral.locale('de');
    const n = numeral(text).value();
    numeral.locale('en');
    return n;
  }),
  'accounting.js unformat': each((text) => accounting.unformat(text)),
  "accounting.js unformat(text, ',')": each((text) => accounting.unformat(text, ',')),
  'currency.js': each((text) => currency(text).value),
  "currency.js, decimal: ','": each((text) => currency(text, { decimal: ',' }).value),
  '@internationalized/number, en-US': each((text) => parsers.us.parse(text)),
  '@internationalized/number, de-DE': each((text) => parsers.de.parse(text)),
  'PostgreSQL ::numeric': postgres('$1::text::numeric'),
  'PostgreSQL ::money': postgres('$1::text::money::numeric'),
  "PostgreSQL to_number(text, '999G999D999')": postgres("to_number($1::text, '999G999D999')"),
  'DuckDB read_csv': duckdb(''),
  "DuckDB read_csv, decimal_separator = ',', thousands = '.'": duckdb(", delim = ';', decimal_separator = ',', thousands = '.'"),
  'separator.mjs of this repository': (column) => {
    const sign = separator(column);
    return column.map((text) => amount(text, sign));
  },
};

function other(command, args) {
  const { stdout, stderr, status } = spawnSync(command, args, { input: JSON.stringify(columns.map((c) => c.text)), encoding: 'utf8', maxBuffer: 1e8, env: { ...process.env, PYTHONUTF8: '1' } });
  if (status !== 0) throw new Error(`${command}: ${stderr}`);
  return JSON.parse(stdout);
}
const python = other(process.env.PYTHON || 'python', ['read.py']);
const net = other('pwsh', ['-NoProfile', '-File', 'read.ps1']);

const results = {};
for (const [i, { kind, style, truth, text }] of columns.entries()) {
  const found = { ...python[i], ...net[i] };
  for (const [name, read] of Object.entries(readers)) found[name] = await read(text);
  for (const [name, read] of Object.entries(found)) {
    const refused = read.filter((n) => n === null || Number.isNaN(n)).length;
    const right = read.filter((n, j) => n !== null && Math.round(n * 1000) === truth[j]).length;
    ((results[name] ??= {})[kind] ??= {})[style] = { right, wrong: truth.length - right - refused, refused };
  }
}

writeFileSync('results.json', JSON.stringify(results, null, 2) + '\n');
for (const kind of ['with cents', 'whole amounts', 'petrol prices']) {
  console.log(`\n${kind}: right / wrong / refused`.padEnd(48) + Object.keys(styles).map((s) => s.padEnd(22)).join(''));
  for (const [name, r] of Object.entries(results)) console.log(name.padEnd(46) + Object.values(r[kind]).map((c) => `${c.right} / ${c.wrong} / ${c.refused}`.padEnd(22)).join(''));
}
