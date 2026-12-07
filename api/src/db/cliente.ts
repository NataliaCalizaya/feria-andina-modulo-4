import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { ClienteDb, ItemPedidoRegistro, PedidoRegistro } from "../tipos/pedidos.tipos.js";
import type { Cliente, ConsultorDb, Cooperativa, Producto } from "../tipos/productos.tipos.js";

interface CatalogoData {
  cooperativas: Cooperativa[];
  clientes: Cliente[];
  productos: Producto[];
  pedidos: PedidoRegistro[];
  items_pedido: ItemPedidoRegistro[];
}

const rutaDatos = fileURLToPath(new URL("../../data/catalogo.json", import.meta.url));

let estadoEnMemoria: CatalogoData | null = null;

async function leerCatalogoDisco(): Promise<CatalogoData> {
  const contenido = await readFile(rutaDatos, "utf8");
  const parsed = JSON.parse(contenido) as Partial<CatalogoData>;
  return {
    cooperativas: parsed.cooperativas ?? [],
    clientes: parsed.clientes ?? [],
    productos: parsed.productos ?? [],
    pedidos: parsed.pedidos ?? [],
    items_pedido: parsed.items_pedido ?? [],
  };
}

async function obtenerEstado(): Promise<CatalogoData> {
  if (estadoEnMemoria === null) {
    estadoEnMemoria = await leerCatalogoDisco();
  }
  return estadoEnMemoria;
}

async function persistirSiCorresponde(estado: CatalogoData): Promise<void> {
  if (process.env.VITEST || process.env.NODE_ENV === "test") {
    return;
  }
  await writeFile(rutaDatos, JSON.stringify(estado, null, 2), "utf8");
}

function normalizarSql(sql: string): string {
  return sql.replace(/\s+/g, " ").trim();
}

function siguienteId(registros: ReadonlyArray<{ id: number }>): number {
  return registros.reduce((max, item) => (item.id > max ? item.id : max), 0) + 1;
}

