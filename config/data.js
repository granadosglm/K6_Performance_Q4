// B3: datos externos, leídos una vez y compartidos entre VUs. Núcleo genérico.
// Para otro dataset: otro CSV en data/ y otra constante aquí.
import { SharedArray } from 'k6/data';
import papaparse from 'https://jslib.k6.io/papaparse/5.1.1/index.js';

const loadCsv = (name, path) =>
  new SharedArray(name, () => papaparse.parse(open(path), { header: true, skipEmptyLines: true }).data);

export const users = loadCsv('users', '../data/users.csv');

// Reparto circular: cada VU toma una fila distinta.
export const rowForVU = (rows, vu = __VU) => rows[(vu - 1) % rows.length];
