import { Component, inject, OnInit, signal } from '@angular/core';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { ConfiguracionService } from '../../core/services/venta.service';
import { NotificacionService } from '../../shared/notificacion.service';
import { rucValido } from '../../shared/validadores';

const validarRuc = (c: AbstractControl): ValidationErrors | null => (rucValido(String(c.value ?? '').trim()) ? null : { ruc: true });

/** IGV y datos de la librería que salen en los comprobantes (solo Administrador). */
@Component({
  selector: 'app-configuracion',
  imports: [ReactiveFormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatIconModule],
  template: `
    <div class="pagina">
      <h1 class="titulo-pagina">Configuración</h1>
      <form [formGroup]="form" (ngSubmit)="guardar()" class="formulario">
        <mat-card appearance="outlined">
          <mat-card-header>
            <mat-card-title>Impuesto</mat-card-title>
            <mat-card-subtitle>Se aplica a las ventas y compras nuevas; los comprobantes emitidos conservan su IGV.</mat-card-subtitle>
          </mat-card-header>
          <mat-card-content class="rejilla">
            <mat-form-field>
              <mat-label>IGV</mat-label>
              <input matInput type="number" formControlName="igv" min="0" max="100" step="0.01" />
              <span matTextSuffix>&nbsp;%</span>
              <mat-error>Entre 0 y 100.</mat-error>
            </mat-form-field>
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined">
          <mat-card-header>
            <mat-card-title>Datos de la librería</mat-card-title>
            <mat-card-subtitle>Aparecen en la cabecera de boletas y facturas.</mat-card-subtitle>
          </mat-card-header>
          <mat-card-content class="rejilla">
            <mat-form-field class="ancho-total">
              <mat-label>Nombre o razón social</mat-label>
              <input matInput formControlName="empresaNombre" maxlength="150" />
              <mat-error>Obligatorio.</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label>RUC</mat-label>
              <input matInput formControlName="empresaRuc" maxlength="11" inputmode="numeric" />
              <mat-error>RUC no válido (11 dígitos y dígito verificador).</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Teléfono</mat-label>
              <input matInput formControlName="empresaTelefono" maxlength="20" />
            </mat-form-field>
            <mat-form-field class="ancho-total">
              <mat-label>Dirección</mat-label>
              <input matInput formControlName="empresaDireccion" maxlength="200" />
            </mat-form-field>
          </mat-card-content>
        </mat-card>

        <div class="acciones-form">
          <button mat-flat-button type="submit" [disabled]="guardando() || cargando()"><mat-icon>save</mat-icon> Guardar</button>
        </div>
      </form>
    </div>
  `,
  styles: `
    .formulario { display: flex; flex-direction: column; gap: 16px; max-width: 760px; }
    mat-card { background: var(--mat-sys-surface); }
    mat-card-header { padding-bottom: 12px; }
    .rejilla { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 16px; }
    .ancho-total { grid-column: 1 / -1; }
    .acciones-form { display: flex; justify-content: flex-end; }
    @media (max-width: 600px) { .rejilla { grid-template-columns: 1fr; } }
  `,
})
export class Configuracion implements OnInit {
  private readonly config = inject(ConfiguracionService);
  private readonly notificacion = inject(NotificacionService);

  readonly cargando = signal(true);
  readonly guardando = signal(false);
  readonly form = inject(NonNullableFormBuilder).group({
    igv: [18, [Validators.required, Validators.min(0), Validators.max(100)]],
    empresaNombre: ['', Validators.required],
    empresaRuc: ['', [Validators.required, validarRuc]],
    empresaDireccion: [''],
    empresaTelefono: [''],
  });

  ngOnInit(): void {
    this.config.obtener().subscribe((c) => {
      this.form.patchValue(c);
      this.form.markAllAsTouched(); // muestra de inmediato si el RUC guardado aún es el de ejemplo
      this.cargando.set(false);
    });
  }

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.guardando.set(true);
    this.config
      .guardar({
        igv: Number(v.igv),
        empresaNombre: v.empresaNombre.trim(),
        empresaRuc: v.empresaRuc.trim(),
        empresaDireccion: v.empresaDireccion.trim(),
        empresaTelefono: v.empresaTelefono.trim(),
      })
      .subscribe({
        next: () => {
          this.notificacion.exito('Configuración guardada.');
          this.guardando.set(false);
        },
        error: () => this.guardando.set(false),
      });
  }
}
