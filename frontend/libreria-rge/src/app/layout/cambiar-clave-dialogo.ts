import { Component, inject, signal } from '@angular/core';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { AuthService } from '../core/auth/auth.service';
import { NotificacionService } from '../shared/notificacion.service';

const clavesIguales = (g: AbstractControl): ValidationErrors | null =>
  g.get('claveNueva')?.value === g.get('confirmar')?.value ? null : { noCoinciden: true };

@Component({
  selector: 'app-cambiar-clave-dialogo',
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>Cambiar contraseña</h2>
    <form [formGroup]="form" (ngSubmit)="guardar()">
      <mat-dialog-content class="campos">
        <mat-form-field>
          <mat-label>Contraseña actual</mat-label>
          <input matInput type="password" formControlName="claveActual" autocomplete="current-password" />
          <mat-error>Ingrese su contraseña actual.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Nueva contraseña</mat-label>
          <input matInput type="password" formControlName="claveNueva" autocomplete="new-password" />
          <mat-hint>Mínimo 8 caracteres.</mat-hint>
          <mat-error>Mínimo 8 caracteres.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Confirmar nueva contraseña</mat-label>
          <input matInput type="password" formControlName="confirmar" autocomplete="new-password" />
        </mat-form-field>
        @if (form.hasError('noCoinciden') && form.controls.confirmar.touched) {
          <p class="error-form">Las contraseñas no coinciden.</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="guardando()">Guardar</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `.campos { display: flex; flex-direction: column; gap: 4px; padding-top: 8px; }`,
})
export class CambiarClaveDialogo {
  private readonly auth = inject(AuthService);
  private readonly notificacion = inject(NotificacionService);
  private readonly ref = inject(MatDialogRef<CambiarClaveDialogo>);

  readonly guardando = signal(false);
  readonly form = inject(NonNullableFormBuilder).group(
    {
      claveActual: ['', Validators.required],
      claveNueva: ['', [Validators.required, Validators.minLength(8)]],
      confirmar: ['', Validators.required],
    },
    { validators: clavesIguales },
  );

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { claveActual, claveNueva } = this.form.getRawValue();
    this.guardando.set(true);
    this.auth.cambiarClave(claveActual, claveNueva).subscribe({
      next: () => {
        this.notificacion.exito('Contraseña actualizada.');
        this.ref.close();
      },
      error: () => this.guardando.set(false),
    });
  }
}
