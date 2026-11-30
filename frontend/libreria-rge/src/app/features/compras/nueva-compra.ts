import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MatAutocompleteModule, MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import { map } from 'rxjs';
import { Proveedor } from '../../core/models/compra.models';
import { Producto } from '../../core/models/producto.models';
import { calcularMontos, NOMBRE_COMPROBANTE, TipoComprobante } from '../../core/models/venta.models';
import { CatalogoService } from '../../core/services/catalogo.service';
import { CompraService, ProveedorService } from '../../core/services/compra.service';
import { ProductoService } from '../../core/services/producto.service';
import { ConfiguracionService } from '../../core/services/venta.service';
import { busquedaEnVivo } from '../../shared/busqueda';
import { ConfirmacionService } from '../../shared/confirmacion';
import { NotificacionService } from '../../shared/notificacion.service';
import { ProductoRapidoDialogo } from '../productos/producto-rapido-dialogo';
import { ProveedorDialogo } from '../proveedores/proveedor-dialogo';

interface Linea {
  producto: Producto;
  cantidad: number;
  precio: number | null;
}

/**
 * Registro de compra. El sistema genera el código (series de COMPRA, independientes de ventas);
 * el N.° de documento del proveedor es un dato aparte y opcional.
 */
@Component({
  selector: 'app-nueva-compra',
  imports: [
    ReactiveFormsModule, FormsModule, CurrencyPipe, MatCardModule, MatButtonToggleModule, MatAutocompleteModule,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule, MatIconModule, MatTooltipModule,
  ],
  templateUrl: './nueva-compra.html',
  styleUrl: '../ventas/nueva-venta.scss',
})
export class NuevaCompra {
  private readonly compras = inject(CompraService);
  private readonly proveedores = inject(ProveedorService);
  private readonly productos = inject(ProductoService);
  private readonly dialog = inject(MatDialog);
  private readonly confirmacion = inject(ConfirmacionService);
  private readonly notificacion = inject(NotificacionService);
  private readonly router = inject(Router);

  readonly nombreComprobante = NOMBRE_COMPROBANTE;
  readonly tipo = signal<TipoComprobante>('B');
  readonly proveedor = signal<Proveedor | null>(null);
  readonly lineas = signal<Linea[]>([]);
  readonly guardando = signal(false);

  readonly formaPago = new FormControl<number | null>(null);
  readonly nroDocumento = new FormControl('', { nonNullable: true });
  readonly buscarProveedor = new FormControl<string | Proveedor>('', { nonNullable: true });
  readonly buscarProducto = new FormControl<string | Producto>('', { nonNullable: true });

  readonly formasPago = toSignal(inject(CatalogoService).formasPago(), { initialValue: [] });
  readonly config = toSignal(inject(ConfiguracionService).obtener());
  readonly porcentajeIgv = computed(() => this.config()?.igv ?? 18);
  readonly formaPagoId = toSignal(this.formaPago.valueChanges, { initialValue: null });

  readonly proveedoresEncontrados = busquedaEnVivo<Proveedor>(this.buscarProveedor, (t) =>
    this.proveedores.listar({ buscar: t, activo: true, pagina: 1, tamanio: 8 }).pipe(map((r) => r.items)),
  );
  // Solo productos físicos: los servicios no se compran ni tienen stock.
  readonly productosEncontrados = busquedaEnVivo<Producto>(this.buscarProducto, (t) =>
    this.productos
      .listar({ buscar: t, activo: true, tipoProducto: 'FISICO', pagina: 1, tamanio: 8 })
      .pipe(map((r) => r.items)),
  );

  readonly detalle = computed(() =>
    this.lineas().map((l) => {
      const precio = Number(l.precio);
      const subTotal = Math.round(l.cantidad * (precio || 0) * 100) / 100;
      let error: string | null = null;
      if (!Number.isInteger(l.cantidad) || l.cantidad < 1) error = 'Cantidad inválida';
      else if (!(precio > 0)) error = 'Ingrese el precio de compra';
      return { ...l, subTotal, error, afectoIgv: l.producto.afectoIgv };
    }),
  );

