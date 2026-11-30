export type TipoComprobante = 'B' | 'F';
export type EstadoComprobante = 'Emitido' | 'Anulado';

export const NOMBRE_COMPROBANTE: Record<string, string> = { B: 'Boleta', F: 'Factura' };

export interface Cliente {
  idCliente: number;
  tipoDocumento: 'DNI' | 'RUC';
  numeroDocumento: string;
  nombre: string;
  direccion: string | null;
  telefono: string | null;
  activo: boolean;
}

export type ClienteGuardar = Omit<Cliente, 'idCliente' | 'activo'>;

export interface VentaCrear {
  tipoComprobante: TipoComprobante;
  idCliente: number | null;
  idFormaPago: number;
  items: { idProducto: number; cantidad: number }[];
}

export interface VentaResumen {
  idVenta: number;
  codigo: string;
  tipoComprobante: TipoComprobante;
  fecha: string;
  cliente: string | null;
  documentoCliente: string | null;
  formaPago: string;
  total: number;
  estado: EstadoComprobante;
  usuario: string;
}

export interface LineaDetalle {
  idProducto: number;
  codigoProducto: string;
  producto: string;
  unidad: string;
  cantidad: number;
  precioUnitario: number;
  subTotal: number;
}

export interface VentaDetalle {
  idVenta: number;
  codigo: string;
  tipoComprobante: TipoComprobante;
  fecha: string;
  cliente: Cliente | null;
  formaPago: string;
  porcentajeIgv: number;
  subtotal: number;
  igv: number;
  total: number;
  estado: EstadoComprobante;
  motivoAnulacion: string | null;
  usuarioCreacion: string;
  usuarioAnulacion: string | null;
  fechaAnulacion: string | null;
  detalles: LineaDetalle[];
}

/** Filtros del historial (ventas y compras). */
export interface ComprobanteFiltros {
  desde?: string;
  hasta?: string;
  tipoComprobante?: TipoComprobante | '';
  codigo?: string;
  persona?: string;
  idFormaPago?: number | null;
  estado?: EstadoComprobante | '';
}

export interface Configuracion {
  igv: number;
  empresaNombre: string;
  empresaRuc: string;
  empresaDireccion: string;
  empresaTelefono: string;
}

/**
 * Mismo cálculo que la API: los precios incluyen IGV y se desglosa solo de los ítems afectos.
 */
export function calcularMontos(lineas: { subTotal: number; afectoIgv: boolean }[], porcentajeIgv: number) {
  const redondear = (n: number) => Math.round(n * 100) / 100;
  const total = redondear(lineas.reduce((s, l) => s + l.subTotal, 0));
  const afecto = lineas.filter((l) => l.afectoIgv).reduce((s, l) => s + l.subTotal, 0);
  const igv = redondear(afecto - redondear(afecto / (1 + porcentajeIgv / 100)));
  return { subtotal: redondear(total - igv), igv, total };
}
