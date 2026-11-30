import { Rol } from './comun.models';

export interface Usuario {
  idUsuario: number;
  nombreUsuario: string;
  nombreCompleto: string | null;
  rol: Rol;
  activo: boolean;
  bloqueado: boolean;
}

export interface UsuarioCrear {
  nombreUsuario: string;
  nombreCompleto: string | null;
  clave: string;
  rol: Rol;
}

export interface UsuarioEditar {
  nombreCompleto: string | null;
  rol: Rol;
}

export type AmbitoSerie = 'VENTA' | 'COMPRA';

export interface Serie {
  idSerie: number;
  ambito: AmbitoSerie;
  tipoComprobante: 'B' | 'F';
  serie: string;
  ultimoNumero: number;
  ultimoCodigo: string | null;
  activo: boolean;
}
