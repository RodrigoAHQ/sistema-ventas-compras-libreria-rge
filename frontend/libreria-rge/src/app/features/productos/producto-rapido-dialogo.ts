import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { map, switchMap } from 'rxjs';
import { Producto } from '../../core/models/producto.models';
import { CatalogoService } from '../../core/services/catalogo.service';
import { ProductoService } from '../../core/services/producto.service';
import { NotificacionService } from '../../shared/notificacion.service';

/**
 * Alta rápida de un producto físico desde "Nueva compra" (Administrador y Compras).
 * Se crea con stock 0: el stock lo suma la compra. Los datos opcionales (código de barras,
 * subcategoría, atributos, ubicación) se completan luego en Productos.
 * Devuelve el producto creado, listo para agregarlo a la compra.
 */
@Component({
  selector: 'app-producto-rapido-dialogo',
  imports: [
    ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule,
    MatCheckboxModule,
  ],
  template: `
    <h2 mat-dialog-title>Nuevo producto</h2>
    <form [formGroup]="form" (ngSubmit)="guardar()">
      <mat-dialog-content class="rejilla">
        <mat-form-field>
          <mat-label>Código (SKU)</mat-label>
          <input matInput formControlName="codigo" maxlength="20" class="mayusculas" />
          <mat-error>Obligatorio, hasta 20 caracteres.</mat-error>
        </mat-form-field>
        <mat-form-field class="ancho-total">
          <mat-label>Nombre</mat-label>
          <input matInput formControlName="nombre" maxlength="100" />
          <mat-error>Obligatorio, entre 3 y 100 caracteres.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Categoría</mat-label>
          <mat-select formControlName="idCategoria">
            @for (c of categorias(); track c.idCategoria) {
              <mat-option [value]="c.idCategoria">{{ c.nombre }}</mat-option>
            }
          </mat-select>
          <mat-error>Seleccione la categoría.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Marca</mat-label>
          <mat-select formControlName="idMarca">
            @for (m of marcas(); track m.idMarca) {
              <mat-option [value]="m.idMarca">{{ m.nombre }}</mat-option>
            }
          </mat-select>
          <mat-error>Seleccione la marca.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Unidad de medida</mat-label>
          <mat-select formControlName="idUnidad">
            @for (u of unidades(); track u.idUnidad) {
              <mat-option [value]="u.idUnidad">{{ u.nombre }} ({{ u.abreviatura }})</mat-option>
            }
          </mat-select>
          <mat-error>Seleccione la unidad.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Precio de venta (incluye IGV)</mat-label>
          <span matTextPrefix>S/&nbsp;</span>
          <input matInput type="number" formControlName="precioVenta" min="0.01" step="0.01" />
          <mat-error>Obligatorio y mayor a 0.</mat-error>
        </mat-form-field>
        <mat-form-field>
          <mat-label>Stock mínimo (alerta)</mat-label>
          <input matInput type="number" formControlName="stockMinimo" min="0" step="1" />
          <mat-error>No puede ser negativo.</mat-error>
        </mat-form-field>
        <mat-checkbox formControlName="afectoIgv">Afecto a IGV</mat-checkbox>
        <p class="secundario ancho-total">
          Se registra con stock 0; la compra sumará la cantidad. El precio de compra se indica en la línea de la compra.
        </p>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="guardando()">Crear y agregar</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .rejilla { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 16px; padding-top: 8px; max-width: 560px; }
    .ancho-total { grid-column: 1 / -1; }
    .mayusculas { text-transform: uppercase; }
    p { margin: 0; }
    @media (max-width: 600px) { .rejilla { grid-template-columns: 1fr; } }
  `,
})
export class ProductoRapidoDialogo {
  private readonly productos = inject(ProductoService);
  private readonly catalogos = inject(CatalogoService);
  private readonly notificacion = inject(NotificacionService);
  private readonly ref = inject(MatDialogRef<ProductoRapidoDialogo, Producto>);

  readonly guardando = signal(false);
  readonly categorias = toSignal(this.catalogos.categorias(), { initialValue: [] });
  readonly marcas = toSignal(this.catalogos.marcas(), { initialValue: [] });
  readonly unidades = toSignal(this.catalogos.unidades(), { initialValue: [] });

  readonly form = inject(NonNullableFormBuilder).group({
    codigo: ['', [Validators.required, Validators.maxLength(20)]],
    nombre: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100)]],
    idCategoria: new FormControl<number | null>(null, Validators.required),
    idMarca: new FormControl<number | null>(null, Validators.required),
    idUnidad: new FormControl<number | null>(null, Validators.required),
    precioVenta: new FormControl<number | null>(null, [Validators.required, Validators.min(0.01)]),
    stockMinimo: [0, [Validators.required, Validators.min(0)]],
    afectoIgv: [true],
  });

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const codigo = v.codigo.trim().toUpperCase();
    this.guardando.set(true);
    this.productos
      .crear({
        codigo,
        codigoBarras: null,
        nombre: v.nombre.trim(),
        descripcion: null,
        precioCompra: null,
        precioVenta: v.precioVenta!,
        stock: 0,
        stockMinimo: v.stockMinimo,
        fechaVencimiento: null,
        tipoProducto: 'FISICO',
        afectoIgv: v.afectoIgv,
        ubicacion: null,
        imagenUrl: null,
        idCategoria: v.idCategoria!,
        idSubcategoria: null,
        idMarca: v.idMarca!,
        idUnidad: v.idUnidad!,
        atributos: [],
      })
      .pipe(
        // Se lee del listado para tener el producto con el mismo formato que el buscador.
        switchMap(({ idProducto }) =>
          this.productos
            .listar({ buscar: codigo, pagina: 1, tamanio: 5 })
            .pipe(map((r) => r.items.find((p) => p.idProducto === idProducto)!)),
        ),
      )
      .subscribe({
        next: (p) => {
          this.notificacion.exito(`Producto ${p.codigo} creado y agregado a la compra.`);
          this.ref.close(p);
        },
        error: () => this.guardando.set(false),
      });
  }
}
