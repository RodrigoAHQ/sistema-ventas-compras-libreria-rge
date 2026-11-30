import { Routes } from '@angular/router';
import { NuevaVenta } from './nueva-venta';
import { VentaDetalle } from './venta-detalle';
import { VentasLista } from './ventas-lista';

export default [
  { path: '', component: VentasLista },
  { path: 'nueva', component: NuevaVenta, title: 'Nueva venta · Librería RGE' },
  { path: ':id', component: VentaDetalle, title: 'Detalle de venta · Librería RGE' },
] satisfies Routes;
