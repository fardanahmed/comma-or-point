# Comma or point?

Is 1.234 a little more than one, or one thousand two hundred and thirty-four? In the USA it is the first, in Germany the second. Most programs pick one and don't tell you. This repository writes the same 1,000 amounts the way five countries write them, and lets 28 readers say how much each one is.

The amounts lie between 1 and 1,000,000: 250 below 1,000 and 250 each with four, five and six digits. "Refused" means an error, no number, or a column that stays text.

| Reader | 1,234.56 (USA): wrong | refused | 1.234,56 (Germany): wrong | refused | 1.234 (Germany, whole): wrong | refused |
|---|---|---|---|---|---|---|
| Python `float(text)` | 0 | 750 | 0 | all | 750 | 0 |
| Python `float(text.replace(',', ''))` | 0 | 0 | 1000 | 0 | 750 | 0 |
| Python `float(text.replace(',', '.'))` | 0 | 750 | 0 | 750 | 750 | 0 |
| Babel `parse_decimal`, en_US | 0 | 0 | 1000 | 0 | 750 | 0 |
| Babel `parse_decimal`, en_US, strict | 0 | 0 | 0 | all | 750 | 0 |
| Babel `parse_decimal`, de_DE | 1000 | 0 | 0 | 0 | 0 | 0 |
| Babel `parse_decimal`, de_DE, strict | 0 | all | 0 | 0 | 0 | 0 |
| price-parser | 0 | 0 | 0 | 0 | 0 | 0 |
| pandas `read_csv` | 0 | all | 0 | all | 750 | 0 |
| pandas `read_csv`, `thousands=','` | 0 | 0 | 0 | all | 750 | 0 |
| pandas `read_csv`, `decimal=',', thousands='.'` | 0 | all | 0 | 0 | 0 | 0 |
| polars `read_csv` | 0 | all | 0 | all | 750 | 0 |
| .NET `decimal.Parse`, InvariantCulture | 0 | 0 | 250 | 750 | 750 | 0 |
| .NET `decimal.Parse`, en-US | 0 | 0 | 250 | 750 | 750 | 0 |
| .NET `decimal.Parse`, de-DE | 250 | 750 | 0 | 0 | 0 | 0 |
| JavaScript `Number(text)` | 0 | 750 | 0 | all | 750 | 0 |
| JavaScript `parseFloat(text)` | 750 | 0 | 998 | 0 | 750 | 0 |
| JavaScript `parseFloat(text.replace(/,/g, ''))` | 0 | 0 | 1000 | 0 | 750 | 0 |
| JavaScript `parseFloat(text.replace(',', '.'))` | 750 | 0 | 750 | 0 | 750 | 0 |
| numeral | 0 | 0 | 1000 | 0 | 750 | 0 |
| accounting.js `unformat` | 0 | 0 | 1000 | 0 | 750 | 0 |
| currency.js | 0 | 0 | 1000 | 0 | 750 | 0 |
| @internationalized/number, en-US | 0 | 0 | 1000 | 0 | 750 | 0 |
| @internationalized/number, de-DE | 1000 | 0 | 0 | 0 | 0 | 0 |
| PostgreSQL `::numeric` | 0 | 750 | 0 | all | 750 | 0 |
| PostgreSQL `::money` | 0 | 0 | 250 | 750 | 750 | 0 |
| PostgreSQL `to_number(text, '999G999D99')` | 0 | 0 | 1000 | 0 | 750 | 0 |
| DuckDB `read_csv` | 0 | all | 0 | all | 750 | 0 |

France, Switzerland and India are in `results.json`.

What a wrong number looks like, with `parseFloat(text.replace(/,/g, ''))`:

| Written in Germany | Meant | Read |
|---|---|---|
| 422,96 | 422.96 | 42296 |
| 1.234,56 | 1234.56 | 1.23456 |
| 1.234 | 1234 | 1.234 |

Three things to take from the table:

- **Whole amounts are the trap.** With cents, 12 of the 28 readers refuse at least some German amounts, so somebody notices. Without cents, not one is refused, and 22 readers get three of four wrong. The two that turn the comma into a point are among them: they fixed the comma and forgot the point.
- **Removing the commas is right for one half of the world only.** It reads all 1,000 American amounts and not one German one with cents.
- **price-parser is the only one that reads every column of amounts without being told the country.** It takes three digits after the sign for thousands. That goes wrong when they aren't: of 1,000 petrol prices from 1.000 to 1.999 a litre it gets none right, in any country. 1.749 becomes 1749.

## Decide for the column

One amount can't say what its comma means. A column often can: 422,96 has two digits after the comma, so that comma can't stand for thousands. `separator.mjs` looks for such an amount and says `,`, `.`, `mixed` or `unknown`. With `unknown`, ask whoever made the file.

On the same columns it reads all amounts with cents, in all five countries. Of the whole amounts from the USA and Germany it reads the 250 below 1,000 and refuses the other 750, and it refuses every petrol price. It got none wrong.

## Run it

```
npm ci
pip install -r requirements.txt
node run.mjs     # also needs PowerShell 7, for .NET
npm test
```

The versions are in `package-lock.json` and `requirements.txt`, the counts in `results.json`.

## Limits

- Plain amounts: no currency signs, no minus, no brackets for negative ones.
- One country per column. A mixed column is reported as `mixed`, not repaired.
- An amount with three digits after its only comma or point says nothing to `separator.mjs`, unless there is a zero or more than three digits in front.
- PostgreSQL runs as PGlite with its default settings. `::money` depends on `lc_monetary`.

AI tools helped me write the code and this text. The code is under the MIT License.
