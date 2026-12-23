<p align="center">
  <a href="https://pivotek.mx"><img src="assets/pivotek-logo.svg" alt="PIVOTEK" width="200"></a>
</p>

<p align="right"><strong>English</strong> · <a href="README.es.md">Español</a></p>

<p align="center">
  <img src="assets/banner.svg" alt="actualiza-mx: inflation adjustment and surcharges on late Mexican federal taxes, legal interest and fines in UMA. A receipt shows $10,000.00 due on 2025-02-17, the INPC factor 1.0710, surcharges of 38.94% and a total of $14,880 on 2026-12-14." width="100%" />
</p>

<p align="center">
  <a href="https://github.com/BEG-lag/actualiza-mx/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/BEG-lag/actualiza-mx/actions/workflows/ci.yml/badge.svg" /></a>
  <img alt="Zero runtime dependencies" src="https://img.shields.io/badge/runtime%20deps-0-cfff45?labelColor=0a0c10" />
  <img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-7fd8ff?labelColor=0a0c10" />
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-eceee6?labelColor=0a0c10" /></a>
</p>

<!-- demo:start -->
<p align="center">
  <img src="assets/demo.gif" alt="Recording of the live app: a federal tax of $10,000.00 due on 17 February 2025 and paid on 14 December 2026 comes to $14,880 to pay, with the INPC factor 1.0710 (CFF art. 17-A), 22 months of surcharges adding up to 38.94% (CFF art. 21 and each year's Ley de Ingresos) and the breakdown line by line; then a fine of 100 UMA on 10 March 2026 converts to $11,731.00 at $117.31 a day." width="100%">
</p>
<p align="center"><sub>Real recording of <a href="https://beg-lag.github.io/actualiza-mx/">the live app</a> made with <a href="scripts/demo.ts"><code>scripts/demo.ts</code></a>. <a href="assets/demo.mp4">MP4 version</a>.</sub></p>
<!-- demo:end -->

# actualiza-mx

**Mexican tax and legal arithmetic, exact and tested.** A TypeScript library plus a static web calculator that:

1. **Computes the _actualización_ (inflation adjustment) and _recargos_ (surcharges)** on late federal taxes (Código Fiscal de la Federación, arts. 17-A, 20 and 21): the INPC of the month before the most recent month divided by the INPC of the month before the oldest, and the monthly surcharge rate of each year set by that year's Ley de Ingresos de la Federación (2003 to 2027, each checked against the DOF). The tax must have been due in February 2003 or later, because the INPC in the data starts in January of that year.
2. **Computes legal interest**, simple, between two dates: civil at 9% a year (Código Civil Federal, art. 2395) and commercial at 6% a year (Código de Comercio, art. 362).
3. **Converts fines** expressed in UMA or in days of minimum wage to pesos of the date you choose, up to the last published value: the UMA from January 28, 2016, and the minimum wage from 1993, by geographic area until 2015.

