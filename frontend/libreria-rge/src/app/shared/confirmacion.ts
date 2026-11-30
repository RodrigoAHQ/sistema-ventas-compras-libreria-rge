import { Component, inject, Injectable } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';

export interface DatosConfirmacion {
  titulo: string;
  mensaje: string;
  textoConfirmar?: string;
  peligro?: boolean;
}

@Component({
  selector: 'app-confirmacion-dialogo',
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>{{ data.titulo }}</h2>
    <mat-dialog-content>{{ data.mensaje }}</mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancelar</button>
      <button mat-flat-button [class.boton-peligro]="data.peligro" [mat-dialog-close]="true">
        {{ data.textoConfirmar ?? 'Aceptar' }}
      </button>
    </mat-dialog-actions>
  `,
})
export class ConfirmacionDialogo {
  readonly data = inject<DatosConfirmacion>(MAT_DIALOG_DATA);
}

/** Uso: `if (await confirmacion.preguntar({ titulo, mensaje })) { ... }` */
@Injectable({ providedIn: 'root' })
export class ConfirmacionService {
  private readonly dialog = inject(MatDialog);

  async preguntar(datos: DatosConfirmacion): Promise<boolean> {
    const ref = this.dialog.open(ConfirmacionDialogo, { data: datos, width: '420px' });
    return (await firstValueFrom(ref.afterClosed())) === true;
  }
}
