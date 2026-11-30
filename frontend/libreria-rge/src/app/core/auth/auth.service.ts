import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { map, Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { sinNotificacion } from '../http-context';
import { LoginRespuesta } from '../models/auth.models';
import { Rol } from '../models/comun.models';

const CLAVE_STORAGE = 'rge_sesion';

/** Sesión del usuario (JWT de 8 h) guardada en localStorage y expuesta con signals. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly sesion = signal<LoginRespuesta | null>(leerSesion());
  private temporizador?: ReturnType<typeof setTimeout>;

  readonly usuario = computed(() => this.sesion()?.usuario ?? null);
  readonly rol = computed(() => this.usuario()?.rol ?? null);
  readonly token = computed(() => this.sesion()?.token ?? null);
  readonly autenticado = computed(() => this.sesion() !== null);

  constructor() {
    this.programarExpiracion();
  }

  login(usuario: string, clave: string): Observable<void> {
    return this.http
      .post<LoginRespuesta>(`${environment.apiUrl}/auth/login`, { usuario, clave }, { context: sinNotificacion() })
      .pipe(
        tap((r) => {
          this.sesion.set(r);
          try {
            localStorage.setItem(CLAVE_STORAGE, JSON.stringify(r));
          } catch {
            /* sin almacenamiento: la sesión dura mientras la pestaña esté abierta */
          }
          this.programarExpiracion();
        }),
        map(() => undefined),
      );
  }

  /** @param motivo 'expirada' muestra el aviso de sesión expirada en el login. */
  logout(motivo?: 'expirada'): void {
    clearTimeout(this.temporizador);
    this.sesion.set(null);
    try {
      localStorage.removeItem(CLAVE_STORAGE);
    } catch {
      /* nada que limpiar */
    }
    this.router.navigate(['/login'], motivo ? { queryParams: { motivo } } : {});
  }

  tieneRol(...roles: Rol[]): boolean {
    const rol = this.rol();
    return rol !== null && roles.includes(rol);
  }

  cambiarClave(claveActual: string, claveNueva: string): Observable<void> {
    return this.http.post<void>(`${environment.apiUrl}/auth/cambiar-clave`, { claveActual, claveNueva });
  }

  /** Cierra la sesión automáticamente cuando vence el token. */
  private programarExpiracion(): void {
    clearTimeout(this.temporizador);
    const s = this.sesion();
    if (!s) return;
    const ms = new Date(s.expira).getTime() - Date.now();
    this.temporizador = setTimeout(() => this.logout('expirada'), Math.min(Math.max(ms, 0), 2_147_483_647));
  }
}

function leerSesion(): LoginRespuesta | null {
  try {
    const s = JSON.parse(localStorage.getItem(CLAVE_STORAGE) ?? 'null') as LoginRespuesta | null;
    return s && new Date(s.expira).getTime() > Date.now() ? s : null;
  } catch {
    return null;
  }
}
