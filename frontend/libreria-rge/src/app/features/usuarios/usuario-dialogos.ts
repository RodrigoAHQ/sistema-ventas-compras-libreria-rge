import { Component, inject, signal } from '@angular/core';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Observable } from 'rxjs';
import { Usuario } from '../../core/models/admin.models';
import { Rol, ROLES } from '../../core/models/comun.models';
import { UsuarioService } from '../../core/services/admin.service';
import { NotificacionService } from '../../shared/notificacion.service';

const clavesIguales = (g: AbstractControl): ValidationErrors | null =>
  g.get('clave')?.value === g.get('confirmar')?.value ? null : { noCoinciden: true };

export const DESCRIPCION_ROL: Record<string, string> = {
  [ROLES.admin]: 'Acceso total',
  [ROLES.vendedor]: 'Solo ventas (y consulta de productos y clientes)',
  [ROLES.compras]: 'Solo compras, proveedores y consulta de productos',
};

/** Crear usuario o editar nombre y rol. */
@Component({
  selector: 'app-usuario-dialogo',
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <h2 mat-dialog-title>{{ usuario ? 'Editar usuario' : 'Nuevo usuario' }}</h2>
    <form [formGroup]="form" (ngSubmit)="guardar()">
      <mat-dialog-content class="campos">
        <mat-form-field>
          <mat-label>Usuario</mat-label>
          <input matInput formControlName="nombreUsuario" maxlength="50" autocomplete="off" />
          <mat-error>Entre 3 y 50 caracteres: letras, números, punto, guion o guion bajo.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Nombre completo</mat-label>
          <input matInput formControlName="nombreCompleto" maxlength="100" />
        </mat-form-field>
        <mat-form-field>
          <mat-label>Rol</mat-label>
          <mat-select formControlName="rol">
            @for (r of roles; track r) {
              <mat-option [value]="r">{{ r }} — {{ descripcion[r] }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        @if (!usuario) {
          <mat-form-field>
            <mat-label>Contraseña</mat-label>
            <input matInput type="password" formControlName="clave" autocomplete="new-password" />
            <mat-hint>Mínimo 8 caracteres.</mat-hint>
            <mat-error>Mínimo 8 caracteres.</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Confirmar contraseña</mat-label>
            <input matInput type="password" formControlName="confirmar" autocomplete="new-password" />
          </mat-form-field>
          @if (form.hasError('noCoinciden') && form.controls.confirmar.touched) {
            <p class="error-form">Las contraseñas no coinciden.</p>
          }
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="guardando()">Guardar</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `.campos { display: flex; flex-direction: column; gap: 8px; padding-top: 8px; min-width: 380px; }`,
})
export class UsuarioDialogo {
  readonly usuario = inject<{ usuario?: Usuario } | null>(MAT_DIALOG_DATA, { optional: true })?.usuario;
  private readonly usuarios = inject(UsuarioService);
  private readonly notificacion = inject(NotificacionService);
  private readonly ref = inject(MatDialogRef<UsuarioDialogo, boolean>);

  readonly roles: Rol[] = [ROLES.admin, ROLES.vendedor, ROLES.compras];
  readonly descripcion = DESCRIPCION_ROL;
  readonly guardando = signal(false);

  readonly form = inject(NonNullableFormBuilder).group(
    {
      nombreUsuario: [
        { value: this.usuario?.nombreUsuario ?? '', disabled: !!this.usuario },
        [Validators.required, Validators.minLength(3), Validators.maxLength(50), Validators.pattern(/^[a-zA-Z0-9._-]+$/)],
      ],
      nombreCompleto: [this.usuario?.nombreCompleto ?? ''],
      rol: [this.usuario?.rol ?? (ROLES.vendedor as Rol), Validators.required],
      // Al editar no se pide contraseña (se cambia con "Restablecer contraseña").
      clave: ['', this.usuario ? [] : [Validators.required, Validators.minLength(8)]],
      confirmar: [''],
    },
    { validators: this.usuario ? [] : [clavesIguales] },
  );

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const nombreCompleto = v.nombreCompleto.trim() || null;
    const peticion: Observable<unknown> = this.usuario
      ? this.usuarios.editar(this.usuario.idUsuario, { nombreCompleto, rol: v.rol })
      : this.usuarios.crear({ nombreUsuario: v.nombreUsuario.trim(), nombreCompleto, clave: v.clave, rol: v.rol });
    this.guardando.set(true);
    peticion.subscribe({
      next: () => {
        this.notificacion.exito(this.usuario ? 'Usuario actualizado.' : 'Usuario creado.');
        this.ref.close(true);
      },
      error: () => this.guardando.set(false),
    });
  }
}

/** Asigna una contraseña nueva a otro usuario (y lo desbloquea). */
@Component({
  selector: 'app-restablecer-clave-dialogo',
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>Restablecer contraseña</h2>
    <form [formGroup]="form" (ngSubmit)="guardar()">
      <mat-dialog-content class="campos">
        <p>Usuario: <strong>{{ usuario.nombreUsuario }}</strong>. También se desbloqueará la cuenta.</p>
        <mat-form-field>
          <mat-label>Nueva contraseña</mat-label>
          <input matInput type="password" formControlName="clave" autocomplete="new-password" />
          <mat-error>Mínimo 8 caracteres.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Confirmar contraseña</mat-label>
          <input matInput type="password" formControlName="confirmar" autocomplete="new-password" />
        </mat-form-field>
        @if (form.hasError('noCoinciden') && form.controls.confirmar.touched) {
          <p class="error-form">Las contraseñas no coinciden.</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="guardando()">Restablecer</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `.campos { display: flex; flex-direction: column; gap: 8px; padding-top: 8px; min-width: 360px; } p { margin: 0; }`,
})
export class RestablecerClaveDialogo {
  readonly usuario = inject<{ usuario: Usuario }>(MAT_DIALOG_DATA).usuario;
  private readonly usuarios = inject(UsuarioService);
  private readonly notificacion = inject(NotificacionService);
  private readonly ref = inject(MatDialogRef<RestablecerClaveDialogo, boolean>);

  readonly guardando = signal(false);
  readonly form = inject(NonNullableFormBuilder).group(
    { clave: ['', [Validators.required, Validators.minLength(8)]], confirmar: [''] },
    { validators: clavesIguales },
  );

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.guardando.set(true);
    this.usuarios.restablecerClave(this.usuario.idUsuario, this.form.getRawValue().clave).subscribe({
      next: () => {
        this.notificacion.exito(`Contraseña de ${this.usuario.nombreUsuario} restablecida.`);
        this.ref.close(true);
      },
      error: () => this.guardando.set(false),
    });
  }
}
