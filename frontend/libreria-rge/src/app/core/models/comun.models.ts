export type Rol = 'Administrador' | 'Vendedor' | 'Compras';

export const ROLES = {
  admin: 'Administrador',
  vendedor: 'Vendedor',
  compras: 'Compras',
} as const satisfies Record<string, Rol>;

/** Respuesta paginada de la API: { items, total, pagina, tamanio }. */
export interface PagedResult<T> {
  items: T[];
  total: number;
  pagina: number;
  tamanio: number;
}

/** Error estándar de la API (ProblemDetails). */
export interface ProblemDetails {
  title?: string;
  status?: number;
  errors?: Record<string, string[]>;
}
