import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Rol } from '../models/comun.models';
import { AuthService } from './auth.service';

/** Solo usuarios con sesión; si no, va al login y vuelve luego a la página pedida. */
export const authGuard: CanActivateFn = (_route, state) =>
  inject(AuthService).autenticado()
    ? true
    : inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });

/** El login solo se muestra si no hay sesión. */
export const invitadoGuard: CanActivateFn = () =>
  inject(AuthService).autenticado() ? inject(Router).createUrlTree(['/']) : true;

/** Verifica `data.roles` de la ruta. (El backend valida igual: esto solo evita pantallas inútiles.) */
export const rolGuard: CanActivateFn = (route) => {
  const roles = route.data['roles'] as Rol[] | undefined;
  return !roles || inject(AuthService).tieneRol(...roles)
    ? true
    : inject(Router).createUrlTree(['/acceso-denegado']);
};
