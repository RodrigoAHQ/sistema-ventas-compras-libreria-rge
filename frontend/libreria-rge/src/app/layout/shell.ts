import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../core/auth/auth.service';
import { menuParaRol } from '../core/menu';
import { ConfirmacionService } from '../shared/confirmacion';
import { CambiarClaveDialogo } from './cambiar-clave-dialogo';

/** Estructura principal: barra superior + menú lateral según el rol + contenido. */
@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet, RouterLink, RouterLinkActive,
    MatToolbarModule, MatSidenavModule, MatListModule, MatIconModule, MatButtonModule, MatMenuModule,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly confirmacion = inject(ConfirmacionService);

  readonly usuario = this.auth.usuario;
  readonly menu = computed(() => menuParaRol(this.auth.rol()));

  /** En pantallas angostas el menú se superpone y se cierra al navegar. */
  readonly movil = toSignal(
    inject(BreakpointObserver).observe('(max-width: 959px)').pipe(map((r) => r.matches)),
    { initialValue: false },
  );

  cambiarClave(): void {
    this.dialog.open(CambiarClaveDialogo, { width: '420px' });
  }

  async salir(): Promise<void> {
    if (await this.confirmacion.preguntar({ titulo: 'Cerrar sesión', mensaje: '¿Desea cerrar la sesión?', textoConfirmar: 'Cerrar sesión' })) {
      this.auth.logout();
    }
  }
}
