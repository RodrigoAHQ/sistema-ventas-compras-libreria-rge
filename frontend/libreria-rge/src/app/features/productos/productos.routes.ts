import { Routes } from '@angular/router';
import { ROLES } from '../../core/models/comun.models';
import { ProductoForm } from './producto-form';
import { ProductosLista } from './productos-lista';

export default [
  { path: '', component: ProductosLista },
  // Alta y edición: solo Administrador (rolGuard lee data.roles)
  { path: 'nuevo', component: ProductoForm, data: { roles: [ROLES.admin] }, title: 'Nuevo producto · Librería RGE' },
  { path: ':id/editar', component: ProductoForm, data: { roles: [ROLES.admin] }, title: 'Editar producto · Librería RGE' },
] satisfies Routes;
