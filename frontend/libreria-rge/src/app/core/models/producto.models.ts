export type TipoProducto = 'FISICO' | 'SERVICIO';

export interface Producto {
  idProducto: number;
  codigo: string;
  codigoBarras: string | null;
  nombre: string;
  marca: string;
  categoria: string;
  subcategoria: string | null;
  unidad: string;
  precioCompra: number | null;
  precioVenta: number;
  stock: number;
  stockMinimo: number;
  tipoProducto: TipoProducto;
  afectoIgv: boolean;
  activo: boolean;
  stockBajo: boolean;
}

export interface Atributo {
  clave: string;
  valor: string;
}

/** Lo que se envía al crear/editar y lo que devuelve GET /productos/{id}. */
export interface ProductoGuardar {
  codigo: string;
  codigoBarras: string | null;
  nombre: string;
  descripcion: string | null;
  precioCompra: number | null;
  precioVenta: number;
  stock: number;
  stockMinimo: number;
  fechaVencimiento: string | null; // yyyy-MM-dd
  tipoProducto: TipoProducto;
  afectoIgv: boolean;
  ubicacion: string | null;
  imagenUrl: string | null;
  idCategoria: number;
  idSubcategoria: number | null;
  idMarca: number;
  idUnidad: number;
  atributos: Atributo[];
}

export interface ProductoDetalle extends ProductoGuardar {
  idProducto: number;
  activo: boolean;
  fechaRegistro: string;
}

export interface ProductoFiltros {
  buscar?: string;
  idMarca?: number | null;
  idCategoria?: number | null;
  idSubcategoria?: number | null;
  tipoProducto?: TipoProducto | '';
  activo?: boolean | null;
  stockBajo?: boolean;
}
