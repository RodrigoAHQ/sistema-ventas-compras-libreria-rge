import { Component, inject, signal } from '@angular/core';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Observable } from 'rxjs';
import { Proveedor } from '../../core/models/compra.models';
import { ProveedorService } from '../../core/services/compra.service';
import { NotificacionService } from '../../shared/notificacion.service';
import { rucValido } from '../../shared/validadores';

const validarRuc = (c: AbstractControl): ValidationErrors | null =>
  !c.value || rucValido(String(c.value).trim()) ? null : { ruc: true };

/** Alta / edición de proveedor. Devuelve el proveedor guardado. Se usa también desde "Nueva compra". */
@Component({
  selector: 'app-proveedor-dialogo',
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>{{ data?.proveedor ? 'Editar proveedor' : 'Nuevo proveedor' }}</h2>
    <form [formGroup]="form" (ngSubmit)="guardar()">
      <mat-dialog-content class="campos">
        <mat-form-field>
          <mat-label>RUC</mat-label>
          <input matInput formControlName="ruc" maxlength="11" inputmode="numeric" />
          <mat-error>RUC no válido (11 dígitos y dígito verificador).</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Razón social</mat-label>
          <input matInput formControlName="razonSocial" maxlength="150" />
          <mat-error>Obligatorio (mínimo 3 caracteres).</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Teléfono (opcional)</mat-label>
          <input matInput formControlName="telefono" maxlength="20" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Dirección (opcional)</mat-label>
          <input matInput formControlName="direccion" maxlength="200" />
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="guardando()">Guardar</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `.campos { display: flex; flex-direction: column; gap: 8px; padding-top: 8px; min-width: 340px; }`,
})
export class ProveedorDialogo {
  readonly data = inject<{ proveedor?: Proveedor; ruc?: string } | null>(MAT_DIALOG_DATA, { optional: true });
  private readonly proveedores = inject(ProveedorService);
  private readonly notificacion = inject(NotificacionService);
  private readonly ref = inject(MatDialogRef<ProveedorDialogo, Proveedor>);

  readonly guardando = signal(false);
  readonly form = inject(NonNullableFormBuilder).group({
    ruc: [this.data?.proveedor?.ruc ?? this.data?.ruc ?? '', [Validators.required, validarRuc]],
    razonSocial: [this.data?.proveedor?.razonSocial ?? '', [Validators.required, Validators.minLength(3)]],
    telefono: [this.data?.proveedor?.telefono ?? ''],
    direccion: [this.data?.proveedor?.direccion ?? ''],
  });

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const datos = {
      ruc: v.ruc.trim(),
      razonSocial: v.razonSocial.trim(),
      telefono: v.telefono.trim() || null,
      direccion: v.direccion.trim() || null,
    };
    const id = this.data?.proveedor?.idProveedor;
    const peticion: Observable<Proveedor> = id ? this.proveedores.editar(id, datos) : this.proveedores.crear(datos);
    this.guardando.set(true);
    peticion.subscribe({
      next: (p) => {
        this.notificacion.exito(id ? 'Proveedor actualizado.' : 'Proveedor registrado.');
        this.ref.close(p);
      },
      error: () => this.guardando.set(false),
    });
  }
}
