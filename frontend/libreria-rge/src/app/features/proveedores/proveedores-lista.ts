import { Component, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { debounceTime, merge } from 'rxjs';
import { Proveedor } from '../../core/models/compra.models';
import { ProveedorService } from '../../core/services/compra.service';
import { ConfirmacionService } from '../../shared/confirmacion';
import { NotificacionService } from '../../shared/notificacion.service';
import { ProveedorDialogo } from './proveedor-dialogo';

/** Proveedores (Administrador y Compras). */
@Component({
  selector: 'app-proveedores-lista',
  imports: [
    ReactiveFormsModule, MatTableModule, MatPaginatorModule, MatFormFieldModule, MatInputModule, MatSelectModule,
    MatButtonModule, MatIconModule, MatProgressBarModule, MatTooltipModule,
  ],
  template: `
    <div class="pagina">
      <h1 class="titulo-pagina">Proveedores</h1>
      <div class="barra-filtros">
        <mat-form-field class="campo-buscar">
          <mat-label>Buscar por razón social o RUC</mat-label>
          <input matInput [formControl]="buscar" />
          <mat-icon matSuffix>search</mat-icon>
        </mat-form-field>
        <mat-form-field class="campo-corto">
          <mat-label>Estado</mat-label>
          <mat-select [formControl]="estado">
            <mat-option [value]="null">Todos</mat-option>
            <mat-option [value]="true">Activos</mat-option>
            <mat-option [value]="false">Inactivos</mat-option>
          </mat-select>
        </mat-form-field>
        <span class="espacio"></span>
        <button mat-flat-button (click)="abrir()"><mat-icon>add_business</mat-icon> Nuevo proveedor</button>
      </div>

      <div class="tabla-contenedor">
        @if (cargando()) { <mat-progress-bar mode="indeterminate" /> }
        <table mat-table [dataSource]="items()">
          <ng-container matColumnDef="ruc">
            <th mat-header-cell *matHeaderCellDef>RUC</th>
            <td mat-cell *matCellDef="let p">{{ p.ruc }}</td>
          </ng-container>
          <ng-container matColumnDef="razonSocial">
            <th mat-header-cell *matHeaderCellDef>Razón social</th>
            <td mat-cell *matCellDef="let p">{{ p.razonSocial }}</td>
          </ng-container>
          <ng-container matColumnDef="telefono">
            <th mat-header-cell *matHeaderCellDef>Teléfono</th>
            <td mat-cell *matCellDef="let p">{{ p.telefono || '—' }}</td>
          </ng-container>
          <ng-container matColumnDef="direccion">
            <th mat-header-cell *matHeaderCellDef>Dirección</th>
            <td mat-cell *matCellDef="let p">{{ p.direccion || '—' }}</td>
          </ng-container>
          <ng-container matColumnDef="estado">
            <th mat-header-cell *matHeaderCellDef>Estado</th>
            <td mat-cell *matCellDef="let p">
              <span class="estado" [class.inactivo]="!p.activo">{{ p.activo ? 'Activo' : 'Inactivo' }}</span>
            </td>
          </ng-container>
          <ng-container matColumnDef="acciones">
            <th mat-header-cell *matHeaderCellDef>Acciones</th>
            <td mat-cell *matCellDef="let p" class="acciones">
              <button mat-icon-button matTooltip="Editar" (click)="abrir(p)"><mat-icon>edit</mat-icon></button>
              <button mat-icon-button [matTooltip]="p.activo ? 'Desactivar' : 'Activar'" (click)="cambiarEstado(p)">
                <mat-icon>{{ p.activo ? 'toggle_on' : 'toggle_off' }}</mat-icon>
              </button>
            </td>
          </ng-container>

          <tr mat-header-row *matHeaderRowDef="columnas"></tr>
          <tr mat-row *matRowDef="let p; columns: columnas"></tr>
          <tr class="mat-mdc-row" *matNoDataRow>
            <td class="sin-datos" [attr.colspan]="columnas.length">{{ cargando() ? 'Cargando…' : 'No hay proveedores.' }}</td>
          </tr>
        </table>
        <mat-paginator [length]="total()" [pageIndex]="pagina() - 1" [pageSize]="tamanio()"
                       [pageSizeOptions]="[10, 25, 50]" (page)="cambiarPagina($event)" showFirstLastButtons />
      </div>
    </div>
  `,
})
export class ProveedoresLista implements OnInit {
  private readonly proveedores = inject(ProveedorService);
  private readonly dialog = inject(MatDialog);
  private readonly confirmacion = inject(ConfirmacionService);
  private readonly notificacion = inject(NotificacionService);

  readonly buscar = new FormControl('', { nonNullable: true });
  readonly estado = new FormControl<boolean | null>(null);
  readonly columnas = ['ruc', 'razonSocial', 'telefono', 'direccion', 'estado', 'acciones'];

  readonly items = signal<Proveedor[]>([]);
  readonly total = signal(0);
  readonly pagina = signal(1);
  readonly tamanio = signal(10);
  readonly cargando = signal(false);

  constructor() {
    merge(this.buscar.valueChanges.pipe(debounceTime(300)), this.estado.valueChanges)
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        this.pagina.set(1);
        this.cargar();
      });
  }

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.proveedores
      .listar({ buscar: this.buscar.value.trim(), activo: this.estado.value, pagina: this.pagina(), tamanio: this.tamanio() })
      .subscribe({
        next: (r) => {
          this.items.set(r.items);
          this.total.set(r.total);
          this.cargando.set(false);
        },
        error: () => this.cargando.set(false),
      });
  }

  cambiarPagina(e: PageEvent): void {
    this.pagina.set(e.pageIndex + 1);
    this.tamanio.set(e.pageSize);
    this.cargar();
  }

  abrir(proveedor?: Proveedor): void {
    this.dialog
      .open(ProveedorDialogo, { data: { proveedor }, width: '460px' })
      .afterClosed()
      .subscribe((p) => p && this.cargar());
  }

  async cambiarEstado(p: Proveedor): Promise<void> {
    if (
      p.activo &&
      !(await this.confirmacion.preguntar({
        titulo: 'Desactivar proveedor',
        mensaje: `"${p.razonSocial}" no podrá usarse en nuevas compras. ¿Continuar?`,
        textoConfirmar: 'Desactivar',
        peligro: true,
      }))
    ) {
      return;
    }
    this.proveedores.cambiarEstado(p.idProveedor, !p.activo).subscribe(() => {
      this.notificacion.exito(p.activo ? 'Proveedor desactivado.' : 'Proveedor activado.');
      this.cargar();
    });
  }
}
