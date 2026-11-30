import { Rol, ROLES } from './models/comun.models';

export interface ItemMenu {
  etiqueta: string;
  icono: string;
  ruta: string;
  roles: Rol[];
  exacto?: boolean;
}

export interface GrupoMenu {
  titulo: string;
  items: ItemMenu[];
}

const { admin, vendedor, compras } = ROLES;
const todos: Rol[] = [admin, vendedor, compras];

/** Menú lateral. Cada usuario ve solo los ítems de su rol. */
export const MENU: GrupoMenu[] = [
  {
    titulo: 'General',
    items: [{ etiqueta: 'Inicio', icono: 'home', ruta: '/', roles: todos, exacto: true }],
  },
  {
    titulo: 'Ventas',
    items: [
      { etiqueta: 'Nueva venta', icono: 'point_of_sale', ruta: '/ventas/nueva', roles: [admin, vendedor] },
      { etiqueta: 'Historial de ventas', icono: 'receipt_long', ruta: '/ventas', roles: [admin, vendedor], exacto: true },
      { etiqueta: 'Clientes', icono: 'people', ruta: '/clientes', roles: [admin, vendedor] },
    ],
  },
  {
    titulo: 'Compras',
    items: [
      { etiqueta: 'Nueva compra', icono: 'add_shopping_cart', ruta: '/compras/nueva', roles: [admin, compras] },
      { etiqueta: 'Historial de compras', icono: 'inventory', ruta: '/compras', roles: [admin, compras], exacto: true },
      { etiqueta: 'Proveedores', icono: 'local_shipping', ruta: '/proveedores', roles: [admin, compras] },
    ],
  },
  {
    titulo: 'Inventario',
    items: [
      { etiqueta: 'Productos', icono: 'inventory_2', ruta: '/productos', roles: todos },
      { etiqueta: 'Catálogos', icono: 'category', ruta: '/catalogos', roles: [admin] },
    ],
  },
  {
    titulo: 'Administración',
    items: [
      { etiqueta: 'Usuarios', icono: 'manage_accounts', ruta: '/usuarios', roles: [admin] },
      { etiqueta: 'Series y correlativos', icono: 'tag', ruta: '/series', roles: [admin] },
      { etiqueta: 'Configuración', icono: 'settings', ruta: '/configuracion', roles: [admin] },
    ],
  },
];

export function menuParaRol(rol: Rol | null): GrupoMenu[] {
  if (!rol) return [];
  return MENU.map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(rol)) })).filter(
    (g) => g.items.length > 0,
  );
}
