import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { aParams, API } from '../api';
import { PagedResult } from '../models/comun.models';
import { CompraCrear, CompraDetalle, CompraResumen, Proveedor, ProveedorGuardar } from '../models/compra.models';
import { ComprobanteFiltros } from '../models/venta.models';

@Injectable({ providedIn: 'root' })
export class CompraService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API}/compras`;

  listar(filtros: ComprobanteFiltros & { pagina: number; tamanio: number }): Observable<PagedResult<CompraResumen>> {
    return this.http.get<PagedResult<CompraResumen>>(this.url, { params: aParams(filtros) });
  }

  obtener(id: number): Observable<CompraDetalle> {
    return this.http.get<CompraDetalle>(`${this.url}/${id}`);
  }

  registrar(compra: CompraCrear): Observable<CompraDetalle> {
    return this.http.post<CompraDetalle>(this.url, compra);
  }

  anular(id: number, motivo: string): Observable<void> {
    return this.http.post<void>(`${this.url}/${id}/anular`, { motivo });
  }
}

@Injectable({ providedIn: 'root' })
export class ProveedorService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API}/proveedores`;

  listar(filtros: { buscar?: string; activo?: boolean | null; pagina: number; tamanio: number }): Observable<PagedResult<Proveedor>> {
    return this.http.get<PagedResult<Proveedor>>(this.url, { params: aParams(filtros) });
  }

  crear(datos: ProveedorGuardar): Observable<Proveedor> {
    return this.http.post<Proveedor>(this.url, datos);
  }

  editar(id: number, datos: ProveedorGuardar): Observable<Proveedor> {
    return this.http.put<Proveedor>(`${this.url}/${id}`, datos);
  }

  cambiarEstado(id: number, activo: boolean): Observable<void> {
    return this.http.patch<void>(`${this.url}/${id}/estado`, { activo });
  }
}
