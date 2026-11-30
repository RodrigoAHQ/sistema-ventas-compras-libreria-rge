import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { Observable } from 'rxjs';
import { Cliente } from '../../core/models/venta.models';
import { ClienteService } from '../../core/services/venta.service';
import { NotificacionService } from '../../shared/notificacion.service';
import { documentoValido } from '../../shared/validadores';

export interface DatosClienteDialogo {
  cliente?: Cliente;
  /** Valores iniciales al registrar desde la venta (p. ej. RUC obligatorio para factura). */
  tipoDocumento?: 'DNI' | 'RUC';
  numeroDocumento?: string;
}

/** Alta / edición de cliente. Devuelve el cliente guardado. Se usa también desde "Nueva venta". */
@Component({
  selector: 'app-cliente-dialogo',
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatRadioModule],
  template: `
    <h2 mat-dialog-title>{{ data?.cliente ? 'Editar cliente' : 'Nuevo cliente' }}</h2>
    <form [formGroup]="form" (ngSubmit)="guardar()">
      <mat-dialog-content class="campos">
        <mat-radio-group formControlName="tipoDocumento">
          <mat-radio-button value="DNI">DNI</mat-radio-button>
          <mat-radio-button value="RUC">RUC</mat-radio-button>
        </mat-radio-group>

        <mat-form-field>
          <mat-label>{{ form.controls.tipoDocumento.value === 'RUC' ? 'RUC' : 'DNI' }}</mat-label>
          <input matInput formControlName="numeroDocumento" inputmode="numeric"
                 [maxlength]="form.controls.tipoDocumento.value === 'RUC' ? 11 : 8" />
        </mat-form-field>
        @if (form.errors?.['documento'] && form.controls.numeroDocumento.touched) {
          <p class="error-form">{{ form.errors?.['documento'] }}</p>
        }

        <mat-form-field>
          <mat-label>{{ form.controls.tipoDocumento.value === 'RUC' ? 'Razón social' : 'Nombres y apellidos' }}</mat-label>
          <input matInput formControlName="nombre" maxlength="150" />
          <mat-error>Obligatorio (mínimo 3 caracteres).</mat-error>
        </mat-form-field>

        <mat-form-field>
          <mat-label>Dirección{{ form.controls.tipoDocumento.value === 'RUC' ? '' : ' (opcional)' }}</mat-label>
          <input matInput formControlName="direccion" maxlength="200" />
          <mat-error>La dirección es obligatoria para clientes con RUC (sale en la factura).</mat-error>
        </mat-form-field>

        <mat-form-field>
          <mat-label>Teléfono (opcional)</mat-label>
          <input matInput formControlName="telefono" maxlength="20" />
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
export class ClienteDialogo {
  readonly data = inject<DatosClienteDialogo | null>(MAT_DIALOG_DATA, { optional: true });
  private readonly clientes = inject(ClienteService);
  private readonly notificacion = inject(NotificacionService);
  private readonly ref = inject(MatDialogRef<ClienteDialogo, Cliente>);

  readonly guardando = signal(false);
  readonly form = inject(NonNullableFormBuilder).group(
    {
      tipoDocumento: [this.data?.cliente?.tipoDocumento ?? this.data?.tipoDocumento ?? ('DNI' as 'DNI' | 'RUC')],
      numeroDocumento: [this.data?.cliente?.numeroDocumento ?? this.data?.numeroDocumento ?? '', Validators.required],
      nombre: [this.data?.cliente?.nombre ?? '', [Validators.required, Validators.minLength(3)]],
      direccion: [this.data?.cliente?.direccion ?? ''],
      telefono: [this.data?.cliente?.telefono ?? ''],
    },
    { validators: documentoValido() },
  );

  constructor() {
    // Con RUC la dirección es obligatoria.
    const ajustarDireccion = (tipo: string) => {
      const d = this.form.controls.direccion;
      d.setValidators(tipo === 'RUC' ? [Validators.required] : []);
      d.updateValueAndValidity();
    };
    ajustarDireccion(this.form.controls.tipoDocumento.value);
    this.form.controls.tipoDocumento.valueChanges.pipe(takeUntilDestroyed()).subscribe(ajustarDireccion);
  }

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const datos = {
      tipoDocumento: v.tipoDocumento,
      numeroDocumento: v.numeroDocumento.trim(),
      nombre: v.nombre.trim(),
      direccion: v.direccion.trim() || null,
      telefono: v.telefono.trim() || null,
    };
    const id = this.data?.cliente?.idCliente;
    const peticion: Observable<Cliente> = id ? this.clientes.editar(id, datos) : this.clientes.crear(datos);
    this.guardando.set(true);
    peticion.subscribe({
      next: (c) => {
        this.notificacion.exito(id ? 'Cliente actualizado.' : 'Cliente registrado.');
        this.ref.close(c);
      },
      error: () => this.guardando.set(false),
    });
  }
}