function crearClienteSobreEstado(obtenerDatos: () => Promise<CatalogoData>): ClienteDb {
  return {
    async query<T extends Record<string, unknown>>(
      sql: string,
      params: readonly unknown[] = [],
    ): Promise<{ rows: T[] }> {
      const datos = await obtenerDatos();
      const consulta = normalizarSql(sql);

      if (/^SELECT id, activa FROM cooperativas WHERE id = \$1$/i.test(consulta)) {
        const cooperativaId = Number(params[0]);
        const filas = datos.cooperativas
          .filter((coop) => coop.id === cooperativaId)
          .map((coop) => ({ id: coop.id, activa: coop.activa }));
        return { rows: filas as unknown as T[] };
      }

      if (
        /^SELECT id FROM clientes WHERE id = \$1 AND "cooperativaId" = \$2$/i.test(
          consulta,
        )
      ) {
        const clienteId = Number(params[0]);
        const cooperativaId = Number(params[1]);
        const filas = datos.clientes
          .filter(
            (cliente) =>
              cliente.id === clienteId &&
              cliente.cooperativaId === cooperativaId,
          )
          .map((cliente) => ({ id: cliente.id }));
        return { rows: filas as unknown as T[] };
      }

      if (
        /^SELECT id, nombre, unidad_medida, precio, stock FROM productos WHERE "cooperativaId" = \$1 AND activo = TRUE ORDER BY id ASC LIMIT \$2 OFFSET \$3$/i.test(
          consulta,
        )
      ) {
        const cooperativaId = Number(params[0]);
        const limite = Number(params[1]);
        const offset = Number(params[2]);
        const filas = datos.productos
          .filter((producto) => producto.cooperativaId === cooperativaId && producto.activo)
          .sort((a, b) => a.id - b.id)
          .slice(offset, offset + limite)
          .map((producto) => ({
            id: producto.id,
            nombre: producto.nombre,
            unidad_medida: producto.unidad_medida,
            precio: producto.precio,
            stock: producto.stock,
          }));
        return { rows: filas as unknown as T[] };
      }

      if (
        /^SELECT id, "cooperativaId", nombre, unidad_medida, precio, stock, activo FROM productos WHERE id = ANY\(\$1\) FOR UPDATE$/i.test(
          consulta,
        )
      ) {
        const ids = Array.isArray(params[0]) ? params[0].map(Number) : [];
        const filas = datos.productos
          .filter((producto) => ids.includes(producto.id))
          .map((producto) => ({
            id: producto.id,
            cooperativaId: producto.cooperativaId,
            nombre: producto.nombre,
            unidad_medida: producto.unidad_medida,
            precio: producto.precio,
            stock: producto.stock,
            activo: producto.activo,
          }));
        return { rows: filas as unknown as T[] };
      }

      if (/^UPDATE productos SET stock = stock - \$1 WHERE id = \$2$/i.test(consulta)) {
        const cantidad = Number(params[0]);
        const productoId = Number(params[1]);
        const producto = datos.productos.find((item) => item.id === productoId);
        if (producto) {
          producto.stock -= cantidad;
        }
        return { rows: [] };
      }

      if (
        /^INSERT INTO pedidos \("cooperativaId", cliente_id, estado\) VALUES \(\$1, \$2, 'pendiente'\) RETURNING id, "cooperativaId", cliente_id, estado, creado_en$/i.test(
          consulta,
        )
      ) {
        const nuevoPedido: PedidoRegistro = {
          id: siguienteId(datos.pedidos),
          cooperativaId: Number(params[0]),
          cliente_id: Number(params[1]),
          estado: "pendiente",
          creado_en: new Date().toISOString(),
        };
        datos.pedidos.push(nuevoPedido);
        return { rows: [nuevoPedido] as unknown as T[] };
      }

      if (
        /^INSERT INTO items_pedido \(pedido_id, producto_id, cantidad, precio_unitario, descuento\) VALUES \(\$1, \$2, \$3, \$4, \$5\) RETURNING id$/i.test(
          consulta,
        )
      ) {
        const nuevoItem: ItemPedidoRegistro = {
          id: siguienteId(datos.items_pedido),
          pedido_id: Number(params[0]),
          producto_id: Number(params[1]),
          cantidad: Number(params[2]),
          precio_unitario: Number(params[3]),
          descuento: Number(params[4]),
        };
        datos.items_pedido.push(nuevoItem);
        return { rows: [{ id: nuevoItem.id }] as unknown as T[] };
      }

      throw new Error(`Consulta SQL no soportada por el adaptador JSON: ${consulta}`);
    },
  };
}

const consultorPorDefecto: ConsultorDb = crearClienteSobreEstado(obtenerEstado);

/** Devuelve el consultor SQL parametrizado respaldado por api/data/catalogo.json. */
export function obtenerConsultorDb(): ConsultorDb {
  return consultorPorDefecto;
}

let colaTransacciones: Promise<unknown> = Promise.resolve();

/**
 * Ejecuta una operación dentro de una transacción con rollback automático
 * si se lanza un error antes de confirmar. Las transacciones se serializan
 * para que dos operaciones concurrentes no pierdan actualizaciones sobre el
 * estado en memoria.
 */
export function ejecutarEnTransaccion<T>(
  operacion: (cliente: ClienteDb) => Promise<T>,
): Promise<T> {
  const ejecucion = colaTransacciones.then(async () => {
    const estadoActual = await obtenerEstado();
    const copiaTransaccional = structuredClone(estadoActual);
    const clienteTx = crearClienteSobreEstado(async () => copiaTransaccional);

    const resultado = await operacion(clienteTx);

    estadoEnMemoria = copiaTransaccional;
    await persistirSiCorresponde(copiaTransaccional);
    return resultado;
  });

  colaTransacciones = ejecucion.catch(() => undefined);
  return ejecucion;
}

/** Verifica si existe una cooperativa por id en el catálogo. */
export async function existeCooperativa(cooperativaId: number): Promise<boolean> {
  const datos = await obtenerEstado();
  return datos.cooperativas.some((cooperativa) => cooperativa.id === cooperativaId);
}

/** Restablece el estado en memoria desde catalogo.json (uso exclusivo en tests). */
export async function reiniciarEstadoDb(): Promise<void> {
  estadoEnMemoria = await leerCatalogoDisco();
}
