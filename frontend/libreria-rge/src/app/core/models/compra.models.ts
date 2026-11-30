import { EstadoComprobante, LineaDetalle, TipoComprobante } from './venta.models';

export interface Proveedor {
  idProveedor: number;
  ruc: string;
  razonSocial: string;
  telefono: string | null;
  direccion: string | null;
  activo: boolean;
}

export type ProveedorGuardar = Omit<Proveedor, 'idProveedor' | 'activo'>;

export interface CompraCrear {
  tipoComprobante: TipoComprobante;
  idProveedor: number | null;
  idFormaPago: number;
  nroDocumentoProveedor: string | null;
  items: { idProducto: number; cantidad: number; precioUnitario: number }[];
}

export interface CompraResumen {
  idCompra: number;
  codigo: string;
  tipoComprobante: TipoComprobante;
  fecha: string;
  proveedor: string | null;
  rucProveedor: string | null;
  nroDocumentoProveedor: string | null;
  formaPago: string | null;
  total: number;
  estado: EstadoComprobante;
  usuario: string;
}

export interface CompraDetalle {
  idCompra: number;
  codigo: string;
  tipoComprobante: TipoComprobante;
  fecha: string;
  proveedor: Proveedor | null;
  nroDocumentoProveedor: string | null;
  formaPago: string | null;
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
