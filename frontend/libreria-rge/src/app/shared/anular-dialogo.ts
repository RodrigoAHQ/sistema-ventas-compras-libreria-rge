import { Component, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

/** Pide el motivo de anulación. Devuelve el motivo o undefined si se cancela. */
@Component({
  selector: 'app-anular-dialogo',
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>Anular {{ data.codigo }}</h2>
    <mat-dialog-content>
      <p>El comprobante quedará como <strong>Anulado</strong> y el stock se revertirá. Esta acción no se puede deshacer.</p>
      <mat-form-field class="ancho">
        <mat-label>Motivo de anulación</mat-label>
        <textarea matInput [formControl]="motivo" rows="3" maxlength="200"></textarea>
        <mat-hint align="end">{{ motivo.value.length }}/200</mat-hint>
        <mat-error>Indique el motivo (mínimo 5 caracteres).</mat-error>
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancelar</button>
      <button mat-flat-button class="boton-peligro" (click)="confirmar()">Anular</button>
    </mat-dialog-actions>
  `,
  styles: `.ancho { width: 100%; }`,
})
export class AnularDialogo {
  readonly data = inject<{ codigo: string }>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<AnularDialogo, string>);
  readonly motivo = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.minLength(5), Validators.maxLength(200)],
  });

  confirmar(): void {
    if (this.motivo.invalid || this.motivo.value.trim().length < 5) {
      this.motivo.markAsTouched();
      this.motivo.setErrors({ minlength: true });
      return;
    }
    this.ref.close(this.motivo.value.trim());
  }
}
