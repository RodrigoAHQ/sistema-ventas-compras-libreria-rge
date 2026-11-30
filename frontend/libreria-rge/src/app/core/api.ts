import { HttpParams } from '@angular/common/http';
import { environment } from '../../environments/environment';

export const API = environment.apiUrl;

/** Convierte un objeto de filtros en HttpParams, omitiendo vacíos (null, undefined, ''). */
export function aParams(filtros: object): HttpParams {
  let params = new HttpParams();
  for (const [clave, valor] of Object.entries(filtros)) {
    if (valor !== null && valor !== undefined && valor !== '') params = params.set(clave, String(valor));
  }
  return params;
}
