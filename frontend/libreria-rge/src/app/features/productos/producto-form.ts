import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl, FormArray, FormControl, FormGroup, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatRadioModule } from '@angular/material/radio';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, RouterLink } from '@angular/router';
import { Observable, of, switchMap } from 'rxjs';
import { Subcategoria } from '../../core/models/catalogo.models';
import { Atributo, ProductoGuardar, TipoProducto } from '../../core/models/producto.models';
import { CatalogoService } from '../../core/services/catalogo.service';
import { ProductoService } from '../../core/services/producto.service';
import { NotificacionService } from '../../shared/notificacion.service';

type AtributoForm = FormGroup<{ clave: FormControl<string>; valor: FormControl<string> }>;

/** Atributos que se pueden agregar con un clic (libros y útiles). */
const ATRIBUTOS_SUGERIDOS = ['Autor', 'Editorial', 'ISBN', 'Edición', 'Color', 'Tamaño', 'Material'];

const precioCompraValido = (g: AbstractControl): ValidationErrors | null => {
  const compra = g.get('precioCompra')?.value as number | null;
  const venta = g.get('precioVenta')?.value as number | null;
  return compra != null && venta != null && compra > venta ? { compraMayor: true } : null;
};

/** Alta y edición de productos (solo Administrador). */
@Component({
  selector: 'app-producto-form',
  imports: [
    ReactiveFormsModule, RouterLink, MatCardModule, MatFormFieldModule, MatInputModule, MatSelectModule,
    MatRadioModule, MatCheckboxModule, MatButtonModule, MatIconModule, MatProgressBarModule, MatTooltipModule,
  ],
  templateUrl: './producto-form.html',
  styleUrl: './producto-form.scss',
})
export class ProductoForm implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly productos = inject(ProductoService);
  private readonly catalogos = inject(CatalogoService);
  private readonly notificacion = inject(NotificacionService);
  private readonly router = inject(Router);

  /** Parámetro :id de la ruta (solo al editar). */
  readonly id = input<string>();
  readonly esEdicion = computed(() => !!this.id());

  readonly cargando = signal(false);
  readonly guardando = signal(false);
  readonly sugeridos = ATRIBUTOS_SUGERIDOS;

  // Al editar se listan también los inactivos para no perder la selección actual.
  readonly categorias = toSignal(this.catalogos.categorias(false), { initialValue: [] });
  readonly marcas = toSignal(this.catalogos.marcas(false), { initialValue: [] });
  readonly unidades = toSignal(this.catalogos.unidades(false), { initialValue: [] });

  readonly form = this.fb.group(
    {
      codigo: ['', [Validators.required, Validators.maxLength(20)]],
      codigoBarras: ['', Validators.maxLength(30)],
      nombre: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100)]],
      descripcion: ['', Validators.maxLength(250)],
      tipoProducto: ['FISICO' as TipoProducto],
      idCategoria: new FormControl<number | null>(null, Validators.required),
      idSubcategoria: new FormControl<number | null>(null),
      idMarca: new FormControl<number | null>(null, Validators.required),
      idUnidad: new FormControl<number | null>(null, Validators.required),
      precioCompra: new FormControl<number | null>(null, Validators.min(0.01)),
      precioVenta: new FormControl<number | null>(null, [Validators.required, Validators.min(0.01)]),
      stock: [0, [Validators.required, Validators.min(0)]],
      stockMinimo: [0, [Validators.required, Validators.min(0)]],
      fechaVencimiento: [''],
      afectoIgv: [true],
      ubicacion: ['', Validators.maxLength(50)],
      imagenUrl: ['', Validators.maxLength(300)],
      atributos: this.fb.array<AtributoForm>([]),
    },
    { validators: precioCompraValido },
  );

  readonly subcategorias = toSignal(
    this.form.controls.idCategoria.valueChanges.pipe(
      switchMap((id) => (id ? this.catalogos.subcategorias(id, false) : of([] as Subcategoria[]))),
    ),
    { initialValue: [] },
  );

  get atributos(): FormArray<AtributoForm> {
    return this.form.controls.atributos;
  }

  constructor() {
    // Al cambiar de categoría, la subcategoría anterior deja de ser válida.
    this.form.controls.idCategoria.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.form.controls.idSubcategoria.setValue(null));

    // Los servicios no controlan stock.
    this.form.controls.tipoProducto.valueChanges.pipe(takeUntilDestroyed()).subscribe((tipo) => {
      const { stock, stockMinimo } = this.form.controls;
      if (tipo === 'SERVICIO') {
        stock.setValue(0);
        stockMinimo.setValue(0);
        stock.disable();
        stockMinimo.disable();
      } else {
        stock.enable();
        stockMinimo.enable();
      }
    });
  }

  ngOnInit(): void {
    const id = Number(this.id());
    if (!id) return;
    this.cargando.set(true);
    this.productos.obtener(id).subscribe({
      next: (p) => {
        p.atributos.forEach((a) => this.atributos.push(this.nuevoAtributo(a)));
        this.form.patchValue({
          ...p,
          codigoBarras: p.codigoBarras ?? '',
          descripcion: p.descripcion ?? '',
          fechaVencimiento: p.fechaVencimiento ?? '',
          ubicacion: p.ubicacion ?? '',
          imagenUrl: p.imagenUrl ?? '',
          atributos: undefined,
        });
        // patchValue de idCategoria limpia la subcategoría: se repone después.
        this.form.controls.idSubcategoria.setValue(p.idSubcategoria);
        this.cargando.set(false);
      },
      error: () => this.router.navigate(['/productos']),
    });
  }

  nuevoAtributo(a: Atributo = { clave: '', valor: '' }): AtributoForm {
    return this.fb.group({
      clave: [a.clave, [Validators.required, Validators.maxLength(40)]],
      valor: [a.valor, [Validators.required, Validators.maxLength(150)]],
    });
  }

  agregarAtributo(clave = ''): void {
    const existe = this.atributos.controls.some((c) => c.value.clave?.toLowerCase() === clave.toLowerCase());
    if (clave && existe) return;
    this.atributos.push(this.nuevoAtributo({ clave, valor: '' }));
  }

  quitarAtributo(i: number): void {
    this.atributos.removeAt(i);
  }

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.notificacion.error('Revise los campos marcados en rojo.');
      return;
    }
    const v = this.form.getRawValue();
    const texto = (s: string) => s.trim() || null;
    const datos: ProductoGuardar = {
      codigo: v.codigo.trim().toUpperCase(),
      codigoBarras: texto(v.codigoBarras),
      nombre: v.nombre.trim(),
      descripcion: texto(v.descripcion),
      precioCompra: v.precioCompra,
      precioVenta: v.precioVenta!,
      stock: v.stock,
      stockMinimo: v.stockMinimo,
      fechaVencimiento: v.fechaVencimiento || null,
      tipoProducto: v.tipoProducto,
      afectoIgv: v.afectoIgv,
      ubicacion: texto(v.ubicacion),
      imagenUrl: texto(v.imagenUrl),
      idCategoria: v.idCategoria!,
      idSubcategoria: v.idSubcategoria,
      idMarca: v.idMarca!,
      idUnidad: v.idUnidad!,
      atributos: v.atributos.map((a) => ({ clave: a.clave.trim(), valor: a.valor.trim() })),
    };

    this.guardando.set(true);
    const id = Number(this.id());
    const peticion: Observable<unknown> = id ? this.productos.editar(id, datos) : this.productos.crear(datos);
    peticion.subscribe({
      next: () => {
        this.notificacion.exito(id ? 'Producto actualizado.' : 'Producto registrado.');
        this.router.navigate(['/productos']);
      },
      error: () => this.guardando.set(false),
    });
  }
}
