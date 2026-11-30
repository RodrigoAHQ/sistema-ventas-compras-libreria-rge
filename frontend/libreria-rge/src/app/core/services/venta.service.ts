import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';
import { aParams, API } from '../api';
import { sinNotificacion } from '../http-context';
import { PagedResult } from '../models/comun.models';
import {
  Cliente, ClienteGuardar, ComprobanteFiltros, Configuracion, VentaCrear, VentaDetalle, VentaResumen,
} from '../models/venta.models';

@Injectable({ providedIn: 'root' })
export class VentaService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API}/ventas`;

  listar(filtros: ComprobanteFiltros & { pagina: number; tamanio: number }): Observable<PagedResult<VentaResumen>> {
    return this.http.get<PagedResult<VentaResumen>>(this.url, { params: aParams(filtros) });
  }

  obtener(id: number): Observable<VentaDetalle> {
    return this.http.get<VentaDetalle>(`${this.url}/${id}`);
  }

  registrar(venta: VentaCrear): Observable<VentaDetalle> {
    return this.http.post<VentaDetalle>(this.url, venta);
  }

  anular(id: number, motivo: string): Observable<void> {
    return this.http.post<void>(`${this.url}/${id}/anular`, { motivo });
  }
}

@Injectable({ providedIn: 'root' })
export class ClienteService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API}/clientes`;

  listar(filtros: { buscar?: string; activo?: boolean | null; pagina: number; tamanio: number }): Observable<PagedResult<Cliente>> {
    return this.http.get<PagedResult<Cliente>>(this.url, { params: aParams(filtros) });
  }

  /** 404 si no existe: no muestra notificación (el componente ofrece registrarlo). */
  porDocumento(numero: string): Observable<Cliente> {
    return this.http.get<Cliente>(`${this.url}/documento/${encodeURIComponent(numero)}`, { context: sinNotificacion() });
  }

  crear(datos: ClienteGuardar): Observable<Cliente> {
    return this.http.post<Cliente>(this.url, datos);
  }

  editar(id: number, datos: ClienteGuardar): Observable<Cliente> {
    return this.http.put<Cliente>(`${this.url}/${id}`, datos);
  }

  cambiarEstado(id: number, activo: boolean): Observable<void> {
    return this.http.patch<void>(`${this.url}/${id}/estado`, { activo });
  }
}

/** IGV y datos de la librería (se leen una vez por sesión). */
@Injectable({ providedIn: 'root' })
export class ConfiguracionService {
  private readonly http = inject(HttpClient);
  private cache$?: Observable<Configuracion>;

  obtener(): Observable<Configuracion> {
    this.cache$ ??= this.http.get<Configuracion>(`${API}/configuracion`).pipe(shareReplay(1));
    return this.cache$;
  }

  guardar(datos: Configuracion): Observable<void> {
    this.cache$ = undefined;
    return this.http.put<void>(`${API}/configuracion`, datos);
  }
}
