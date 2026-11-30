import { RecursoCatalogo } from '../../core/services/catalogo.service';

export interface CampoCatalogo {
  clave: string;
  etiqueta: string;
  max: number;
  /** 'categoria' muestra un select de categorías. */
  tipo?: 'texto' | 'categoria';
}

export interface DefinicionCatalogo {
  recurso: RecursoCatalogo;
  titulo: string;
  singular: string;
  /** Nombre de la propiedad Id (idMarca, idCategoria...). */
  id: string;
  columnas: { clave: string; etiqueta: string }[];
  campos: CampoCatalogo[];
  filtroCategoria?: boolean;
}

/** Los cinco catálogos comparten pantalla; solo cambian sus columnas y campos. */
export const CATALOGOS: DefinicionCatalogo[] = [
  {
    recurso: 'categorias',
    titulo: 'Categorías',
    singular: 'categoría',
    id: 'idCategoria',
    columnas: [{ clave: 'nombre', etiqueta: 'Nombre' }],
    campos: [{ clave: 'nombre', etiqueta: 'Nombre', max: 60 }],
  },
  {
    recurso: 'subcategorias',
    titulo: 'Subcategorías',
    singular: 'subcategoría',
    id: 'idSubcategoria',
    columnas: [
      { clave: 'categoria', etiqueta: 'Categoría' },
      { clave: 'nombre', etiqueta: 'Subcategoría' },
    ],
    campos: [
      { clave: 'idCategoria', etiqueta: 'Categoría', max: 0, tipo: 'categoria' },
      { clave: 'nombre', etiqueta: 'Nombre', max: 60 },
    ],
    filtroCategoria: true,
  },
  {
    recurso: 'marcas',
    titulo: 'Marcas',
    singular: 'marca',
    id: 'idMarca',
    columnas: [{ clave: 'nombre', etiqueta: 'Nombre' }],
    campos: [{ clave: 'nombre', etiqueta: 'Nombre', max: 60 }],
  },
  {
    recurso: 'unidades',
    titulo: 'Unidades de medida',
    singular: 'unidad de medida',
    id: 'idUnidad',
    columnas: [
      { clave: 'nombre', etiqueta: 'Nombre' },
      { clave: 'abreviatura', etiqueta: 'Abreviatura' },
    ],
    campos: [
      { clave: 'nombre', etiqueta: 'Nombre', max: 30 },
      { clave: 'abreviatura', etiqueta: 'Abreviatura', max: 10 },
    ],
  },
  {
    recurso: 'formas-pago',
    titulo: 'Formas de pago',
    singular: 'forma de pago',
    id: 'idFormaPago',
    columnas: [{ clave: 'descripcion', etiqueta: 'Descripción' }],
    campos: [{ clave: 'descripcion', etiqueta: 'Descripción', max: 100 }],
  },
];
