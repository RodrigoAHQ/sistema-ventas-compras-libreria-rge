import { Component, computed, inject, OnInit, signal } from '@angular/core';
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
import { AuthService } from '../../core/auth/auth.service';
import { ROLES } from '../../core/models/comun.models';
import { Cliente } from '../../core/models/venta.models';
import { ClienteService } from '../../core/services/venta.service';
import { ConfirmacionService } from '../../shared/confirmacion';
import { NotificacionService } from '../../shared/notificacion.service';
import { ClienteDialogo } from './cliente-dialogo';

/** Clientes: el vendedor consulta y registra; el administrador además edita y desactiva. */
@Component({
  selector: 'app-clientes-lista',
  imports: [
    ReactiveFormsModule, MatTableModule, MatPaginatorModule, MatFormFieldModule, MatInputModule, MatSelectModule,
    MatButtonModule, MatIconModule, MatProgressBarModule, MatTooltipModule,
  ],
  template: `
    <div class="pagina">
      <h1 class="titulo-pagina">Clientes</h1>
      <div class="barra-filtros">
        <mat-form-field class="campo-buscar">
          <mat-label>Buscar por nombre, DNI o RUC</mat-label>
          <input matInput [formControl]="buscar" />
          <mat-icon matSuffix>search</mat-icon>
        </mat-form-field>
        @if (esAdmin) {
          <mat-form-field class="campo-corto">
            <mat-label>Estado</mat-label>
            <mat-select [formControl]="estado">
              <mat-option [value]="null">Todos</mat-option>
              <mat-option [value]="true">Activos</mat-option>
              <mat-option [value]="false">Inactivos</mat-option>
            </mat-select>
          </mat-form-field>
        }
        <span class="espacio"></span>
        <button mat-flat-button (click)="abrir()"><mat-icon>person_add</mat-icon> Nuevo cliente</button>
      </div>

      <div class="tabla-contenedor">
        @if (cargando()) { <mat-progress-bar mode="indeterminate" /> }
        <table mat-table [dataSource]="items()">
          <ng-container matColumnDef="documento">
            <th mat-header-cell *matHeaderCellDef>Documento</th>
            <td mat-cell *matCellDef="let c">{{ c.tipoDocumento }} {{ c.numeroDocumento }}</td>
          </ng-container>
          <ng-container matColumnDef="nombre">
            <th mat-header-cell *matHeaderCellDef>Nombre / Razón social</th>
            <td mat-cell *matCellDef="let c">{{ c.nombre }}</td>
          </ng-container>
          <ng-container matColumnDef="direccion">
            <th mat-header-cell *matHeaderCellDef>Dirección</th>
            <td mat-cell *matCellDef="let c">{{ c.direccion || '—' }}</td>
          </ng-container>
          <ng-container matColumnDef="telefono">
            <th mat-header-cell *matHeaderCellDef>Teléfono</th>
            <td mat-cell *matCellDef="let c">{{ c.telefono || '—' }}</td>
          </ng-container>
          <ng-container matColumnDef="estado">
            <th mat-header-cell *matHeaderCellDef>Estado</th>
            <td mat-cell *matCellDef="let c">
              <span class="estado" [class.inactivo]="!c.activo">{{ c.activo ? 'Activo' : 'Inactivo' }}</span>
            </td>
          </ng-container>
          <ng-container matColumnDef="acciones">
            <th mat-header-cell *matHeaderCellDef>Acciones</th>
            <td mat-cell *matCellDef="let c" class="acciones">
              <button mat-icon-button matTooltip="Editar" (click)="abrir(c)"><mat-icon>edit</mat-icon></button>
              <button mat-icon-button [matTooltip]="c.activo ? 'Desactivar' : 'Activar'" (click)="cambiarEstado(c)">
                <mat-icon>{{ c.activo ? 'toggle_on' : 'toggle_off' }}</mat-icon>
              </button>
            </td>
          </ng-container>

          <tr mat-header-row *matHeaderRowDef="columnas()"></tr>
          <tr mat-row *matRowDef="let c; columns: columnas()"></tr>
          <tr class="mat-mdc-row" *matNoDataRow>
            <td class="sin-datos" [attr.colspan]="columnas().length">{{ cargando() ? 'Cargando…' : 'No hay clientes.' }}</td>
          </tr>
        </table>
        <mat-paginator [length]="total()" [pageIndex]="pagina() - 1" [pageSize]="tamanio()"
                       [pageSizeOptions]="[10, 25, 50]" (page)="cambiarPagina($event)" showFirstLastButtons />
      </div>
    </div>
  `,
})
export class ClientesLista implements OnInit {
  private readonly clientes = inject(ClienteService);
  private readonly dialog = inject(MatDialog);
  private readonly confirmacion = inject(ConfirmacionService);
  private readonly notificacion = inject(NotificacionService);

  readonly esAdmin = inject(AuthService).tieneRol(ROLES.admin);
  readonly buscar = new FormControl('', { nonNullable: true });
  readonly estado = new FormControl<boolean | null>(null);

  readonly items = signal<Cliente[]>([]);
  readonly total = signal(0);
  readonly pagina = signal(1);
  readonly tamanio = signal(10);
  readonly cargando = signal(false);
  readonly columnas = computed(() => [
    'documento', 'nombre', 'direccion', 'telefono', ...(this.esAdmin ? ['estado', 'acciones'] : []),
  ]);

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
    this.clientes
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

  abrir(cliente?: Cliente): void {
    this.dialog
      .open(ClienteDialogo, { data: { cliente }, width: '460px' })
      .afterClosed()
      .subscribe((c) => c && this.cargar());
  }

  async cambiarEstado(c: Cliente): Promise<void> {
    if (
      c.activo &&
      !(await this.confirmacion.preguntar({
        titulo: 'Desactivar cliente',
        mensaje: `"${c.nombre}" no podrá usarse en nuevas ventas. ¿Continuar?`,
        textoConfirmar: 'Desactivar',
        peligro: true,
      }))
    ) {
      return;
    }
    this.clientes.cambiarEstado(c.idCliente, !c.activo).subscribe(() => {
      this.notificacion.exito(c.activo ? 'Cliente desactivado.' : 'Cliente activado.');
      this.cargar();
    });
  }
}
