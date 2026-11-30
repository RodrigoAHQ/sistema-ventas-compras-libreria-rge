import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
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
import { debounceTime, distinctUntilChanged, merge } from 'rxjs';
import { CatalogoService } from '../../core/services/catalogo.service';
import { ConfirmacionService } from '../../shared/confirmacion';
import { NotificacionService } from '../../shared/notificacion.service';
import { CatalogoDialogo } from './catalogo-dialogo';
import { DefinicionCatalogo } from './catalogos.def';

type Fila = Record<string, unknown> & { activo: boolean };

/** Tabla paginada con búsqueda, filtro de estado, alta, edición y activar/desactivar. */
@Component({
  selector: 'app-catalogo-tabla',
  imports: [
    ReactiveFormsModule, MatTableModule, MatPaginatorModule, MatFormFieldModule, MatInputModule, MatSelectModule,
    MatButtonModule, MatIconModule, MatProgressBarModule, MatTooltipModule,
  ],
  templateUrl: './catalogo-tabla.html',
})
export class CatalogoTabla implements OnInit {
  private readonly servicio = inject(CatalogoService);
  private readonly dialog = inject(MatDialog);
  private readonly confirmacion = inject(ConfirmacionService);
  private readonly notificacion = inject(NotificacionService);

  readonly def = input.required<DefinicionCatalogo>();

  readonly buscar = new FormControl('', { nonNullable: true });
  readonly estado = new FormControl<boolean | null>(null);
  readonly categoria = new FormControl<number | null>(null);

  readonly items = signal<Fila[]>([]);
  readonly total = signal(0);
  readonly pagina = signal(1);
  readonly tamanio = signal(10);
  readonly cargando = signal(false);

  readonly categorias = toSignal(this.servicio.categorias(false), { initialValue: [] });
  readonly columnas = computed(() => [...this.def().columnas.map((c) => c.clave), 'estado', 'acciones']);

  constructor() {
    merge(this.buscar.valueChanges.pipe(debounceTime(300), distinctUntilChanged()), this.estado.valueChanges, this.categoria.valueChanges)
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
    this.servicio
      .listar<Fila>(this.def().recurso, {
        buscar: this.buscar.value.trim(),
        activo: this.estado.value,
        idCategoria: this.def().filtroCategoria ? this.categoria.value : null,
        pagina: this.pagina(),
        tamanio: this.tamanio(),
      })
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

  abrir(fila?: Fila): void {
    this.dialog
      .open(CatalogoDialogo, { data: { def: this.def(), fila }, width: '440px' })
      .afterClosed()
      .subscribe((guardado) => guardado && this.cargar());
  }

  async cambiarEstado(fila: Fila): Promise<void> {
    const activar = !fila.activo;
    const nombre = String(fila[this.def().columnas.at(-1)!.clave]);
    if (
      !activar &&
      !(await this.confirmacion.preguntar({
        titulo: `Desactivar ${this.def().singular}`,
        mensaje: `"${nombre}" dejará de aparecer en las listas para nuevos registros. ¿Continuar?`,
        textoConfirmar: 'Desactivar',
        peligro: true,
      }))
    ) {
      return;
    }
    const id = fila[this.def().id] as number;
    this.servicio.cambiarEstado(this.def().recurso, id, activar).subscribe(() => {
      this.notificacion.exito(activar ? 'Registro activado.' : 'Registro desactivado.');
      this.cargar();
    });
  }
}
