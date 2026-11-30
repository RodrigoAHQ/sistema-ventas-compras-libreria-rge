import { Routes } from '@angular/router';
import { authGuard, invitadoGuard, rolGuard } from './core/auth/guards';
import { ROLES } from './core/models/comun.models';
import { Shell } from './layout/shell';

const { admin, vendedor, compras } = ROLES;

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [invitadoGuard],
    title: 'Iniciar sesión · Librería RGE',
    loadComponent: () => import('./features/auth/login').then((m) => m.Login),
  },
  {
    path: '',
    component: Shell,
    canActivate: [authGuard],
    canActivateChild: [rolGuard],
    children: [
      {
        path: '',
        title: 'Inicio · Librería RGE',
        loadComponent: () => import('./features/inicio/inicio').then((m) => m.Inicio),
      },
      // Cada módulo se carga de forma diferida (lazy loading) y solo si el rol lo permite.
      {
        path: 'ventas',
        data: { roles: [admin, vendedor] },
        title: 'Ventas · Librería RGE',
        loadChildren: () => import('./features/ventas/ventas.routes'),
      },
      {
        path: 'clientes',
        data: { roles: [admin, vendedor] },
        title: 'Clientes · Librería RGE',
        loadChildren: () => import('./features/clientes/clientes.routes'),
      },
      {
        path: 'compras',
        data: { roles: [admin, compras] },
        title: 'Compras · Librería RGE',
        loadChildren: () => import('./features/compras/compras.routes'),
      },
      {
        path: 'proveedores',
        data: { roles: [admin, compras] },
        title: 'Proveedores · Librería RGE',
        loadChildren: () => import('./features/proveedores/proveedores.routes'),
      },
      {
        path: 'productos',
        title: 'Productos · Librería RGE',
        loadChildren: () => import('./features/productos/productos.routes'),
      },
      {
        path: 'catalogos',
        data: { roles: [admin] },
        title: 'Catálogos · Librería RGE',
        loadChildren: () => import('./features/catalogos/catalogos.routes'),
      },
      {
        path: 'usuarios',
        data: { roles: [admin] },
        title: 'Usuarios · Librería RGE',
        loadChildren: () => import('./features/usuarios/usuarios.routes'),
      },
      {
        path: 'series',
        data: { roles: [admin] },
        title: 'Series · Librería RGE',
        loadChildren: () => import('./features/series/series.routes'),
      },
      {
        path: 'configuracion',
        data: { roles: [admin] },
        title: 'Configuración · Librería RGE',
        loadChildren: () => import('./features/configuracion/configuracion.routes'),
      },
      {
        path: 'acceso-denegado',
        title: 'Acceso denegado · Librería RGE',
        loadComponent: () => import('./features/inicio/acceso-denegado').then((m) => m.AccesoDenegado),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
