import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { aParams, API } from '../api';
import { AmbitoSerie, Serie, Usuario, UsuarioCrear, UsuarioEditar } from '../models/admin.models';
import { PagedResult } from '../models/comun.models';

@Injectable({ providedIn: 'root' })
export class UsuarioService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API}/usuarios`;

  listar(filtros: { buscar?: string; activo?: boolean | null; pagina: number; tamanio: number }): Observable<PagedResult<Usuario>> {
    return this.http.get<PagedResult<Usuario>>(this.url, { params: aParams(filtros) });
  }

  crear(datos: UsuarioCrear): Observable<{ idUsuario: number }> {
    return this.http.post<{ idUsuario: number }>(this.url, datos);
  }

  editar(id: number, datos: UsuarioEditar): Observable<void> {
    return this.http.put<void>(`${this.url}/${id}`, datos);
  }

  cambiarEstado(id: number, activo: boolean): Observable<void> {
    return this.http.patch<void>(`${this.url}/${id}/estado`, { activo });
  }

  /** Asigna una nueva contraseña y desbloquea la cuenta. */
  restablecerClave(id: number, clave: string): Observable<void> {
    return this.http.post<void>(`${this.url}/${id}/restablecer-clave`, { clave });
  }
}

@Injectable({ providedIn: 'root' })
export class SerieService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API}/series`;

  listar(): Observable<Serie[]> {
    return this.http.get<Serie[]>(this.url);
  }

  crear(ambito: AmbitoSerie, serie: string): Observable<{ idSerie: number }> {
    return this.http.post<{ idSerie: number }>(this.url, { ambito, serie });
  }

  cambiarEstado(id: number, activo: boolean): Observable<void> {
    return this.http.patch<void>(`${this.url}/${id}/estado`, { activo });
  }
}
