import { Component, computed, inject } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { menuParaRol } from '../../core/menu';

/** Página de inicio: accesos directos a los módulos permitidos para el rol. */
@Component({
  selector: 'app-inicio',
  imports: [MatCardModule, MatIconModule, RouterLink],
  template: `
    <div class="pagina">
      <h1 class="titulo-pagina">Bienvenido, {{ usuario()?.nombreCompleto || usuario()?.nombreUsuario }}</h1>
      <p class="subtitulo">Rol: {{ usuario()?.rol }}</p>
      <div class="accesos">
        @for (item of accesos(); track item.ruta) {
          <a [routerLink]="item.ruta" class="acceso">
            <mat-icon>{{ item.icono }}</mat-icon>
            <span>{{ item.etiqueta }}</span>
          </a>
        }
      </div>
    </div>
  `,
  styles: `
    .subtitulo { margin: -8px 0 24px; color: var(--mat-sys-on-surface-variant); }
    .accesos { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 16px; }
    .acceso {
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px;
      min-height: 110px; padding: 16px; border-radius: 12px; text-align: center; text-decoration: none;
      color: var(--mat-sys-on-surface); background: var(--mat-sys-surface);
      border: 1px solid var(--mat-sys-outline-variant);
      transition: border-color .15s, background .15s;
    }
    .acceso:hover { border-color: var(--mat-sys-primary); background: var(--mat-sys-surface-container); }
    .acceso mat-icon { font-size: 32px; width: 32px; height: 32px; color: var(--mat-sys-primary); }
  `,
})
export class Inicio {
  private readonly auth = inject(AuthService);
  readonly usuario = this.auth.usuario;
  readonly accesos = computed(() =>
    menuParaRol(this.auth.rol()).flatMap((g) => g.items).filter((i) => i.ruta !== '/'),
  );
}
