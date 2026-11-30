import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { debounceTime } from 'rxjs';
import { CompraResumen } from '../../core/models/compra.models';
import { EstadoComprobante, NOMBRE_COMPROBANTE, TipoComprobante } from '../../core/models/venta.models';
import { CatalogoService } from '../../core/services/catalogo.service';
import { CompraService } from '../../core/services/compra.service';

/** Historial de compras con filtros (Administrador y Compras). */
@Component({
  selector: 'app-compras-lista',
  imports: [
    ReactiveFormsModule, RouterLink, CurrencyPipe, DatePipe, MatTableModule, MatPaginatorModule, MatFormFieldModule,
    MatInputModule, MatSelectModule, MatButtonModule, MatIconModule, MatProgressBarModule,
  ],
  templateUrl: './compras-lista.html',
})
export class ComprasLista implements OnInit {
  private readonly compras = inject(CompraService);
  private readonly router = inject(Router);

  readonly nombreComprobante = NOMBRE_COMPROBANTE;
  readonly formasPago = toSignal(inject(CatalogoService).formasPago(false), { initialValue: [] });
  readonly columnas = ['codigo', 'fecha', 'proveedor', 'documento', 'formaPago', 'total', 'estado', 'usuario'];

  readonly filtros = inject(NonNullableFormBuilder).group({
    desde: [''],
    hasta: [''],
    tipoComprobante: ['' as TipoComprobante | ''],
    codigo: [''],
    persona: [''],
    idFormaPago: new FormControl<number | null>(null),
    estado: ['' as EstadoComprobante | ''],
  });

  readonly items = signal<CompraResumen[]>([]);
  readonly total = signal(0);
  readonly pagina = signal(1);
  readonly tamanio = signal(10);
  readonly cargando = signal(false);

  constructor() {
    this.filtros.valueChanges.pipe(debounceTime(350), takeUntilDestroyed()).subscribe(() => {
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
    this.compras
      .listar({ ...f, codigo: f.codigo.trim(), persona: f.persona.trim(), pagina: this.pagina(), tamanio: this.tamanio() })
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

  ver(c: CompraResumen): void {
    this.router.navigate(['/compras', c.idCompra]);
  }

  limpiar(): void {
    this.filtros.reset();
  }
}
