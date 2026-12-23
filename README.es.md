<p align="center">
  <a href="https://pivotek.mx"><img src="assets/pivotek-logo.svg" alt="PIVOTEK" width="200"></a>
</p>

<p align="right"><a href="README.md">English</a> · <strong>Español</strong></p>

<p align="center">
  <img src="assets/banner.svg" alt="actualiza-mx: actualización y recargos de contribuciones federales, interés legal y multas en UMA. Un recibo muestra $10,000.00 que debieron pagarse el 2025-02-17, el factor del INPC 1.0710, recargos de 38.94% y un total de $14,880 al 2026-12-14." width="100%" />
</p>

<p align="center">
  <a href="https://github.com/BEG-lag/actualiza-mx/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/BEG-lag/actualiza-mx/actions/workflows/ci.yml/badge.svg" /></a>
  <img alt="Cero dependencias en tiempo de ejecución" src="https://img.shields.io/badge/runtime%20deps-0-cfff45?labelColor=0a0c10" />
  <img alt="TypeScript estricto" src="https://img.shields.io/badge/TypeScript-strict-7fd8ff?labelColor=0a0c10" />
  <a href="LICENSE"><img alt="Licencia MIT" src="https://img.shields.io/badge/license-MIT-eceee6?labelColor=0a0c10" /></a>
</p>

<!-- demo:start -->
<p align="center">
  <img src="assets/demo.gif" alt="Grabación de la app en vivo: una contribución federal de $10,000.00 que venció el 17 de febrero de 2025 y se paga el 14 de diciembre de 2026 da $14,880 a pagar, con el factor del INPC 1.0710 (CFF art. 17-A), 22 meses de recargos que suman 38.94% (CFF art. 21 y la Ley de Ingresos de cada año) y el desglose renglón por renglón; después, una multa de 100 UMA al 10 de marzo de 2026 equivale a $11,731.00 a $117.31 diarios." width="100%">
</p>
<p align="center"><sub>Grabación real de <a href="https://beg-lag.github.io/actualiza-mx/">la app en vivo</a> con <a href="scripts/demo.ts"><code>scripts/demo.ts</code></a>. <a href="assets/demo.mp4">Versión MP4</a>.</sub></p>
<!-- demo:end -->

# actualiza-mx

**Aritmética fiscal y legal mexicana, exacta y probada.** Una biblioteca de TypeScript y una calculadora web estática que:

1. **Actualizan y calculan recargos** de contribuciones federales pagadas tarde (Código Fiscal de la Federación, arts. 17-A, 20 y 21): factor del INPC del mes anterior al más reciente entre el del mes anterior al más antiguo, y tasa de recargos mensual de cada año según su Ley de Ingresos de la Federación (de 2003 a 2027, cada una cotejada con el DOF). La contribución debe haber vencido en febrero de 2003 o después, porque el INPC de los datos empieza en enero de ese año.
2. **Calculan el interés legal** simple entre dos fechas: civil al 9% anual (Código Civil Federal, art. 2395) y mercantil al 6% anual (Código de Comercio, art. 362).
3. **Convierten multas** expresadas en UMA o en días de salario mínimo a pesos de la fecha que elijas, hasta el último valor publicado: UMA desde el 28 de enero de 2016 y salario mínimo desde 1993, por área geográfica hasta 2015.

