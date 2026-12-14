/**
 * Version of each statute whose text the formulas follow, as compiled in
 * leyes-mx (https://github.com/BEG-lag/leyes-mx) from the Cámara de Diputados.
 */
export interface StatuteVersion {
  readonly name: string;
  readonly abbreviation: string;
  readonly lastReformDof: string;
  readonly url: string;
}

export const CFF: StatuteVersion = {
  name: 'Código Fiscal de la Federación',
  abbreviation: 'CFF',
  lastReformDof: '2026-04-09',
  url: 'https://www.diputados.gob.mx/LeyesBiblio/ref/cff.htm',
};

export const CCF: StatuteVersion = {
  name: 'Código Civil Federal',
  abbreviation: 'CCF',
  lastReformDof: '2025-11-14',
  url: 'https://www.diputados.gob.mx/LeyesBiblio/ref/ccf.htm',
};

export const CCO: StatuteVersion = {
  name: 'Código de Comercio',
  abbreviation: 'CCo',
  lastReformDof: '2026-02-18',
  url: 'https://www.diputados.gob.mx/LeyesBiblio/ref/ccom.htm',
};

/** Decreto de desindexación del salario mínimo (DOF 27-01-2016). */
export const DESINDEXACION = {
  dofDate: '2016-01-27',
  inForce: '2016-01-28',
  url: 'https://www.dof.gob.mx/index.php?year=2016&month=01&day=27',
} as const;
