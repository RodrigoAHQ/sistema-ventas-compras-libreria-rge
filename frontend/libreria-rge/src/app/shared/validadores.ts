import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const dniValido = (dni: string): boolean => /^\d{8}$/.test(dni);

/** RUC peruano: 11 dígitos, prefijo 10/15/16/17/20 y dígito verificador (módulo 11). Igual que la API. */
export function rucValido(ruc: string): boolean {
  if (!/^\d{11}$/.test(ruc) || !['10', '15', '16', '17', '20'].includes(ruc.slice(0, 2))) return false;
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce((s, p, i) => s + p * Number(ruc[i]), 0);
  let digito = 11 - (suma % 11);
  if (digito === 10) digito = 0;
  if (digito === 11) digito = 1;
  return digito === Number(ruc[10]);
}

/** Valida el control `numero` según el valor del control `tipo` (DNI | RUC) del mismo grupo. */
export function documentoValido(tipo = 'tipoDocumento', numero = 'numeroDocumento'): ValidatorFn {
  return (g: AbstractControl): ValidationErrors | null => {
    const t = g.get(tipo)?.value as string;
    const n = String(g.get(numero)?.value ?? '').trim();
    if (!n) return null;
    if (t === 'DNI' && !dniValido(n)) return { documento: 'El DNI debe tener 8 dígitos.' };
    if (t === 'RUC' && !rucValido(n)) return { documento: 'El RUC no es válido (11 dígitos y dígito verificador).' };
    return null;
  };
}
