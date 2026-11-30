import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-acceso-denegado',
  imports: [MatIconModule, MatButtonModule, RouterLink],
  template: `
    <div class="pagina centro">
      <mat-icon class="icono">block</mat-icon>
      <h1 class="titulo-pagina">Acceso denegado</h1>
      <p>Su rol no tiene permiso para ingresar a este módulo.</p>
      <a mat-flat-button routerLink="/">Volver al inicio</a>
    </div>
  `,
  styles: `
    .centro { display: flex; flex-direction: column; align-items: center; text-align: center; padding-top: 64px; }
    .icono { font-size: 56px; width: 56px; height: 56px; color: var(--mat-sys-error); }
  `,
})
export class AccesoDenegado {}
