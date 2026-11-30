import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { CompraDetalle as Compra } from '../../core/models/compra.models';
import { ROLES } from '../../core/models/comun.models';
import { NOMBRE_COMPROBANTE } from '../../core/models/venta.models';
import { CompraService } from '../../core/services/compra.service';
import { AnularDialogo } from '../../shared/anular-dialogo';
import { NotificacionService } from '../../shared/notificacion.service';

/** Detalle de una compra con impresión y anulación (solo admin). */
@Component({
  selector: 'app-compra-detalle',
  imports: [RouterLink, CurrencyPipe, DatePipe, MatButtonModule, MatIconModule, MatProgressBarModule],
  templateUrl: './compra-detalle.html',
  styleUrl: '../ventas/venta-detalle.scss',
})
export class CompraDetalle {
  private readonly compras = inject(CompraService);
  private readonly dialog = inject(MatDialog);
  private readonly notificacion = inject(NotificacionService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();
  readonly esAdmin = inject(AuthService).tieneRol(ROLES.admin);
  readonly nombreComprobante = NOMBRE_COMPROBANTE;
  readonly compra = signal<Compra | null>(null);

  constructor() {
    // Recarga cuando cambia el :id (Angular reutiliza el componente al ir de un detalle a otro).
    effect(() => {
      this.id();
      untracked(() => this.cargar());
    });
  }

  cargar(): void {
    this.compras.obtener(Number(this.id())).subscribe({
      next: (c) => this.compra.set(c),
      error: () => this.router.navigate(['/compras']),
    });
  }

  imprimir(): void {
    window.print();
  }

  anular(): void {
    const c = this.compra();
    if (!c) return;
    this.dialog
      .open(AnularDialogo, { data: { codigo: c.codigo }, width: '460px' })
      .afterClosed()
      .subscribe((motivo?: string) => {
        if (!motivo) return;
        // Si lo comprado ya se vendió, la API rechaza la anulación y se muestra el motivo.
        this.compras.anular(c.idCompra, motivo).subscribe(() => {
          this.notificacion.exito(`Compra ${c.codigo} anulada. El stock fue descontado.`);
          this.cargar();
        });
      });
  }
}
