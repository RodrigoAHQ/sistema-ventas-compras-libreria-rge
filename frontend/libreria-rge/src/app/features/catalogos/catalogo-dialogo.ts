import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { CatalogoService } from '../../core/services/catalogo.service';
import { NotificacionService } from '../../shared/notificacion.service';
import { DefinicionCatalogo } from './catalogos.def';

export interface DatosCatalogoDialogo {
  def: DefinicionCatalogo;
  fila?: Record<string, unknown>;
}

/** Formulario de alta/edición de cualquier catálogo, armado según su definición. */
@Component({
  selector: 'app-catalogo-dialogo',
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <h2 mat-dialog-title>{{ fila ? 'Editar' : 'Nueva' }} {{ def.singular }}</h2>
    <form [formGroup]="form" (ngSubmit)="guardar()">
      <mat-dialog-content class="campos">
        @for (campo of def.campos; track campo.clave) {
          @if (campo.tipo === 'categoria') {
            <mat-form-field>
              <mat-label>{{ campo.etiqueta }}</mat-label>
              <mat-select [formControlName]="campo.clave">
                @for (c of categorias(); track c.idCategoria) {
                  <mat-option [value]="c.idCategoria">{{ c.nombre }}</mat-option>
                }
              </mat-select>
              <mat-error>Seleccione la categoría.</mat-error>
            </mat-form-field>
          } @else {
            <mat-form-field>
              <mat-label>{{ campo.etiqueta }}</mat-label>
              <input matInput [formControlName]="campo.clave" [maxlength]="campo.max" />
              <mat-error>Obligatorio (máximo {{ campo.max }} caracteres).</mat-error>
            </mat-form-field>
          }
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="guardando()">Guardar</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `.campos { display: flex; flex-direction: column; gap: 8px; padding-top: 8px; min-width: 320px; }`,
})
export class CatalogoDialogo {
  private readonly servicio = inject(CatalogoService);
  private readonly notificacion = inject(NotificacionService);
  private readonly ref = inject(MatDialogRef<CatalogoDialogo>);
  private readonly data = inject<DatosCatalogoDialogo>(MAT_DIALOG_DATA);

  readonly def = this.data.def;
  readonly fila = this.data.fila;
  readonly guardando = signal(false);
  readonly categorias = toSignal(this.servicio.categorias(), { initialValue: [] });

  readonly form = new FormGroup(
    Object.fromEntries(
      this.def.campos.map((c) => [
        c.clave,
        new FormControl(this.fila?.[c.clave] ?? (c.tipo === 'categoria' ? null : ''), {
          validators: c.tipo === 'categoria' ? [Validators.required] : [Validators.required, Validators.maxLength(c.max)],
        }),
      ]),
    ),
  );

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const datos = Object.fromEntries(
      Object.entries(this.form.getRawValue()).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]),
    );
    const id = this.fila?.[this.def.id] as number | undefined;
    this.guardando.set(true);

    const peticion = id ? this.servicio.editar(this.def.recurso, id, datos) : this.servicio.crear(this.def.recurso, datos);
    peticion.subscribe({
      next: () => {
        this.notificacion.exito(id ? 'Cambios guardados.' : 'Registro creado.');
        this.ref.close(true);
      },
      error: () => this.guardando.set(false),
    });
  }
}
