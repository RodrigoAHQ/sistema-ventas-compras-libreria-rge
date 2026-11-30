import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { catchError, debounceTime, distinctUntilChanged, map, Observable, of, switchMap } from 'rxjs';

/**
 * Búsqueda en vivo para autocompletar: texto del control → resultados.
 * Espera 250 ms, ignora textos de menos de 2 caracteres y cancela búsquedas anteriores.
 * Debe llamarse en un contexto de inyección (inicializador de campo o constructor).
 */
export function busquedaEnVivo<T>(control: FormControl<unknown>, buscar: (texto: string) => Observable<T[]>) {
  return toSignal(
    control.valueChanges.pipe(
      map((v) => (typeof v === 'string' ? v.trim() : '')),
      debounceTime(250),
      distinctUntilChanged(),
      switchMap((t) => (t.length < 2 ? of([] as T[]) : buscar(t).pipe(catchError(() => of([] as T[]))))),
    ),
    { initialValue: [] as T[] },
  );
}
