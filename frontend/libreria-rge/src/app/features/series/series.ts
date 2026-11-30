import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AmbitoSerie, Serie } from '../../core/models/admin.models';
import { SerieService } from '../../core/services/admin.service';
import { ConfirmacionService } from '../../shared/confirmacion';
import { NotificacionService } from '../../shared/notificacion.service';

const MAXIMO = 999_999;

/**
 * Series y correlativos (solo Administrador).
 * El sistema usa la serie activa de menor número para cada tipo; al llegar a 999999 pasa sola a la siguiente.
 */
@Component({
  selector: 'app-series',
  imports: [
    ReactiveFormsModule, DecimalPipe, MatTableModule, MatCardModule, MatFormFieldModule, MatInputModule, MatSelectModule,
    MatButtonModule, MatIconModule, MatProgressBarModule, MatTooltipModule,
  ],
  template: `
    <div class="pagina">
      <h1 class="titulo-pagina">Series y correlativos</h1>
      <p class="secundario explicacion">
        Formato: <strong>B001-000001</strong> (boleta) y <strong>F001-000001</strong> (factura). Ventas y compras tienen series
        independientes. Se usa la serie activa de menor número; cuando una llega a 999999 se desactiva y el sistema crea la siguiente
        automáticamente. También puede crear una nueva serie manualmente.
      </p>

      <mat-card appearance="outlined" class="nueva">
        <mat-card-content class="fila-nueva">
          <mat-form-field class="campo-corto">
            <mat-label>Ámbito</mat-label>
            <mat-select [formControl]="ambito">
              <mat-option value="VENTA">Ventas</mat-option>
              <mat-option value="COMPRA">Compras</mat-option>
            </mat-select>
          </mat-form-field>
          <mat-form-field class="campo-corto">
            <mat-label>Nueva serie</mat-label>
            <input matInput [formControl]="serie" maxlength="4" placeholder="B002" class="mayusculas" />
            <mat-error>Formato B001 o F001.</mat-error>
          </mat-form-field>
          <button mat-flat-button (click)="crear()" [disabled]="guardando()"><mat-icon>add</mat-icon> Crear serie</button>
        </mat-card-content>
      </mat-card>

      @for (grupo of grupos(); track grupo.ambito) {
        <h2 class="subtitulo">{{ grupo.ambito === 'VENTA' ? 'Ventas' : 'Compras' }}</h2>
        <div class="tabla-contenedor">
          <table mat-table [dataSource]="grupo.series">
            <ng-container matColumnDef="serie">
              <th mat-header-cell *matHeaderCellDef>Serie</th>
              <td mat-cell *matCellDef="let s"><strong>{{ s.serie }}</strong></td>
            </ng-container>
            <ng-container matColumnDef="tipo">
              <th mat-header-cell *matHeaderCellDef>Comprobante</th>
              <td mat-cell *matCellDef="let s">{{ s.tipoComprobante === 'F' ? 'Factura' : 'Boleta' }}</td>
            </ng-container>
            <ng-container matColumnDef="ultimo">
              <th mat-header-cell *matHeaderCellDef>Último emitido</th>
              <td mat-cell *matCellDef="let s">{{ s.ultimoCodigo || 'Ninguno' }}</td>
            </ng-container>
            <ng-container matColumnDef="uso">
              <th mat-header-cell *matHeaderCellDef>Uso</th>
              <td mat-cell *matCellDef="let s" class="uso">
                <mat-progress-bar mode="determinate" [value]="(s.ultimoNumero / maximo) * 100" />
                <span class="secundario">{{ s.ultimoNumero | number }} de {{ maximo | number }}</span>
              </td>
            </ng-container>
            <ng-container matColumnDef="estado">
              <th mat-header-cell *matHeaderCellDef>Estado</th>
              <td mat-cell *matCellDef="let s">
                <span class="estado" [class.inactivo]="!s.activo">{{ s.activo ? 'Activa' : 'Inactiva' }}</span>
              </td>
            </ng-container>
            <ng-container matColumnDef="acciones">
              <th mat-header-cell *matHeaderCellDef>Acciones</th>
              <td mat-cell *matCellDef="let s" class="acciones">
                @if (s.ultimoNumero < maximo) {
                  <button mat-icon-button [matTooltip]="s.activo ? 'Desactivar' : 'Activar'" (click)="cambiarEstado(s)">
                    <mat-icon>{{ s.activo ? 'toggle_on' : 'toggle_off' }}</mat-icon>
                  </button>
                } @else {
                  <span class="secundario">Agotada</span>
                }
              </td>
            </ng-container>
            <tr mat-header-row *matHeaderRowDef="columnas"></tr>
            <tr mat-row *matRowDef="let s; columns: columnas"></tr>
          </table>
        </div>
      }
    </div>
  `,
  styles: `
    .explicacion { max-width: 900px; margin: -4px 0 16px; }
    .nueva { margin-bottom: 8px; background: var(--mat-sys-surface); }
    .fila-nueva { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding-top: 16px; }
    .subtitulo { font: var(--mat-sys-title-medium); margin: 24px 0 8px; }
    .uso { min-width: 200px; }
    .uso mat-progress-bar { margin-bottom: 4px; }
    .mayusculas { text-transform: uppercase; }
    .campo-corto { width: 150px; }
  `,
})
export class Series implements OnInit {
  private readonly servicio = inject(SerieService);
  private readonly confirmacion = inject(ConfirmacionService);
  private readonly notificacion = inject(NotificacionService);

  readonly maximo = MAXIMO;
  readonly columnas = ['serie', 'tipo', 'ultimo', 'uso', 'estado', 'acciones'];
  readonly series = signal<Serie[]>([]);
  readonly guardando = signal(false);
  readonly grupos = computed(() =>
    (['VENTA', 'COMPRA'] as AmbitoSerie[]).map((ambito) => ({
      ambito,
      series: this.series().filter((s) => s.ambito === ambito),
    })),
  );

  readonly ambito = new FormControl<AmbitoSerie>('VENTA', { nonNullable: true });
  readonly serie = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(/^[BbFf]\d{3}$/)],
  });

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.servicio.listar().subscribe((s) => this.series.set(s));
  }

  crear(): void {
    if (this.serie.invalid) {
      this.serie.markAsTouched();
      return;
    }
    const codigo = this.serie.value.toUpperCase();
    this.guardando.set(true);
    this.servicio.crear(this.ambito.value, codigo).subscribe({
      next: () => {
        this.notificacion.exito(`Serie ${codigo} creada para ${this.ambito.value === 'VENTA' ? 'ventas' : 'compras'}.`);
        this.serie.reset();
        this.guardando.set(false);
        this.cargar();
      },
      error: () => this.guardando.set(false),
    });
  }

  async cambiarEstado(s: Serie): Promise<void> {
    if (
      s.activo &&
      !(await this.confirmacion.preguntar({
        titulo: `Desactivar serie ${s.serie}`,
        mensaje: 'Los próximos comprobantes usarán otra serie activa del mismo tipo (o se creará una nueva). ¿Continuar?',
        textoConfirmar: 'Desactivar',
        peligro: true,
      }))
    ) {
      return;
    }
    this.servicio.cambiarEstado(s.idSerie, !s.activo).subscribe(() => {
      this.notificacion.exito(s.activo ? `Serie ${s.serie} desactivada.` : `Serie ${s.serie} activada.`);
      this.cargar();
    });
  }
}
