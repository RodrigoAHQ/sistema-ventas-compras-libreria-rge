import { Rol } from './comun.models';

export interface UsuarioSesion {
  idUsuario: number;
  nombreUsuario: string;
  nombreCompleto: string | null;
  rol: Rol;
}

export interface LoginRespuesta {
  token: string;
  expira: string; // fecha ISO (UTC)
  usuario: UsuarioSesion;
}
