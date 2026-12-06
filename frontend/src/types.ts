/** Producto listado por GET /productos según el contrato vigente. */
export interface Producto {
  id: number;
  nombre: string;
  unidad_medida: string;
  precio: number;
  stock: number;
}

/** Respuesta paginada devuelta por GET /productos. */
export interface RespuestaProductosPaginada {
  productos: Producto[];
  pagina: number;
  porPagina: number;
}