  readonly montos = computed(() => calcularMontos(this.detalle(), this.porcentajeIgv()));

  readonly errorProveedor = computed(() =>
    this.tipo() === 'F' && !this.proveedor() ? 'Una compra con factura requiere proveedor.' : null,
  );

  readonly puedeRegistrar = computed(
    () =>
      this.lineas().length > 0 &&
      this.detalle().every((l) => !l.error) &&
      !this.errorProveedor() &&
      !!this.formaPagoId() &&
      !this.guardando(),
  );

  sinTexto = (): string => '';

  elegirProveedor(e: MatAutocompleteSelectedEvent): void {
    this.proveedor.set(e.option.value as Proveedor);
    this.buscarProveedor.setValue('');
  }

  nuevoProveedor(): void {
    const texto = typeof this.buscarProveedor.value === 'string' ? this.buscarProveedor.value.trim() : '';
    this.dialog
      .open(ProveedorDialogo, { width: '460px', data: { ruc: /^\d+$/.test(texto) ? texto : '' } })
      .afterClosed()
      .subscribe((p?: Proveedor) => {
        if (p) {
          this.proveedor.set(p);
          this.buscarProveedor.setValue('');
        }
      });
  }

  elegirProducto(e: MatAutocompleteSelectedEvent): void {
    const p = e.option.value as Producto;
    this.buscarProducto.setValue('');
    const i = this.lineas().findIndex((l) => l.producto.idProducto === p.idProducto);
    if (i >= 0) {
      this.actualizar(i, { cantidad: this.lineas()[i].cantidad + 1 });
    } else {
      this.lineas.update((ls) => [...ls, { producto: p, cantidad: 1, precio: p.precioCompra }]);
    }
  }

  /** Producto que aún no existe: se crea con stock 0 y se agrega a la compra. */
  nuevoProducto(): void {
    this.dialog
      .open(ProductoRapidoDialogo, { width: '600px' })
      .afterClosed()
      .subscribe((p?: Producto) => {
        if (p) this.lineas.update((ls) => [...ls, { producto: p, cantidad: 1, precio: null }]);
      });
  }

  actualizar(i: number, cambio: Partial<Pick<Linea, 'cantidad' | 'precio'>>): void {
    this.lineas.update((ls) => ls.map((l, j) => (j === i ? { ...l, ...cambio } : l)));
  }

  quitar(i: number): void {
    this.lineas.update((ls) => ls.filter((_, j) => j !== i));
  }

  async registrar(): Promise<void> {
    if (!this.puedeRegistrar()) return;
    const total = this.montos().total.toFixed(2);
    if (!(await this.confirmacion.preguntar({
      titulo: 'Registrar compra',
      mensaje: `¿Registrar la compra por S/ ${total}? El stock de los productos aumentará.`,
      textoConfirmar: 'Registrar',
    }))) {
      return;
    }
    this.guardando.set(true);
    this.compras
      .registrar({
        tipoComprobante: this.tipo(),
        idProveedor: this.proveedor()?.idProveedor ?? null,
        idFormaPago: this.formaPago.value!,
        nroDocumentoProveedor: this.nroDocumento.value.trim() || null,
        items: this.lineas().map((l) => ({
          idProducto: l.producto.idProducto,
          cantidad: l.cantidad,
          precioUnitario: Number(l.precio),
        })),
      })
      .subscribe({
        next: (c) => {
          this.notificacion.exito(`Compra ${c.codigo} registrada. Stock actualizado.`);
          this.router.navigate(['/compras', c.idCompra]);
        },
        error: () => this.guardando.set(false),
      });
  }

  limpiar(): void {
    this.lineas.set([]);
    this.proveedor.set(null);
    this.nroDocumento.setValue('');
    this.tipo.set('B');
  }
}
