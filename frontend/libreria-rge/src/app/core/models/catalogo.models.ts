export interface Categoria {
  idCategoria: number;
  nombre: string;
  activo: boolean;
}

export interface Subcategoria {
  idSubcategoria: number;
  idCategoria: number;
  categoria: string;
  nombre: string;
  activo: boolean;
}

export interface Marca {
  idMarca: number;
  nombre: string;
  activo: boolean;
}

export interface Unidad {
  idUnidad: number;
  nombre: string;
  abreviatura: string;
  activo: boolean;
}

export interface FormaPago {
  idFormaPago: number;
  descripcion: string;
  activo: boolean;
}