- **Exacta al centavo.** Sin punto flotante: fracciones exactas sobre `BigInt`, con el factor truncado al diezmilésimo como pide el art. 17-A y el redondeo de cada renglón documentado.
- **Datos oficiales con su fuente.** El INPC, la UMA y el salario mínimo vienen de [indicadores-mx](https://github.com/BEG-lag/indicadores-mx), que liga cada valor a su fuente: la nota del Diario Oficial de la Federación o, para el INPC de 2003 a julio de 2018, los datos abiertos del INEGI. Las tasas de recargos están en un archivo de datos con la Ley de Ingresos de cada año.
- **Honesta con lo que falta.** Lo que no se pudo confirmar en el texto oficial está marcado **[BRECHA DE DATO]** y la calculadora lo pide en vez de inventarlo; las interpretaciones por omisión se marcan **[SUPUESTO]**.
- **Privada.** La calculadora corre completa en el navegador, sin cookies ni analítica, y funciona sin conexión. El monto y las fechas quedan en la dirección de la página después de `#`, parte que el navegador no envía al servidor; quien reciba la liga sí los ve.

**Pruébala:** https://beg-lag.github.io/actualiza-mx/ (la interfaz en español tiene botón para inglés).

## Contenido

- [Inicio rápido](#inicio-rápido)
- [Ejemplos resueltos a mano](#ejemplos-resueltos-a-mano)
- [Fórmulas y fundamento](#fórmulas-y-fundamento)
- [Interpretaciones por omisión que hay que validar](#interpretaciones-por-omisión-que-hay-que-validar)
- [Datos oficiales](#datos-oficiales)
- [Limitaciones](#limitaciones)
- [Desarrollo](#desarrollo)
- [Aviso](#aviso)
- [Autor](#autor)

## Inicio rápido

### Biblioteca

Todavía no está publicada en npm. Se instala desde GitHub (se compila al instalar):

```bash
npm install github:BEG-lag/actualiza-mx
```

```ts
import { calcularActualizacion, calcularInteresLegal, convertirMulta } from 'actualiza-mx';

// 1. Actualización y recargos (CFF arts. 17-A y 21)
const r = calcularActualizacion({
  monto: '10000',
  fechaVencimiento: '2025-02-17', // último día del plazo
  fechaPago: '2026-12-14',
});
r.factor;                    // '1.0710'  (INPC 2026-11 148.176 ÷ INPC 2025-01 138.343)
r.actualizacion.formatted;   // '$710.00'
r.recargos?.meses;           // 22
r.recargos?.tasaTotal;       // '38.94'   (11 meses × 1.47% de 2025 + 11 × 2.07% de 2026)
r.recargos?.importe?.formatted; // '$4,170.47'
r.totalAPagar?.formatted;    // '$14,880.00' (ajuste al peso del art. 20)
r.lecturas;                  // otras lecturas de la ley y el total que daría cada una
r.avisos;                    // avisos en español e inglés, por ejemplo si el INPC aún no se publica

// 2. Interés legal (CCF 2395 / CCo 362)
calcularInteresLegal({ capital: '100000', tipo: 'civil', desde: '2025-01-15', hasta: '2025-07-15' })
  .interes.formatted;        // '$4,463.01' (181 días)

// 3. Multas en UMA o salario mínimo
convertirMulta({ cantidad: '100', unidad: 'uma', fecha: '2026-03-10' }).pesos.formatted; // '$11,731.00'
convertirMulta({ cantidad: '30', unidad: 'auto', fecha: '2010-05-05' }).pesos.formatted; // '$1,723.80' (área A)
```

Si falta la tasa de recargos de un año, `total` y `totalAPagar` son `null`: nunca se da un total sin los recargos. Todo está tipado (`ActualizacionResult`, `InteresResult`, `MultaResult`, `Notice`). Una captura inválida lanza `CalculationInputError` con el mensaje en `es` y `en`.

<details>
<summary>Opciones de cada función</summary>

| Función | Campo | Significado | Por omisión |
|---|---|---|---|
| `calcularActualizacion` | `monto`, `fechaVencimiento`, `fechaPago` | Contribución histórica y fechas `AAAA-MM-DD` | obligatorio |
| | `recargos` | Calcular recargos | `true` |
| | `topeMesesRecargos` | Tope de meses de recargos; `null` para los casos del art. 67 | `60` |
| | `tasasManuales` | Tasa mensual de mora por año, por ejemplo `{ 2028: '2.07' }`; gana a la tabla | ninguna |
| | `tasaFaltantes` | Tasa mensual de mora para todo año sin dato | ninguna |
| | `inpc`, `tablaTasas`, `tablaMensual` | Series propias en lugar de las incluidas | incluidas |
| `calcularInteresLegal` | `capital`, `tipo` (`civil` o `mercantil`), `desde`, `hasta` | `desde` es el vencimiento (no cuenta), `hasta` sí cuenta | obligatorio |
| | `baseDias` | `365` o `360` | `365` |
| `convertirMulta` | `cantidad`, `fecha` | Número de UMA o de días de salario | obligatorio |
| | `unidad` | `auto`, `uma` o `salario-minimo` | obligatorio |
| | `zona` | `general`, `zlfn`, `a`, `b` o `c` | `general` |
| | `datos` | Series propias, por ejemplo `datasetFromApi(...)` con lo descargado de indicadores-mx | incluidas |

</details>

### Calculadora web

```bash
npm install
npm run dev        # http://localhost:5173
npm run build:web  # sitio estático en web-dist/
```

Al abrir, la página pide a la API de indicadores-mx la versión más reciente de las series; por cada serie usa la que tenga el dato más reciente, sin mezclarlas, y dice cuáles son en vivo y cuáles de la copia incluida, con la fecha del DOF hasta la que llega. Sin conexión usa la copia. El service worker pide primero la página publicada y usa la copia guardada sólo sin conexión o si el servidor falla; no guarda las respuestas de la API. Los montos se escriben con punto decimal y coma sólo para los miles; "10,5", "1.234,56" o "1.000" se rechazan con un mensaje. La dirección guarda el cálculo de la pestaña abierta después de `#` (`#c=act&monto=10000&venc=2025-02-17&pago=2026-12-14`), parte que no viaja al servidor. Las ligas anteriores al 23 de diciembre de 2026 lo llevaban después de `?`: siguen abriendo y se convierten a `#`, pero al abrirlas por primera vez en un navegador esos datos sí llegan al servidor que aloja la página (GitHub Pages). "Imprimir o PDF" incluye el detalle mes por mes de los recargos.

## Ejemplos resueltos a mano

Cada caso está en las pruebas ([`test/`](test)) con la aritmética en comentarios. Hay al menos un caso por fórmula.

**Actualización y recargos.** $10,000 que debieron pagarse el 2025-02-17 y se pagan el 2026-12-14.

| Paso | Cálculo | Resultado |
|---|---|---|
| Mes anterior al más antiguo | febrero de 2025 menos uno | enero de 2025, INPC 138.343 |
| Mes anterior al más reciente | diciembre de 2026 menos uno | noviembre de 2026, INPC 148.176 |
| Factor (art. 17-A) | 148.176 ÷ 138.343 = 1.07107696, truncado al diezmilésimo | 1.0710 |
| Contribución actualizada | $10,000.00 × 1.0710 | $10,710.00 |
| Meses de mora (art. 21) | del 2025-02-17 al 2026-12-14: 21 meses completos y una fracción | 22 |
| Tasa de cada mes | 11 meses que empiezan en 2025: 0.98% de la LIF 2025 más 50% = 1.47%; 11 que empiezan en 2026: 1.38% de la LIF 2026 más 50% = 2.07% | |
| Tasa acumulada | 11 × 1.47% + 11 × 2.07% = 16.17% + 22.77% | 38.94% |
| Recargos | $10,710.00 × 38.94% = 4,170.474 | $4,170.47 |
| Total | $10,710.00 + $4,170.47 | $14,880.47 |
| Para pago (art. 20) | 47 centavos bajan al peso | $14,880 |

Otros casos en las pruebas: el cambio de tasa de 2017 a 2018 (1.13% a 1.47%) a mitad del periodo; un pago de 2003 con las tasas mensuales que publicaba la SHCP; un INPC anterior a agosto de 2018; el pago tardío dentro del mismo mes (factor 1, un mes de recargos); un factor menor a 1 (abril de 2020); un INPC aún no publicado, o publicado después del día del pago; el tope de cinco años y su excepción del art. 67.

**Interés legal.** $100,000 de una deuda civil vencida el 2025-01-15, hasta el 2025-07-15: 181 días; 100,000 × 9% × 181 ÷ 365 = **$4,463.01**. Mercantil: $250,000 del 2024-03-01 al 2025-03-01, 365 días al 6% = **$15,000.00** (con base 360: $15,208.33).

**Multas.** 100 UMA al 2026-03-10: 100 × $117.31 = **$11,731.00**. 20 UMA al 2023-01-31 (todavía rige la UMA de 2022): 20 × $96.22 = **$1,924.40**. 30 días de salario mínimo al 2010-05-05 en el área A: 30 × $57.46 = **$1,723.80**.

## Fórmulas y fundamento

| Cálculo | Fórmula | Fundamento |
|---|---|---|
| Factor de actualización | INPC del mes anterior al más reciente ÷ INPC del mes anterior al más antiguo; hasta el diezmilésimo; si es menor a 1, es 1; sin fracciones de mes; si el INPC requerido no se había publicado en el DOF el día del pago, el último publicado; si vence y se paga en el mismo mes, 1 | CFF arts. 17-A, párrafos primero, segundo, quinto y último, y 20, segundo párrafo |
| Periodo de actualización en mora | desde el mes en que debió pagarse hasta el mes en que se paga | CFF art. 21, primer párrafo |
| Recargos | contribución actualizada × suma de las tasas mensuales de cada mes o fracción de mora; tasa = la de la LIF más 50%, a la centésima | CFF art. 21, párrafos primero, segundo y quinto; LIF de cada año |
| Ajuste para pago | 1 a 50 centavos bajan al peso, 51 a 99 suben | CFF art. 20, décimo párrafo |
| Interés legal civil | capital × 9% × días ÷ 365 | CCF art. 2395 |
| Interés legal mercantil | capital × 6% × días ÷ 365, desde el día siguiente al vencimiento | CCo art. 362 |
| Multa en UMA | cantidad × UMA diaria vigente en la fecha | CPEUM art. 26, apartado B; Ley para Determinar el Valor de la UMA; Decreto de desindexación (DOF 27-01-2016), transitorios |
| Multa en salario mínimo | cantidad × salario mínimo diario vigente en la fecha y la zona | Resoluciones de la CONASAMI |

Los textos de los artículos se tomaron de [leyes-mx](https://github.com/BEG-lag/leyes-mx): CFF con última reforma DOF 09-04-2026, CCF 14-11-2025 y CCo 18-02-2026.

**Redondeo.** El factor se trunca a cuatro decimales. La contribución actualizada, la actualización y los recargos se redondean al centavo (mitad hacia arriba). Los recargos se calculan sobre la contribución actualizada ya redondeada. El interés y las multas se calculan exactos y se redondean una vez al centavo.

## Interpretaciones por omisión que hay que validar

La ley no resuelve todo. Estas son las lecturas que la herramienta hace sin preguntar; un abogado debe validarlas para cada caso. La página muestra un resumen junto al resultado y, cuando otra lectura cambia el total, dice cuánto daría (`lecturas`):

1. **[SUPUESTO] Conteo de meses de recargos.** Un mes de mora se cierra el mismo día del mes siguiente (vence el 17 de enero, pagar el 17 de febrero es un mes; el 18, dos). Si el día no existe, cuenta el último del mes. Otra lectura: el primer día hábil del mes siguiente (art. 12, cuarto párrafo, del CFF); del 2025-01-31 al 2025-03-01 da un mes en vez de dos, y se avisa.
2. **[SUPUESTO] Año de la tasa.** Cada mes de mora toma la tasa de la LIF del año en que empieza ese mes (el día siguiente al vencimiento o a su aniversario mensual). Otra lectura asignaría la tasa por los meses calendario del periodo de actualización; sólo cambia el resultado cuando la tasa cambió entre años, como en 2018 (1.13% a 1.47%) y en 2026 (1.47% a 2.07%). De 2003 a 2005 cada mes de mora toma la tasa que la SHCP publicó para el mes calendario en que empieza; ahí la otra lectura cambia de un mes a otro, no de un año a otro.
3. **[SUPUESTO] Redondeo de 2009 a 2011.** 0.75% × 1.5 = 1.125%; la regla de redondeo a la centésima entró al CFF en 2012. De 2006 a 2008 la Resolución Miscelánea Fiscal fijó 1.13% (reglas 11.13, 11.12 y I.12.9). De 2009 a 2011 no la trae y se usa el mismo 1.13%; si el periodo toca esos años, se muestra el total con 1.125%.
4. **[SUPUESTO] Truncar y no redondear el factor.** "Hasta el diezmilésimo" se lee como truncar al cuarto decimal, que es la práctica del SAT.
5. **[SUPUESTO] Base de los recargos.** Se aplican a la contribución actualizada redondeada al centavo.
6. **[SUPUESTO] INPC anterior a agosto de 2018.** Se usa la serie que el INEGI reexpresó en base 2018. El factor puede diferir en el cuarto decimal del que se calculaba entonces con la base vigente. El DOF también publicó esa serie histórica en base 2018 (nota 5538666).
7. **[SUPUESTO] Tope de cinco años.** Se aplica por omisión; quítalo sólo en los casos del art. 67 del CFF y mientras no se extingan las facultades de la autoridad (art. 21, segundo párrafo). Sin tope, y con más de 60 meses de mora, se avisa cuánto sería con él.
8. **[SUPUESTO] Interés legal con base 365 y días naturales,** desde el día siguiente al vencimiento y hasta el día final incluido. La base de 360 días es una opción **por validar**: con días naturales, un año completo da 9.125% en lugar de 9% (civil) o 6.0833% en lugar de 6% (mercantil), y se avisa cuánto sería sobre 365. Los arts. 2395 del CCF y 362 del CCo fijan la tasa por año sin decir la base; el art. 2117 del CCF limita los daños por falta de pago al interés legal, salvo convenio en contrario. En un periodo con 29 de febrero el interés rebasa un poco la tasa anual; se avisa cuánto sería sin ese día.
9. **[SUPUESTO] El interés legal es simple,** sin capitalización (art. 363 CCo y art. 2397 CCF limitan el anatocismo).
10. **[SUPUESTO] "Salario mínimo general" antes del 1 de octubre de 2015 es el del área A** (la del Distrito Federal). El 27 de noviembre de 2012 la antigua área B (Guadalajara y Monterrey, entre otros) pasó al área A y la antigua área C se renombró B (DOF 26-11-2012): si eliges B entre esa fecha y septiembre de 2015, la calculadora lo advierte.
11. **[SUPUESTO] La UMA rige desde el 28 de enero de 2016,** día en que entró en vigor el Decreto de desindexación, con el valor del salario mínimo general de ese día ($73.04).
12. **[SUPUESTO] Fecha del valor de la multa.** El usuario elige la fecha (infracción, resolución o pago); qué fecha manda depende de la norma de cada multa.
13. **[SUPUESTO] INPC publicado.** El art. 17-A habla del último índice "publicado por" el INEGI; el art. 20 dice que se publica en el DOF en los primeros diez días del mes siguiente. Se usa el que el DOF ya había publicado el día del pago y se muestra su fecha. Si se publicó ese mismo día cuenta como publicado, y se muestra el total con el índice anterior. Si el INEGI lo difundió antes en su sitio, el resultado con ese índice aparece como otra lectura.
14. **[SUPUESTO] Vencimiento en viernes o día inhábil.** El plazo se prorroga al siguiente día hábil (art. 12, quinto párrafo, del CFF; el viernes, si se paga en banco autorizado). La fecha capturada no se mueve: se avisa y se muestra el resultado con la prórroga. Sólo conoce los días del art. 12: el 5 de febrero, el 21 de marzo y el 20 de noviembre hasta el 28 de junio de 2006 y, desde el 29, los lunes que los conmemoran ([reforma DOF 28-06-2006](https://www.diputados.gob.mx/LeyesBiblio/ref/cff/CFF_ref35_28jun06.pdf), transitorio único). No conoce los cierres de bancos u oficinas por otra causa.
15. **[SUPUESTO] Deuda civil sin plazo.** El interés corre desde 30 días después de la interpelación (arts. 2080 y 2105 del CCF); esa fecha la captura el usuario.
16. **[SUPUESTO] Menos de un mes de atraso que cruza de un mes a otro.** Se actualiza, porque el art. 21 cuenta desde el mes en que debió pagarse. Otra lectura: no, porque las contribuciones "no se actualizarán por fracciones de mes" (art. 17-A, primer párrafo, del CFF); se muestra ese total. $10,000 del 2025-01-31 al 2025-02-12 dan $10,175 con actualización y $10,147 sin ella.
17. **Fuera de alcance:** recargos por prórroga o pago a plazos (art. 66 CFF), aprovechamientos con reglas propias y contribuciones locales.

## Datos oficiales

**INPC, UMA y salario mínimo.** Vienen de la API estática de [indicadores-mx](https://beg-lag.github.io/indicadores-mx/) (`v1/{serie}/all.json`). La biblioteca incluye una copia en [`src/data/snapshot/`](src/data/snapshot) que un flujo programado ([`update-data.yml`](.github/workflows/update-data.yml)) renueva cada mes cuando el INEGI publica el INPC; la página web además pide la versión en vivo al abrir. Si la copia ya trae un valor que la API aún no tiene, gana la copia hasta que la API lo alcance. Ningún valor se extiende más allá de su vigencia: la UMA termina el 31 de enero siguiente y el salario mínimo el 31 de diciembre; después es **[BRECHA DE DATO]**. El INPC cubre desde enero de 2003, la UMA desde 2016 y el salario mínimo desde 1993.

**Tasas de recargos.** [`src/data/recargos-lif.json`](src/data/recargos-lif.json) trae, por año, la tasa mensual de prórroga que fija la Ley de Ingresos de la Federación, el artículo, la fecha de publicación en el DOF, la liga y si se cotejó con el texto oficial. La tasa de mora se calcula de ahí (más 50%, a la centésima): 1.13% de 2004 a 2017, 1.47% de 2018 a 2025 y 2.07% en 2026 y 2027 (la LIF 2026 subió la base de 0.98% a 1.38% y la pasó al art. 11). De 2003 a 2005 trae además las 36 tasas mensuales que publicó la SHCP. Las 25 leyes y los 36 avisos se cotejaron con su texto oficial. La tabla legible con sus fuentes está en [`docs/fuentes.md`](docs/fuentes.md). Para 2028 en adelante, o si el periodo cae fuera de la tabla, la calculadora marca **[BRECHA DE DATO]** y pide la tasa.

## Limitaciones

- No determina si la contribución se debe ni su monto histórico: parte de él.
- Avisa del vencimiento en viernes o día inhábil, pero no lo mueve, y no aplica facilidades administrativas, condonaciones o reducciones.
- Las multas sólo se convierten a pesos: no se calcula su monto mínimo o máximo ni su actualización (art. 70 CFF).
- El interés convencional y el control de usura quedan fuera; sólo el legal.
- Los códigos civiles de los estados pueden fijar otra tasa legal; aquí sólo el federal.

## Desarrollo

```bash
npm install
npm run check         # tipos + lint + revisión de guiones largos + pruebas con cobertura + build
npm run test:watch
npm run data:update   # renueva la copia de indicadores-mx
npm run demo          # vuelve a grabar assets/demo.gif y demo.mp4 del sitio en vivo (requiere Chrome y ffmpeg)
```

- **Pruebas** ([`test/`](test)): casos resueltos a mano para cada fórmula, casos límite (meses que no tienen el día, bisiestos, factor menor a 1, INPC no publicado, tope de cinco años, cambio de tasa), el lector de la API y el estado de la URL. CI exige umbrales de cobertura.
- **CI** ([`ci.yml`](.github/workflows/ci.yml)): tipos, lint, pruebas con cobertura y build en Node 22 y 24. [`pages.yml`](.github/workflows/pages.yml) publica la calculadora en GitHub Pages.

## Aviso

**Herramienta informativa. No constituye opinión legal ni asesoría fiscal.** Los resultados dependen de datos oficiales que pueden corregirse y de interpretaciones que deben validarse con la autoridad competente (SAT, tribunales) o con un profesional para cada caso.

## Autor

**Benjamín Esponda García**, abogado corporativo mexicano en la Ciudad de México, que construye herramientas legales con IA.

- Sitio: [pivotek.mx](https://pivotek.mx)
- Para abogados: [Con Criterio](https://concriterio.mx), kit de IA para la práctica legal en México.

Desarrollado con asistencia de IA (Claude Code). Se agradecen issues y correcciones, sobre todo de interpretación legal.

Publicado bajo la [licencia MIT](LICENSE).
