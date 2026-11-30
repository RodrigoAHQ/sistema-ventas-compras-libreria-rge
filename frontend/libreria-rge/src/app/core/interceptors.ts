import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { NotificacionService } from '../shared/notificacion.service';
import { AuthService } from './auth/auth.service';
import { SIN_NOTIFICACION } from './http-context';
import { ProblemDetails } from './models/comun.models';

/** Agrega el JWT a las peticiones dirigidas a la API. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthService).token();
  if (token && req.url.startsWith(environment.apiUrl)) {
    req = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  }
  return next(req);
};

/**
 * Manejo global de errores:
 * - 401 con sesión → la sesión expiró o es inválida: cerrar sesión e ir al login.
 * - 403 → "Acceso denegado".
 * - resto → notificación con el mensaje de la API.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const notificacion = inject(NotificacionService);

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401 && req.headers.has('Authorization')) {
        auth.logout('expirada');
      } else if (!req.context.get(SIN_NOTIFICACION)) {
        notificacion.error(mensajeError(err));
      }
      return throwError(() => err);
    }),
  );
};

/** Texto legible para el usuario a partir de un error HTTP. */
export function mensajeError(err: HttpErrorResponse): string {
  if (err.status === 0) return 'No se pudo conectar con el servidor. Verifique que la API esté en ejecución.';
  if (err.status === 403) return 'Acceso denegado: no tiene permiso para realizar esta acción.';
  const pd = err.error as ProblemDetails | null;
  const primerError = pd?.errors ? Object.values(pd.errors).flat()[0] : undefined;
  return primerError ?? pd?.title ?? 'Ocurrió un error inesperado.';
}
