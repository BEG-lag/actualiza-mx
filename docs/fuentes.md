# Fuentes de las tasas de recargos

Tabla legible de [`src/data/recargos-lif.json`](../src/data/recargos-lif.json). Una prueba ([`test/fuentes.test.ts`](../test/fuentes.test.ts)) falla si esta página y el archivo de datos dejan de coincidir. Revisado el 14-12-2026: cada tasa se leyó en la nota del DOF y, de 2005 a 2027, también en el PDF de la Cámara de Diputados.

## Regla del art. 21 del CFF

- **Tasa de mora = tasa de la LIF más 50%.** Rige desde el 1998-01-01 (reforma DOF 1997-12-29, [facsímil](https://www.diputados.gob.mx/LeyesBiblio/ref/cff/CFF_ref26_29dic97.pdf)): "La tasa de recargos para cada uno de los meses de mora será la que resulte de incrementar en 50% a la que mediante Ley fije anualmente el Congreso de la Unión."
- **Redondeo a la centésima.** Desde el 2012-01-01 (reforma DOF 2011-12-12, [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=5226398&fecha=12/12/2011)): "la tasa se considerará hasta la centésima y, en su caso, se ajustará a la centésima inmediata superior cuando el dígito de la milésima sea igual o mayor a 5".
- **2006 a 2008:** 0.75 × 1.5 = 1.125 y antes de 2012 el CFF no decía cómo redondear, pero la Resolución Miscelánea Fiscal fijó 1.13% para la mora: [regla 11.13, fr. II, de 2006](https://www.dof.gob.mx/nota_detalle.php?codigo=2155150&fecha=28/04/2006), [regla 11.12, fr. II, de 2007](https://www.dof.gob.mx/nota_detalle.php?codigo=4985923&fecha=25/04/2007) y [regla I.12.9, fr. II, de 2008](https://www.dof.gob.mx/nota_detalle.php?codigo=5035582&fecha=27/05/2008).
- **[SUPUESTO] 2009 a 2011:** se usa el mismo 1.13%. Las misceláneas de esos años se revisaron y no traen la tasa. Si el periodo toca esos años, la calculadora muestra también el total con 1.125%.

## Días inhábiles del art. 12 del CFF

- **Hasta el 2006-06-28:** 5 de febrero, 21 de marzo y 20 de noviembre.
- **Desde el 2006-06-29:** primer lunes de febrero, tercer lunes de marzo y tercer lunes de noviembre. Decreto DOF 2006-06-28 ([facsímil](https://www.diputados.gob.mx/LeyesBiblio/ref/cff/CFF_ref35_28jun06.pdf)), en vigor al día siguiente de su publicación (transitorio único).

## Por año (tasa de prórroga de la LIF)

| Año | Prórroga LIF | Mora (× 1.5) | Artículo | DOF | Fuente |
|---|---:|---:|---|---|---|
| 2003 | ver meses | ver meses | art. 8o., primer párrafo y fracciones I y II | 2002-12-30 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=717014&fecha=30/12/2002) |
| 2004 | 0.75% | 1.13% | art. 8o., primer párrafo y fracciones I y II | 2003-12-31 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=686055&fecha=31/12/2003) |
| 2005 | 0.75% | 1.13% | art. 8o., primer párrafo y fracciones I y II | 2004-11-24 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=706867&fecha=24/11/2004) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/abro/LIF05_abro.pdf) |
| 2006 | 0.75% | 1.13% | art. 8o., fr. I | 2005-12-14 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=4917374&fecha=14/12/2005) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/abro/LIF_2006_abro.pdf) |
| 2007 | 0.75% | 1.13% | art. 8o., fr. I | 2006-12-27 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=4941633&fecha=27/12/2006) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/abro/lif_2007/LIF_2007_abro.pdf) |
| 2008 | 0.75% | 1.13% | art. 8o., fr. I | 2007-12-07 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=5009514&fecha=07/12/2007) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/abro/lif_2008/LIF_2008_abro.pdf) |
| 2009 | 0.75% | 1.13% | art. 8o., fr. I | 2008-11-10 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=5068123&fecha=10/11/2008) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/abro/lif_2009/LIF_2009_abro.pdf) |
| 2010 | 0.75% | 1.13% | art. 8o., fr. I | 2009-11-25 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=5121417&fecha=25/11/2009) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/abro/lif_2010/LIF_2010_abro.pdf) |
| 2011 | 0.75% | 1.13% | art. 8o., fr. I | 2010-11-15 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=5167295&fecha=15/11/2010) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/abro/lif_2011/LIF_2011_abro.pdf) |
| 2012 | 0.75% | 1.13% | art. 8o., fr. I | 2011-11-16 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=5219961&fecha=16/11/2011) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/abro/lif_2012/LIF_2012_abro.pdf) |
| 2013 | 0.75% | 1.13% | art. 8o., fr. I | 2012-12-17 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=5282544&fecha=17/12/2012) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/abro/lif_2013/LIF_2013_abro.pdf) |
| 2014 | 0.75% | 1.13% | art. 8o., fr. I | 2013-11-20 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=5322823&fecha=20/11/2013) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/abro/lif_2014/LIF_2014_abro.pdf) |
| 2015 | 0.75% | 1.13% | art. 8o., fr. I | 2014-11-13 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=5368103&fecha=13/11/2014) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/abro/lif_2015/LIF_2015_abro.pdf) |
| 2016 | 0.75% | 1.13% | art. 8o., fr. I | 2015-11-18 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=5415876&fecha=18/11/2015) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/abro/lif_2016/LIF_2016_abro.pdf) |
| 2017 | 0.75% | 1.13% | art. 8o., fr. I | 2016-11-15 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=5460968&fecha=15/11/2016) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/abro/lif_2017/LIF_2017_abro.pdf) |
| 2018 | 0.98% | 1.47% | art. 8o., fr. I | 2017-11-15 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=5504645&fecha=15/11/2017) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/abro/lif_2018/LIF_2018_abro.pdf) |
| 2019 | 0.98% | 1.47% | art. 8o., fr. I | 2018-12-28 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=5547401&fecha=28/12/2018) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/abro/lif_2019/LIF_2019_abro.pdf) |
| 2020 | 0.98% | 1.47% | art. 8o., fr. I | 2019-11-25 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=5579707&fecha=25/11/2019) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/abro/lif_2020/LIF_2020_abro.pdf) |
| 2021 | 0.98% | 1.47% | art. 8o., fr. I | 2020-11-25 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=5605747&fecha=25/11/2020) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/abro/lif_2021/LIF_2021_abro.pdf) |
| 2022 | 0.98% | 1.47% | art. 8o., fr. I | 2021-11-12 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=5635285&fecha=12/11/2021) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/abro/lif_2022/LIF_2022_abro.pdf) |
| 2023 | 0.98% | 1.47% | art. 8o., fr. I | 2022-11-14 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=5671325&fecha=14/11/2022) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/abro/lif_2023/LIF_2023_abro.pdf) |
| 2024 | 0.98% | 1.47% | art. 8o., fr. I | 2023-11-13 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=5708368&fecha=13/11/2023) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/abro/lif_2024/LIF_2024_abro.pdf) |
| 2025 | 0.98% | 1.47% | art. 8o., fr. I | 2024-12-19 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=5745785&fecha=19/12/2024) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/abro/lif_2025/LIF_2025_abro.pdf) |
| 2026 | 1.38% | 2.07% | art. 11, fr. I | 2025-11-07 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=5772357&fecha=07/11/2025) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/pdf/LIF_2026.pdf) |
| 2027 | 1.38% | 2.07% | art. 11, fr. I | 2026-11-13 | [DOF](https://www.dof.gob.mx/nota_detalle.php?codigo=5803757&fecha=13/11/2026) · [PDF](https://www.diputados.gob.mx/LeyesBiblio/pdf/LIF_2027.pdf) |

De 2003 a 2005 la LIF fijaba 1.5% mensual reducible por una fórmula inflacionaria, y la SHCP publicaba en el DOF la tasa de cada mes. Para 2004 y 2005 la columna dice la tasa efectiva publicada (0.75%), no el 1.5% que enuncia la LIF. Desde 2026 la disposición está en el art. 11 de la LIF (antes, art. 8o.).

## Por mes, 2003 a 2005 (avisos de la SHCP en el DOF)

Estas tasas de mora mandan sobre la anual. **[SUPUESTO]** cada mes de mora toma la tasa del mes calendario en que empieza.

| Mes | Prórroga | Mora | DOF | Fuente |
|---|---:|---:|---|---|
| 2003-01 | 1.34% | 2.01% | 2003-01-20 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=706075&fecha=20/01/2003) |
| 2003-02 | 1.43% | 2.15% | 2003-01-27 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=709495&fecha=27/01/2003) |
| 2003-03 | 1.29% | 1.94% | 2003-02-26 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=705269&fecha=26/02/2003) |
| 2003-04 | 1.38% | 2.07% | 2003-03-24 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=4922824&fecha=24/03/2003) |
| 2003-05 | 1.41% | 2.12% | 2003-05-08 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=695288&fecha=08/05/2003) |
| 2003-06 | 1.31% | 1.97% | 2003-05-27 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=696317&fecha=27/05/2003) |
| 2003-07 | 1.17% | 1.76% | 2003-07-01 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=727042&fecha=01/07/2003) |
| 2003-08 | 1.07% | 1.61% | 2003-07-31 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=693561&fecha=31/07/2003) |
| 2003-09 | 1.03% | 1.55% | 2003-09-01 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=689840&fecha=01/09/2003) |
| 2003-10 | 1.01% | 1.52% | 2003-09-30 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=691074&fecha=30/09/2003) |
| 2003-11 | 1.01% | 1.52% | 2003-11-10 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=687259&fecha=10/11/2003) |
| 2003-12 | 0.99% | 1.49% | 2003-12-16 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=685420&fecha=16/12/2003) |
| 2004-01 | 0.75% | 1.13% | 2004-01-26 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=677350&fecha=26/01/2004) |
| 2004-02 | 0.75% | 1.13% | 2004-02-11 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=675663&fecha=11/02/2004) |
| 2004-03 | 0.75% | 1.13% | 2004-03-01 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=708290&fecha=01/03/2004) |
| 2004-04 | 0.75% | 1.13% | 2004-03-24 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=674590&fecha=24/03/2004) |
| 2004-05 | 0.75% | 1.13% | 2004-05-17 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=678134&fecha=17/05/2004) |
| 2004-06 | 0.75% | 1.13% | 2004-05-28 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=671560&fecha=28/05/2004) |
| 2004-07 | 0.75% | 1.13% | 2004-06-29 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=669802&fecha=29/06/2004) |
| 2004-08 | 0.75% | 1.13% | 2004-07-27 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=678903&fecha=27/07/2004) |
| 2004-09 | 0.75% | 1.13% | 2004-08-31 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=665662&fecha=31/08/2004) |
| 2004-10 | 0.75% | 1.13% | 2004-11-19 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=4921568&fecha=19/11/2004) |
| 2004-11 | 0.75% | 1.13% | 2004-11-22 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=694985&fecha=22/11/2004) |
| 2004-12 | 0.75% | 1.13% | 2004-11-30 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=714877&fecha=30/11/2004) |
| 2005-01 | 0.75% | 1.13% | 2005-01-28 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=766640&fecha=28/01/2005) |
| 2005-02 | 0.75% | 1.13% | 2005-02-28 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=788777&fecha=28/02/2005) |
| 2005-03 | 0.75% | 1.13% | 2005-03-08 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=789523&fecha=08/03/2005) |
| 2005-04 | 0.75% | 1.13% | 2005-04-04 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=791615&fecha=04/04/2005) |
| 2005-05 | 0.75% | 1.13% | 2005-05-03 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=2035249&fecha=03/05/2005) |
| 2005-06 | 0.75% | 1.13% | 2005-05-31 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=2043139&fecha=31/05/2005) |
| 2005-07 | 0.75% | 1.13% | 2005-06-29 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=2080733&fecha=29/06/2005) |
| 2005-08 | 0.75% | 1.13% | 2005-07-25 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=2082611&fecha=25/07/2005) |
| 2005-09 | 0.75% | 1.13% | 2005-08-31 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=2090759&fecha=31/08/2005) |
| 2005-10 | 0.75% | 1.13% | 2005-10-03 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=2093681&fecha=03/10/2005) |
| 2005-11 | 0.75% | 1.13% | 2005-11-03 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=2097075&fecha=03/11/2005) |
| 2005-12 | 0.75% | 1.13% | 2005-12-09 | [nota](https://www.dof.gob.mx/nota_detalle.php?codigo=2101608&fecha=09/12/2005) |

No constituye opinión legal ni asesoría fiscal; valida las tasas con el SAT o con el texto oficial de cada Ley de Ingresos.

## Fecha de publicación del INPC

El art. 17-A del CFF pide el último índice publicado el día del pago, así que cada índice necesita su fecha. Desde agosto de 2018 viene en la serie de indicadores-mx. De enero de 2003 a julio de 2018 está en [`src/data/inpc-dof.json`](../src/data/inpc-dof.json): fecha y código de las 187 notas del DOF, leídos en el índice diario de sidof.segob.gob.mx y cotejados con el valor de cada mes. Todas caen en los primeros diez días del mes siguiente (art. 20, segundo párrafo). El INPC de agosto de 2018 se publicó el 10-09-2018 con una nota que el INEGI aclaró al día siguiente ([DOF 11-09-2018](https://dof.gob.mx/nota_detalle.php?codigo=5537585&fecha=11/09/2018)); el valor incluido es el aclarado.

## Salario mínimo de 2027

$348.12 general y $462.91 en la Zona Libre de la Frontera Norte, desde el 01-01-2027 (resolución de la CONASAMI, [DOF 21-12-2026](https://dof.gob.mx/nota_detalle.php?codigo=5808309&fecha=21/12/2026)). Se leyó en el DOF y se agregó a la copia incluida antes de que indicadores-mx lo trajera. La UMA de 2027 aún no se publica: a partir del 01-02-2027 la calculadora marca [BRECHA DE DATO].
