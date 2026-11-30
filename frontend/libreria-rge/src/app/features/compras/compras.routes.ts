import { Routes } from '@angular/router';
import { CompraDetalle } from './compra-detalle';
import { ComprasLista } from './compras-lista';
import { NuevaCompra } from './nueva-compra';

export default [
  { path: '', component: ComprasLista },
  { path: 'nueva', component: NuevaCompra, title: 'Nueva compra · Librería RGE' },
  { path: ':id', component: CompraDetalle, title: 'Detalle de compra · Librería RGE' },
] satisfies Routes;
