/** Cooperativa registrada en el catálogo. */
export interface Cooperativa {
  id: number;
  nombre: string;
  activa: boolean;
}

/** Cliente registrado en el catálogo. */
export interface Cliente {
  id: number;
  nombre: string;
  email: string;
  cooperativaId: number;
}

/** Producto completo almacenado en la fuente de datos. */
export interface Producto {
  id: number;
  nombre: string;
  unidad_medida: string;
  precio: number;
  stock: number;
  categoria: string;
  cooperativaId: number;
  imagenUrl: string;
  activo: boolean;
}

/** Parámetros validados para listar productos paginados por cooperativa. */
export interface ListarProductosQuery {
  cooperativaId: number;
  pagina: number;
}

/** Proyección de producto expuesta al frontend en GET /productos. */
export interface ProductoListado {
  id: number;
  nombre: string;
  unidad_medida: string;
  precio: number;
  stock: number;
}

/** Respuesta exitosa de GET /productos (HTTP 200). */
export interface RespuestaProductosPaginada {
  productos: ProductoListado[];
  pagina: number;
  porPagina: number;
}

/** Abstracción mínima de consulta SQL parametrizada. */
export interface ConsultorDb {
  query<T extends Record<string, unknown>>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<{ rows: T[] }>;
}
