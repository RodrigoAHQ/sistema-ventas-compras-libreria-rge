import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { aParams, API } from '../api';
import { Categoria, FormaPago, Marca, Subcategoria, Unidad } from '../models/catalogo.models';
import { PagedResult } from '../models/comun.models';

/** Endpoints de los catálogos: categorias, subcategorias, marcas, unidades, formas-pago. */
export type RecursoCatalogo = 'categorias' | 'subcategorias' | 'marcas' | 'unidades' | 'formas-pago';

export interface CatalogoFiltros {
  buscar?: string;
  activo?: boolean | null;
  idCategoria?: number | null;
  pagina: number;
  tamanio: number;
}

/** CRUD genérico de catálogos (todos comparten la misma forma en la API). */
@Injectable({ providedIn: 'root' })
export class CatalogoService {
  private readonly http = inject(HttpClient);

  listar<T>(recurso: RecursoCatalogo, filtros: CatalogoFiltros): Observable<PagedResult<T>> {
    return this.http.get<PagedResult<T>>(`${API}/${recurso}`, { params: aParams(filtros) });
  }

  crear(recurso: RecursoCatalogo, datos: object): Observable<unknown> {
    return this.http.post(`${API}/${recurso}`, datos);
  }

  editar(recurso: RecursoCatalogo, id: number, datos: object): Observable<unknown> {
    return this.http.put(`${API}/${recurso}/${id}`, datos);
  }

  cambiarEstado(recurso: RecursoCatalogo, id: number, activo: boolean): Observable<void> {
    return this.http.patch<void>(`${API}/${recurso}/${id}/estado`, { activo });
  }

  // ---- Listas completas para selects (hasta 500 registros) ----
  private todos<T>(recurso: RecursoCatalogo, soloActivos: boolean, extra: object = {}): Observable<T[]> {
    return this.listar<T>(recurso, { pagina: 1, tamanio: 500, activo: soloActivos ? true : null, ...extra }).pipe(
      map((r) => r.items),
    );
  }

  categorias(soloActivos = true) {
    return this.todos<Categoria>('categorias', soloActivos);
  }
  subcategorias(idCategoria: number, soloActivos = true) {
    return this.todos<Subcategoria>('subcategorias', soloActivos, { idCategoria });
  }
  marcas(soloActivos = true) {
    return this.todos<Marca>('marcas', soloActivos);
  }
  unidades(soloActivos = true) {
    return this.todos<Unidad>('unidades', soloActivos);
  }
  formasPago(soloActivos = true) {
    return this.todos<FormaPago>('formas-pago', soloActivos);
  }
}
