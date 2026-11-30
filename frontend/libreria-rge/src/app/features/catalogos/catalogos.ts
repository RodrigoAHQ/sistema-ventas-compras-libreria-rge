import { Component } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { CatalogoTabla } from './catalogo-tabla';
import { CATALOGOS } from './catalogos.def';

/** Mantenimiento de catálogos (solo Administrador): una pestaña por catálogo. */
@Component({
  selector: 'app-catalogos',
  imports: [MatTabsModule, CatalogoTabla],
  template: `
    <div class="pagina">
      <h1 class="titulo-pagina">Catálogos</h1>
      <mat-tab-group animationDuration="0ms" mat-stretch-tabs="false">
        @for (def of catalogos; track def.recurso) {
          <mat-tab [label]="def.titulo">
            <ng-template matTabContent>
              <div class="contenido-tab">
                <app-catalogo-tabla [def]="def" />
              </div>
            </ng-template>
          </mat-tab>
        }
      </mat-tab-group>
    </div>
  `,
  styles: `.contenido-tab { padding-top: 16px; }`,
})
export class Catalogos {
  readonly catalogos = CATALOGOS;
}
