import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { aParams, API } from '../api';
import { PagedResult } from '../models/comun.models';
import { Producto, ProductoDetalle, ProductoFiltros, ProductoGuardar } from '../models/producto.models';

@Injectable({ providedIn: 'root' })
export class ProductoService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API}/productos`;

  listar(filtros: ProductoFiltros & { pagina: number; tamanio: number }): Observable<PagedResult<Producto>> {
    return this.http.get<PagedResult<Producto>>(this.url, { params: aParams(filtros) });
  }

  obtener(id: number): Observable<ProductoDetalle> {
    return this.http.get<ProductoDetalle>(`${this.url}/${id}`);
  }

  crear(datos: ProductoGuardar): Observable<{ idProducto: number }> {
    return this.http.post<{ idProducto: number }>(this.url, datos);
  }

  editar(id: number, datos: ProductoGuardar): Observable<void> {
    return this.http.put<void>(`${this.url}/${id}`, datos);
  }

  cambiarEstado(id: number, activo: boolean): Observable<void> {
    return this.http.patch<void>(`${this.url}/${id}/estado`, { activo });
  }
}
