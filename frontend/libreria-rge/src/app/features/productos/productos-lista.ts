import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { debounceTime, of, switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { Subcategoria } from '../../core/models/catalogo.models';
import { ROLES } from '../../core/models/comun.models';
import { Producto } from '../../core/models/producto.models';
import { CatalogoService } from '../../core/services/catalogo.service';
import { ProductoService } from '../../core/services/producto.service';
import { ConfirmacionService } from '../../shared/confirmacion';
import { NotificacionService } from '../../shared/notificacion.service';

/** Listado de productos con filtros. Vendedor y Compras lo ven en modo consulta. */
@Component({
  selector: 'app-productos-lista',
  imports: [
    ReactiveFormsModule, CurrencyPipe, RouterLink, MatTableModule, MatPaginatorModule, MatFormFieldModule,
    MatInputModule, MatSelectModule, MatCheckboxModule, MatButtonModule, MatIconModule, MatProgressBarModule,
    MatTooltipModule,
  ],
  templateUrl: './productos-lista.html',
  styleUrl: './productos-lista.scss',
})
export class ProductosLista implements OnInit {
  private readonly productos = inject(ProductoService);
  private readonly catalogos = inject(CatalogoService);
  private readonly confirmacion = inject(ConfirmacionService);
  private readonly notificacion = inject(NotificacionService);

  readonly esAdmin = inject(AuthService).tieneRol(ROLES.admin);

  readonly filtros = inject(NonNullableFormBuilder).group({
    buscar: [''],
    idMarca: new FormControl<number | null>(null),
    idCategoria: new FormControl<number | null>(null),
    idSubcategoria: new FormControl<number | null>(null),
    tipoProducto: [''],
    activo: new FormControl<boolean | null>(true),
    stockBajo: [false],
  });

  readonly marcas = toSignal(this.catalogos.marcas(false), { initialValue: [] });
  readonly categorias = toSignal(this.catalogos.categorias(false), { initialValue: [] });
  readonly subcategorias = toSignal(
    this.filtros.controls.idCategoria.valueChanges.pipe(
      switchMap((id) => (id ? this.catalogos.subcategorias(id, false) : of([] as Subcategoria[]))),
    ),
    { initialValue: [] },
  );

  readonly items = signal<Producto[]>([]);
  readonly total = signal(0);
  readonly pagina = signal(1);
  readonly tamanio = signal(10);
  readonly cargando = signal(false);

  readonly columnas = computed(() => [
    'codigo', 'nombre', 'marca', 'categoria', 'unidad', 'precioVenta', 'stock',
    ...(this.esAdmin ? ['estado', 'acciones'] : []),
  ]);

  constructor() {
    this.filtros.controls.idCategoria.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.filtros.controls.idSubcategoria.setValue(null, { emitEvent: false }));

    this.filtros.valueChanges.pipe(debounceTime(300), takeUntilDestroyed()).subscribe(() => {
      this.pagina.set(1);
      this.cargar();
    });
  }

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    const f = this.filtros.getRawValue();
    this.cargando.set(true);
    this.productos
      .listar({
        ...f,
        buscar: f.buscar.trim(),
        tipoProducto: f.tipoProducto as Producto['tipoProducto'] | '',
        stockBajo: f.stockBajo || undefined,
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

  limpiar(): void {
    this.filtros.reset();
  }

  cambiarPagina(e: PageEvent): void {
    this.pagina.set(e.pageIndex + 1);
    this.tamanio.set(e.pageSize);
    this.cargar();
  }

  async cambiarEstado(p: Producto): Promise<void> {
    const activar = !p.activo;
    if (
      !activar &&
      !(await this.confirmacion.preguntar({
        titulo: 'Desactivar producto',
        mensaje: `"${p.nombre}" ya no se podrá vender ni comprar. Su historial se conserva. ¿Continuar?`,
        textoConfirmar: 'Desactivar',
        peligro: true,
      }))
    ) {
      return;
    }
    this.productos.cambiarEstado(p.idProducto, activar).subscribe(() => {
      this.notificacion.exito(activar ? 'Producto activado.' : 'Producto desactivado.');
      this.cargar();
    });
  }
}
