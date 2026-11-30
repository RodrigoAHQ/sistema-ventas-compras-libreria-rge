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
import { Producto } from '../../core/models/producto.models';
import { calcularMontos, Cliente, NOMBRE_COMPROBANTE, TipoComprobante } from '../../core/models/venta.models';
import { CatalogoService } from '../../core/services/catalogo.service';
import { ProductoService } from '../../core/services/producto.service';
import { ClienteService, ConfiguracionService, VentaService } from '../../core/services/venta.service';
import { busquedaEnVivo } from '../../shared/busqueda';
import { ConfirmacionService } from '../../shared/confirmacion';
import { NotificacionService } from '../../shared/notificacion.service';
import { ClienteDialogo } from '../clientes/cliente-dialogo';

interface Linea {
  producto: Producto;
  cantidad: number;
}

const busqueda = busquedaEnVivo;

@Component({
  selector: 'app-nueva-venta',
  imports: [
    ReactiveFormsModule, FormsModule, CurrencyPipe, MatCardModule, MatButtonToggleModule, MatAutocompleteModule,
    MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule, MatIconModule, MatTooltipModule,
  ],
  templateUrl: './nueva-venta.html',
  styleUrl: './nueva-venta.scss',
})
export class NuevaVenta {
  private readonly ventas = inject(VentaService);
  private readonly clientes = inject(ClienteService);
  private readonly productos = inject(ProductoService);
  private readonly dialog = inject(MatDialog);
  private readonly confirmacion = inject(ConfirmacionService);
  private readonly notificacion = inject(NotificacionService);
  private readonly router = inject(Router);

  readonly nombreComprobante = NOMBRE_COMPROBANTE;
  readonly tipo = signal<TipoComprobante>('B');
  readonly cliente = signal<Cliente | null>(null);
  readonly lineas = signal<Linea[]>([]);
  readonly guardando = signal(false);

  readonly formaPago = new FormControl<number | null>(null);
  readonly buscarCliente = new FormControl<string | Cliente>('', { nonNullable: true });
  readonly buscarProducto = new FormControl<string | Producto>('', { nonNullable: true });

  readonly formasPago = toSignal(inject(CatalogoService).formasPago(), { initialValue: [] });
  readonly config = toSignal(inject(ConfiguracionService).obtener());
  readonly porcentajeIgv = computed(() => this.config()?.igv ?? 18);

  readonly clientesEncontrados = busqueda<Cliente>(this.buscarCliente, (t) =>
    this.clientes.listar({ buscar: t, activo: true, pagina: 1, tamanio: 8 }).pipe(map((r) => r.items)),
  );
  readonly productosEncontrados = busqueda<Producto>(this.buscarProducto, (t) =>
    this.productos.listar({ buscar: t, activo: true, pagina: 1, tamanio: 8 }).pipe(map((r) => r.items)),
  );

  /** Líneas con subtotal y validación de stock en vivo. */
  readonly detalle = computed(() =>
    this.lineas().map((l) => {
      const subTotal = Math.round(l.cantidad * l.producto.precioVenta * 100) / 100;
      const controlaStock = l.producto.tipoProducto === 'FISICO';
      let error: string | null = null;
      if (!Number.isInteger(l.cantidad) || l.cantidad < 1) error = 'Cantidad inválida';
      else if (controlaStock && l.cantidad > l.producto.stock) error = `Stock disponible: ${l.producto.stock}`;
      return { ...l, subTotal, error, afectoIgv: l.producto.afectoIgv };
    }),
  );

  readonly montos = computed(() => calcularMontos(this.detalle(), this.porcentajeIgv()));

  /** La factura exige cliente con RUC y dirección. */
  readonly errorCliente = computed(() => {
    if (this.tipo() !== 'F') return null;
    const c = this.cliente();
    if (!c) return 'La factura requiere un cliente con RUC.';
    if (c.tipoDocumento !== 'RUC') return 'Para factura el cliente debe tener RUC.';
    if (!c.direccion) return 'El cliente no tiene dirección registrada (obligatoria en la factura).';
    return null;
  });

  readonly formaPagoId = toSignal(this.formaPago.valueChanges, { initialValue: null });
  readonly puedeEmitir = computed(
    () =>
      this.lineas().length > 0 &&
      this.detalle().every((l) => !l.error) &&
      !this.errorCliente() &&
      !!this.formaPagoId() &&
      !this.guardando(),
  );

  // ---------------- Cliente ----------------
  sinTexto = (): string => '';

  elegirCliente(e: MatAutocompleteSelectedEvent): void {
    this.cliente.set(e.option.value as Cliente);
    this.buscarCliente.setValue('');
  }

  nuevoCliente(): void {
    const texto = typeof this.buscarCliente.value === 'string' ? this.buscarCliente.value.trim() : '';
    const esNumero = /^\d+$/.test(texto);
    this.dialog
      .open(ClienteDialogo, {
        width: '460px',
        data: {
          tipoDocumento: this.tipo() === 'F' || texto.length === 11 ? 'RUC' : 'DNI',
          numeroDocumento: esNumero ? texto : '',
        },
      })
      .afterClosed()
      .subscribe((c?: Cliente) => {
        if (c) {
          this.cliente.set(c);
          this.buscarCliente.setValue('');
        }
      });
  }

  // ---------------- Productos ----------------
  elegirProducto(e: MatAutocompleteSelectedEvent): void {
    const p = e.option.value as Producto;
    this.buscarProducto.setValue('');
    if (p.tipoProducto === 'FISICO' && p.stock < 1) {
      this.notificacion.error(`"${p.nombre}" no tiene stock disponible.`);
      return;
    }
    const existente = this.lineas().findIndex((l) => l.producto.idProducto === p.idProducto);
    if (existente >= 0) {
      this.cambiarCantidad(existente, this.lineas()[existente].cantidad + 1);
    } else {
      this.lineas.update((ls) => [...ls, { producto: p, cantidad: 1 }]);
    }
  }

  cambiarCantidad(i: number, cantidad: number): void {
    this.lineas.update((ls) => ls.map((l, j) => (j === i ? { ...l, cantidad: Number(cantidad) } : l)));
  }

  quitar(i: number): void {
    this.lineas.update((ls) => ls.filter((_, j) => j !== i));
  }

  // ---------------- Emitir ----------------
  async emitir(): Promise<void> {
    if (!this.puedeEmitir()) return;
    const tipo = this.nombreComprobante[this.tipo()];
    const total = this.montos().total.toFixed(2);
    if (!(await this.confirmacion.preguntar({ titulo: `Emitir ${tipo}`, mensaje: `¿Emitir ${tipo.toLowerCase()} por S/ ${total}?`, textoConfirmar: 'Emitir' }))) {
      return;
    }
    this.guardando.set(true);
    this.ventas
      .registrar({
        tipoComprobante: this.tipo(),
        idCliente: this.cliente()?.idCliente ?? null,
        idFormaPago: this.formaPago.value!,
        items: this.lineas().map((l) => ({ idProducto: l.producto.idProducto, cantidad: l.cantidad })),
      })
      .subscribe({
        next: (v) => {
          this.notificacion.exito(`${tipo} ${v.codigo} emitida correctamente.`);
          this.router.navigate(['/ventas', v.idVenta]);
        },
        error: () => this.guardando.set(false),
      });
  }

  limpiar(): void {
    this.lineas.set([]);
    this.cliente.set(null);
    this.tipo.set('B');
  }
}
