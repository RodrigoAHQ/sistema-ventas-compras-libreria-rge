import { HttpContext, HttpContextToken } from '@angular/common/http';

/** Si es true, el interceptor de errores no muestra la notificación (el componente maneja el error). */
export const SIN_NOTIFICACION = new HttpContextToken<boolean>(() => false);

export const sinNotificacion = () => new HttpContext().set(SIN_NOTIFICACION, true);
