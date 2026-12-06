import { existeCooperativa, obtenerConsultorDb } from "../db/cliente.js";
import { AppError } from "../errores/AppError.js";
import type {
  ConsultorDb,
  ListarProductosQuery,
  ProductoListado,
  RespuestaProductosPaginada,
} from "../tipos/productos.tipos.js";

/** Cantidad fija de productos por página devuelta por GET /productos. */
export const PRODUCTOS_POR_PAGINA = 20;

interface ProductoListadoFila extends Record<string, unknown> {
  id: number;
  nombre: string;
  unidad_medida: string;
  precio: string | number;
  stock: number;
}

/**
 * Lista los productos activos de una cooperativa paginados de a 20,
 * utilizando consultas SQL parametrizadas y trayendo solo las columnas
 * que consume el frontend.
 */
export async function listarProductosPorCooperativa(
  filtros: ListarProductosQuery,
  db: ConsultorDb = obtenerConsultorDb(),
  verificarCooperativa: (cooperativaId: number) => Promise<boolean> = existeCooperativa,
): Promise<RespuestaProductosPaginada> {
  if (!(await verificarCooperativa(filtros.cooperativaId))) {
    throw new AppError(404, "COOPERATIVA_NO_ENCONTRADA", "Cooperativa no encontrada");
  }

  const offset = (filtros.pagina - 1) * PRODUCTOS_POR_PAGINA;

  const resultado = await db.query<ProductoListadoFila>(
    `SELECT id, nombre, unidad_medida, precio, stock
     FROM productos
     WHERE "cooperativaId" = $1 AND activo = TRUE
     ORDER BY id ASC
     LIMIT $2 OFFSET $3`,
    [filtros.cooperativaId, PRODUCTOS_POR_PAGINA, offset],
  );

  const productos: ProductoListado[] = resultado.rows.map((fila) => ({
    id: Number(fila.id),
    nombre: String(fila.nombre),
    unidad_medida: String(fila.unidad_medida),
    precio: Number(fila.precio),
    stock: Number(fila.stock),
  }));

  return {
    productos,
    pagina: filtros.pagina,
    porPagina: PRODUCTOS_POR_PAGINA,
  };
}
