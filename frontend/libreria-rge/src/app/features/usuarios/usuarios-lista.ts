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
import { AuthService } from '../../core/auth/auth.service';
import { Usuario } from '../../core/models/admin.models';
import { UsuarioService } from '../../core/services/admin.service';
import { ConfirmacionService } from '../../shared/confirmacion';
import { NotificacionService } from '../../shared/notificacion.service';
import { DESCRIPCION_ROL, RestablecerClaveDialogo, UsuarioDialogo } from './usuario-dialogos';

/** Gestión de usuarios y roles (solo Administrador). */
@Component({
  selector: 'app-usuarios-lista',
  imports: [
    ReactiveFormsModule, MatTableModule, MatPaginatorModule, MatFormFieldModule, MatInputModule, MatSelectModule,
    MatButtonModule, MatIconModule, MatProgressBarModule, MatTooltipModule,
  ],
  template: `
    <div class="pagina">
      <h1 class="titulo-pagina">Usuarios</h1>
      <div class="barra-filtros">
        <mat-form-field class="campo-buscar">
          <mat-label>Buscar por usuario o nombre</mat-label>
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
        <button mat-flat-button (click)="abrir()"><mat-icon>person_add</mat-icon> Nuevo usuario</button>
      </div>

      <div class="tabla-contenedor">
        @if (cargando()) { <mat-progress-bar mode="indeterminate" /> }
        <table mat-table [dataSource]="items()">
          <ng-container matColumnDef="usuario">
            <th mat-header-cell *matHeaderCellDef>Usuario</th>
            <td mat-cell *matCellDef="let u">
              <strong>{{ u.nombreUsuario }}</strong>
              @if (u.idUsuario === idPropio) { <span class="secundario"> (usted)</span> }
            </td>
          </ng-container>
          <ng-container matColumnDef="nombre">
            <th mat-header-cell *matHeaderCellDef>Nombre</th>
            <td mat-cell *matCellDef="let u">{{ u.nombreCompleto || '—' }}</td>
          </ng-container>
          <ng-container matColumnDef="rol">
            <th mat-header-cell *matHeaderCellDef>Rol</th>
            <td mat-cell *matCellDef="let u">
              {{ u.rol }}
              <div class="secundario">{{ descripcion[u.rol] }}</div>
            </td>
          </ng-container>
          <ng-container matColumnDef="estado">
            <th mat-header-cell *matHeaderCellDef>Estado</th>
            <td mat-cell *matCellDef="let u">
              <span class="estado" [class.inactivo]="!u.activo">{{ u.activo ? 'Activo' : 'Inactivo' }}</span>
              @if (u.bloqueado) {
                <span class="estado anulado" matTooltip="Bloqueado por intentos fallidos. Restablezca la contraseña para desbloquear.">Bloqueado</span>
              }
            </td>
          </ng-container>
          <ng-container matColumnDef="acciones">
            <th mat-header-cell *matHeaderCellDef>Acciones</th>
            <td mat-cell *matCellDef="let u" class="acciones">
              <button mat-icon-button matTooltip="Editar nombre y rol" (click)="abrir(u)"><mat-icon>edit</mat-icon></button>
              <button mat-icon-button matTooltip="Restablecer contraseña" (click)="restablecer(u)"><mat-icon>key</mat-icon></button>
              @if (u.idUsuario !== idPropio) {
                <button mat-icon-button [matTooltip]="u.activo ? 'Desactivar' : 'Activar'" (click)="cambiarEstado(u)">
                  <mat-icon>{{ u.activo ? 'toggle_on' : 'toggle_off' }}</mat-icon>
                </button>
              }
            </td>
          </ng-container>

          <tr mat-header-row *matHeaderRowDef="columnas"></tr>
          <tr mat-row *matRowDef="let u; columns: columnas"></tr>
          <tr class="mat-mdc-row" *matNoDataRow>
            <td class="sin-datos" [attr.colspan]="columnas.length">{{ cargando() ? 'Cargando…' : 'No hay usuarios.' }}</td>
          </tr>
        </table>
        <mat-paginator [length]="total()" [pageIndex]="pagina() - 1" [pageSize]="tamanio()"
                       [pageSizeOptions]="[10, 25, 50]" (page)="cambiarPagina($event)" showFirstLastButtons />
      </div>
    </div>
  `,
  styles: `.estado + .estado { margin-left: 6px; }`,
})
export class UsuariosLista implements OnInit {
  private readonly usuarios = inject(UsuarioService);
  private readonly dialog = inject(MatDialog);
  private readonly confirmacion = inject(ConfirmacionService);
  private readonly notificacion = inject(NotificacionService);

  readonly idPropio = inject(AuthService).usuario()?.idUsuario;
  readonly descripcion = DESCRIPCION_ROL;
  readonly columnas = ['usuario', 'nombre', 'rol', 'estado', 'acciones'];
  readonly buscar = new FormControl('', { nonNullable: true });
  readonly estado = new FormControl<boolean | null>(null);

  readonly items = signal<Usuario[]>([]);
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
    this.usuarios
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

  abrir(usuario?: Usuario): void {
    this.dialog
      .open(UsuarioDialogo, { data: { usuario }, width: '480px' })
      .afterClosed()
      .subscribe((ok) => ok && this.cargar());
  }

  restablecer(usuario: Usuario): void {
    this.dialog
      .open(RestablecerClaveDialogo, { data: { usuario }, width: '440px' })
      .afterClosed()
      .subscribe((ok) => ok && this.cargar());
  }

  async cambiarEstado(u: Usuario): Promise<void> {
    if (
      u.activo &&
      !(await this.confirmacion.preguntar({
        titulo: 'Desactivar usuario',
        mensaje: `"${u.nombreUsuario}" ya no podrá iniciar sesión. Sus ventas y compras se conservan. ¿Continuar?`,
        textoConfirmar: 'Desactivar',
        peligro: true,
      }))
    ) {
      return;
    }
    this.usuarios.cambiarEstado(u.idUsuario, !u.activo).subscribe(() => {
      this.notificacion.exito(u.activo ? 'Usuario desactivado.' : 'Usuario activado.');
      this.cargar();
    });
  }
}
