import { inject, Injectable } from '@angular/core';
import { MatSnackBar, MatSnackBarConfig } from '@angular/material/snack-bar';

/** Notificaciones emergentes (toasts) de éxito, error e información. */
@Injectable({ providedIn: 'root' })
export class NotificacionService {
  private readonly snack = inject(MatSnackBar);

  exito(mensaje: string): void {
    this.abrir(mensaje, { duration: 3500, panelClass: 'notif-exito' });
  }

  error(mensaje: string): void {
    this.abrir(mensaje, { duration: 7000, panelClass: 'notif-error' });
  }

  info(mensaje: string): void {
    this.abrir(mensaje, { duration: 4000 });
  }

  private abrir(mensaje: string, config: MatSnackBarConfig): void {
    this.snack.open(mensaje, 'Cerrar', { horizontalPosition: 'right', verticalPosition: 'top', ...config });
  }
}
