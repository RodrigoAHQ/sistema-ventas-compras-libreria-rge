import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ROLES } from '../../core/models/comun.models';
import { NOMBRE_COMPROBANTE, VentaDetalle as Venta } from '../../core/models/venta.models';
import { ConfiguracionService, VentaService } from '../../core/services/venta.service';
import { AnularDialogo } from '../../shared/anular-dialogo';
import { NotificacionService } from '../../shared/notificacion.service';

/** Detalle de la venta con vista de impresión del comprobante y anulación (solo admin). */
@Component({
  selector: 'app-venta-detalle',
  imports: [RouterLink, CurrencyPipe, DatePipe, MatButtonModule, MatIconModule, MatProgressBarModule],
  templateUrl: './venta-detalle.html',
  styleUrl: './venta-detalle.scss',
})
export class VentaDetalle {
  private readonly ventas = inject(VentaService);
  private readonly dialog = inject(MatDialog);
  private readonly notificacion = inject(NotificacionService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();
  readonly esAdmin = inject(AuthService).tieneRol(ROLES.admin);
  readonly empresa = toSignal(inject(ConfiguracionService).obtener());
  readonly nombreComprobante = NOMBRE_COMPROBANTE;
  readonly venta = signal<Venta | null>(null);

  constructor() {
    // Recarga cuando cambia el :id (Angular reutiliza el componente al ir de un detalle a otro).
    effect(() => {
      this.id();
      untracked(() => this.cargar());
    });
  }

  cargar(): void {
    this.ventas.obtener(Number(this.id())).subscribe({
      next: (v) => this.venta.set(v),
      error: () => this.router.navigate(['/ventas']),
    });
  }

  imprimir(): void {
    window.print();
  }

  anular(): void {
    const v = this.venta();
    if (!v) return;
    this.dialog
      .open(AnularDialogo, { data: { codigo: v.codigo }, width: '460px' })
      .afterClosed()
      .subscribe((motivo?: string) => {
        if (!motivo) return;
        this.ventas.anular(v.idVenta, motivo).subscribe(() => {
          this.notificacion.exito(`Venta ${v.codigo} anulada. El stock fue devuelto.`);
          this.cargar();
        });
      });
  }
}