- **Exact to the centavo.** No floating point: exact fractions on `BigInt`, the factor truncated to the ten-thousandth as art. 17-A requires, and every rounding step documented.
- **Official data with its source.** The INPC, UMA and minimum wage come from [indicadores-mx](https://github.com/BEG-lag/indicadores-mx), which links each value to its source: the note in the Diario Oficial de la Federación or, for the INPC from 2003 to July 2018, INEGI's open data. Surcharge rates live in a data file that cites each year's Ley de Ingresos.
- **Honest about what is missing.** Whatever could not be confirmed in the official text is marked **[BRECHA DE DATO]** (data gap) and the calculator asks for it instead of guessing; default readings of the law are marked **[SUPUESTO]** (assumption).
- **Private by design.** The web app runs entirely in the browser, with no cookies or analytics, and works offline. The amount and dates stay in the page address after `#`, the part the browser does not send to the server; whoever receives the link can see them.

**Try it:** https://beg-lag.github.io/actualiza-mx/ (the Spanish interface has an English toggle).

## Contents

- [Quickstart](#quickstart)
- [Worked examples](#worked-examples)
- [Formulas and legal basis](#formulas-and-legal-basis)
- [Default readings a lawyer should check](#default-readings-a-lawyer-should-check)
- [Official data](#official-data)
- [Limitations](#limitations)
- [Development](#development)
- [Disclaimer](#disclaimer)
- [Author](#author)

## Quickstart

### Library

Not on npm yet. Install it from GitHub (it builds on install):

```bash
npm install github:BEG-lag/actualiza-mx
```

```ts
import { calcularActualizacion, calcularInteresLegal, convertirMulta } from 'actualiza-mx';

// 1. Inflation adjustment and surcharges (CFF arts. 17-A and 21)
const r = calcularActualizacion({
  monto: '10000',
  fechaVencimiento: '2025-02-17', // last day of the legal term
  fechaPago: '2026-12-14',
});
r.factor;                    // '1.0710'  (INPC 2026-11 148.176 / INPC 2025-01 138.343)
r.actualizacion.formatted;   // '$710.00'
r.recargos?.meses;           // 22
r.recargos?.tasaTotal;       // '38.94'   (11 months x 1.47% of 2025 + 11 x 2.07% of 2026)
r.recargos?.importe?.formatted; // '$4,170.47'
r.totalAPagar?.formatted;    // '$14,880.00' (rounded to the peso, art. 20)
r.lecturas;                  // other readings of the law and the total each one gives
r.avisos;                    // notes in Spanish and English, e.g. when the INPC is not published yet

// 2. Legal interest (CCF 2395 / CCo 362)
calcularInteresLegal({ capital: '100000', tipo: 'civil', desde: '2025-01-15', hasta: '2025-07-15' })
  .interes.formatted;        // '$4,463.01' (181 days)

// 3. Fines in UMA or minimum wages
convertirMulta({ cantidad: '100', unidad: 'uma', fecha: '2026-03-10' }).pesos.formatted; // '$11,731.00'
convertirMulta({ cantidad: '30', unidad: 'auto', fecha: '2010-05-05' }).pesos.formatted; // '$1,723.80' (area A)
```

The API uses the Spanish legal terms on purpose (`monto`, `recargos`, `actualizacion`), since they are terms of art with no exact English equivalent. If the surcharge rate of a year is missing, `total` and `totalAPagar` are `null`: a total without the surcharges is never given. Everything is typed (`ActualizacionResult`, `InteresResult`, `MultaResult`, `Notice`). Invalid input throws `CalculationInputError` with the message in `es` and `en`.

<details>
<summary>Options of each function</summary>

| Function | Field | Meaning | Default |
|---|---|---|---|
| `calcularActualizacion` | `monto`, `fechaVencimiento`, `fechaPago` | Historical amount and `YYYY-MM-DD` dates | required |
| | `recargos` | Compute surcharges | `true` |
| | `topeMesesRecargos` | Cap on months of surcharges; `null` for the cases of art. 67 | `60` |
| | `tasasManuales` | Monthly mora rate by year, e.g. `{ 2028: '2.07' }`; wins over the table | none |
| | `tasaFaltantes` | Monthly mora rate for every year without data | none |
| | `inpc`, `tablaTasas`, `tablaMensual` | Your own series instead of the bundled ones | bundled |
| `calcularInteresLegal` | `capital`, `tipo` (`civil` or `mercantil`), `desde`, `hasta` | `desde` is the due date (not counted), `hasta` is counted | required |
| | `baseDias` | `365` or `360` | `365` |
| `convertirMulta` | `cantidad`, `fecha` | Number of UMA or of days of wage | required |
| | `unidad` | `auto`, `uma` or `salario-minimo` | required |
| | `zona` | `general`, `zlfn`, `a`, `b` or `c` | `general` |
| | `datos` | Your own series, e.g. `datasetFromApi(...)` with files downloaded from indicadores-mx | bundled |

</details>

### Web calculator

```bash
npm install
npm run dev        # http://localhost:5173
npm run build:web  # static site in web-dist/
```

On load the page asks the indicadores-mx API for the latest series; for each series it uses the copy with the most recent value, without mixing them, and says which are live and which come from the bundled copy, with the DOF date it reaches. Offline it uses the copy. The service worker asks for the published page first and uses the saved copy only offline or if the server fails; it does not store the API's answers. Amounts take a decimal point and commas only for thousands; "10,5", "1.234,56" or "1.000" are rejected with a message. The address keeps the calculation of the open tab after `#` (`#c=act&monto=10000&venc=2025-02-17&pago=2026-12-14`), which does not travel to the server. Links made before December 23, 2026 carried it after `?`: they still open and are converted to `#`, but the first time one is opened in a browser that data does reach the server that hosts the page (GitHub Pages). "Print or PDF" includes the month-by-month surcharge table.

## Worked examples

Each case is in the tests ([`test/`](test)) with the arithmetic in comments. There is at least one case per formula.

**Adjustment and surcharges.** $10,000 due on 2025-02-17 and paid on 2026-12-14.

| Step | Computation | Result |
|---|---|---|
| Month before the oldest | February 2025 minus one | January 2025, INPC 138.343 |
| Month before the most recent | December 2026 minus one | November 2026, INPC 148.176 |
| Factor (art. 17-A) | 148.176 / 138.343 = 1.07107696, truncated to the ten-thousandth | 1.0710 |
| Adjusted amount | $10,000.00 x 1.0710 | $10,710.00 |
| Months of mora (art. 21) | 2025-02-17 to 2026-12-14: 21 whole months and a fraction | 22 |
| Rate of each month | 11 months starting in 2025: LIF 2025 0.98% plus 50% = 1.47%; 11 starting in 2026: LIF 2026 1.38% plus 50% = 2.07% | |
| Accumulated rate | 11 x 1.47% + 11 x 2.07% = 16.17% + 22.77% | 38.94% |
| Surcharges | $10,710.00 x 38.94% = 4,170.474 | $4,170.47 |
| Total | $10,710.00 + $4,170.47 | $14,880.47 |
| For payment (art. 20) | 47 centavos go down to the peso | $14,880 |

Other cases in the tests: the 2017 to 2018 change of rate (1.13% to 1.47%) mid-period; a 2003 payment with the monthly rates the SHCP published; an INPC older than August 2018; a late payment within the same month (factor 1, one month of surcharges); a factor below 1 (April 2020); an INPC not yet published, or published after the payment date; the five-year cap and its art. 67 exception.

**Legal interest.** $100,000 of a civil debt due on 2025-01-15, through 2025-07-15: 181 days; 100,000 x 9% x 181 / 365 = **$4,463.01**. Commercial: $250,000 from 2024-03-01 to 2025-03-01, 365 days at 6% = **$15,000.00** (on a 360-day base: $15,208.33).

**Fines.** 100 UMA on 2026-03-10: 100 x $117.31 = **$11,731.00**. 20 UMA on 2023-01-31 (the 2022 UMA still applies): 20 x $96.22 = **$1,924.40**. 30 days of minimum wage on 2010-05-05 in area A: 30 x $57.46 = **$1,723.80**.

## Formulas and legal basis

| Computation | Formula | Legal basis |
|---|---|---|
| Adjustment factor | INPC of the month before the most recent / INPC of the month before the oldest; to the ten-thousandth; 1 if below 1; no fractions of a month; if the DOF had not published the required INPC on the payment date, the last published one; 1 if due and paid in the same month | CFF arts. 17-A, paragraphs one, two, five and last, and 20, second paragraph |
| Adjustment period when late | from the month the payment was due to the month it is made | CFF art. 21, first paragraph |
| Surcharges | adjusted amount x sum of the monthly rates of each month or fraction of mora; rate = the LIF rate plus 50%, to the hundredth | CFF art. 21, paragraphs one, two and five; LIF of each year |
| Payment rounding | 1 to 50 centavos go down to the peso, 51 to 99 go up | CFF art. 20, tenth paragraph |
| Civil legal interest | principal x 9% x days / 365 | CCF art. 2395 |
| Commercial legal interest | principal x 6% x days / 365, from the day after the due date | CCo art. 362 |
| Fine in UMA | quantity x daily UMA in force on the date | CPEUM art. 26, section B; Ley para Determinar el Valor de la UMA; desindexation decree (DOF 2016-01-27), transitory articles |
| Fine in minimum wages | quantity x daily minimum wage in force on the date and zone | CONASAMI resolutions |

The article texts come from [leyes-mx](https://github.com/BEG-lag/leyes-mx): CFF as last amended DOF 2026-04-09, CCF 2025-11-14 and CCo 2026-02-18.

**Rounding.** The factor is truncated to four decimals. The adjusted amount, the adjustment and the surcharges are rounded to the centavo (half up). Surcharges are computed on the adjusted amount already rounded. Interest and fines are computed exactly and rounded once to the centavo.

## Default readings a lawyer should check

The law does not settle everything. These are the readings the tool makes without asking; a lawyer should check them for each case. The page shows a summary next to the result and, when another reading changes the total, says what it would be (`lecturas`):

1. **[SUPUESTO] Counting months of surcharges.** A month of mora closes on the same day of the next month (due January 17, paying on February 17 is one month; on the 18th, two). If the day does not exist, the last day of the month counts. Another reading: the first business day of the next month (CFF art. 12, fourth paragraph); from 2025-01-31 to 2025-03-01 it gives one month instead of two, and the tool says so.
2. **[SUPUESTO] Year of the rate.** Each month of mora takes the rate of the LIF of the year in which that month starts (the day after the due date or after its monthly anniversary). Another reading would assign rates by the calendar months of the adjustment period; the result only changes when the rate changed between years, as in 2018 (1.13% to 1.47%) and in 2026 (1.47% to 2.07%). From 2003 to 2005 each month of mora takes the rate the SHCP published for the calendar month in which it starts; there the other reading changes from month to month, not from year to year.
3. **[SUPUESTO] Rounding from 2009 to 2011.** 0.75% x 1.5 = 1.125%; the rule to round to the hundredth entered the CFF in 2012. From 2006 to 2008 the Resolución Miscelánea Fiscal set 1.13% (rules 11.13, 11.12 and I.12.9). From 2009 to 2011 it does not state it and the same 1.13% is used; if the period touches those years, the total at 1.125% is shown.
4. **[SUPUESTO] Truncating, not rounding, the factor.** "To the ten-thousandth" is read as truncating at the fourth decimal, which is the SAT's practice.
5. **[SUPUESTO] Base of the surcharges.** They apply to the adjusted amount rounded to the centavo.
6. **[SUPUESTO] INPC before August 2018.** The series INEGI re-expressed on the 2018 base is used. The factor may differ in the fourth decimal from the one computed at the time with the base then in force. The DOF also published that historical series on the 2018 base (note 5538666).
7. **[SUPUESTO] Five-year cap.** Applied by default; remove it only in the cases of CFF art. 67 and while the authority's powers have not lapsed (art. 21, second paragraph). Without the cap, and past 60 months of mora, the tool says what the total would be with it.
8. **[SUPUESTO] Legal interest on a 365-day base and calendar days,** from the day after the due date through the end date included. The 360-day base is an option **to be checked**: with calendar days, a full year gives 9.125% instead of 9% (civil) or 6.0833% instead of 6% (commercial), and the tool says what it would be over 365. CCF art. 2395 and CCo art. 362 set the rate by year without stating the base; CCF art. 2117 caps damages for non-payment at the legal interest, unless otherwise agreed. In a period with a February 29 the interest slightly exceeds the annual rate; the tool says what it would be without that day.
9. **[SUPUESTO] Legal interest is simple,** with no compounding (CCo art. 363 and CCF art. 2397 restrict interest on interest).
10. **[SUPUESTO] "General minimum wage" before October 1, 2015 is that of area A** (the Distrito Federal's). On November 27, 2012 the old area B (Guadalajara and Monterrey, among others) moved to area A and the old area C was renamed B (DOF 2012-11-26): if you choose B between that date and September 2015, the tool warns you.
11. **[SUPUESTO] The UMA applies from January 28, 2016,** the day the desindexation decree came into force, with that day's general minimum wage ($73.04).
12. **[SUPUESTO] Date of the fine's value.** The user picks it (infraction, ruling or payment); which date governs depends on the rule behind each fine.
13. **[SUPUESTO] Published INPC.** Art. 17-A speaks of the last index "published by" INEGI; art. 20 says it is published in the DOF within the first ten days of the next month. The one the DOF had already published on the payment date is used, and its date is shown. If it was published that same day it counts as published, and the total with the previous index is shown. If INEGI posted it earlier on its site, the result with that index appears as another reading.
14. **[SUPUESTO] Due date on a Friday or non-business day.** The term extends to the next business day (CFF art. 12, fifth paragraph; for Fridays, when paying at an authorized bank). The date entered is not moved: the tool warns and shows the result with the extension. It knows only the days art. 12 lists: February 5, March 21 and November 20 through June 28, 2006 and, from June 29, the Mondays that commemorate them ([amendment DOF 2006-06-28](https://www.diputados.gob.mx/LeyesBiblio/ref/cff/CFF_ref35_28jun06.pdf), sole transitory article). It does not know bank or office closures for other reasons.
15. **[SUPUESTO] Civil debt with no agreed term.** Interest runs from 30 days after formal demand (CCF arts. 2080 and 2105); the user enters that date.
16. **[SUPUESTO] Less than a month late, across a change of month.** The amount is adjusted, because art. 21 counts from the month the payment was due. Another reading: it is not, because taxes are not adjusted for fractions of a month (CFF art. 17-A, first paragraph); that total is shown. $10,000 from 2025-01-31 to 2025-02-12 gives $10,175 with the adjustment and $10,147 without it.
17. **Out of scope:** surcharges for extensions or installments (CFF art. 66), aprovechamientos with their own rules, and state or municipal taxes.

## Official data

**INPC, UMA and minimum wage.** From the static API of [indicadores-mx](https://beg-lag.github.io/indicadores-mx/) (`v1/{series}/all.json`). The library bundles a copy in [`src/data/snapshot/`](src/data/snapshot) that a scheduled workflow ([`update-data.yml`](.github/workflows/update-data.yml)) refreshes every month when INEGI publishes the INPC; the web page also fetches the live version on load. If the copy already has a value the API lacks, the copy wins until the API catches up. No value is extended beyond its period: the UMA ends on the following January 31 and the minimum wage on December 31; after that it is **[BRECHA DE DATO]**. The INPC covers January 2003 on, the UMA 2016 on and the minimum wage 1993 on.

**Surcharge rates.** [`src/data/recargos-lif.json`](src/data/recargos-lif.json) holds, for each year, the monthly rate for extensions (_prórroga_) set by the Ley de Ingresos de la Federación, the article, the DOF publication date, the link and whether it was checked against the official text. The mora rate is derived from it (plus 50%, to the hundredth): 1.13% from 2004 to 2017, 1.47% from 2018 to 2025 and 2.07% in 2026 and 2027 (the 2026 LIF raised the base from 0.98% to 1.38% and moved it to art. 11). For 2003 to 2005 it also holds the 36 monthly rates the SHCP published. The 25 laws and 36 notices were checked against their official text. The readable table with its sources is in [`docs/fuentes.md`](docs/fuentes.md) (Spanish). For 2028 on, or any period outside the table, the calculator says **[BRECHA DE DATO]** and asks for the rate.

## Limitations

- It does not decide whether a tax is owed or its historical amount: it starts from it.
- It warns about due dates on Fridays and non-business days but does not move them, and it does not apply administrative relief, waivers or reductions.
- Fines are only converted to pesos: their minimum or maximum and their own adjustment (CFF art. 70) are not computed.
- Agreed interest and usury review are out of scope; only legal interest.
- State civil codes may set another legal rate; only the federal one is here.

## Development

```bash
npm install
npm run check         # types + lint + em-dash check + tests with coverage + build
npm run test:watch
npm run data:update   # refresh the copy from indicadores-mx
npm run demo          # re-record assets/demo.gif and demo.mp4 from the live site (needs Chrome and ffmpeg)
```

- **Tests** ([`test/`](test)): hand-worked cases for every formula, edge cases (months without the day, leap years, factor below 1, unpublished INPC, five-year cap, rate changes), the API reader, the sources page and the URL state. CI enforces coverage thresholds.
- **CI** ([`ci.yml`](.github/workflows/ci.yml)): types, lint, tests with coverage and build on Node 22 and 24. [`pages.yml`](.github/workflows/pages.yml) publishes the calculator on GitHub Pages.

## Disclaimer

**Informational tool. It is not legal advice or tax advice.** Results depend on official data that may be corrected and on readings of the law that must be checked with the competent authority (SAT, courts) or a professional for each case.

## Author

**Benjamín Esponda García**, Mexican corporate lawyer in Mexico City who builds legal tools with AI.

- Site: [pivotek.mx](https://pivotek.mx)
- For lawyers: [Con Criterio](https://concriterio.mx), an AI kit for legal practice in Mexico.

Built with AI assistance (Claude Code). Issues and corrections are welcome, especially on legal interpretation.

Released under the [MIT license](LICENSE).
