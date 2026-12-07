import { beforeEach, describe, expect, it } from "vitest";
import {
  ejecutarEnTransaccion,
  obtenerConsultorDb,
  reiniciarEstadoDb,
} from "../src/db/cliente.js";
import { AppError } from "../src/errores/AppError.js";
import { crearPedido } from "../src/servicios/pedidos.servicio.js";
import type {
  ClienteDb,
  CrearPedidoInput,
  EjecutorTransaccion,
  ItemPedidoInput,
} from "../src/tipos/pedidos.tipos.js";

interface ProductoFalso {
  id: number;
  cooperativaId: number;
  nombre: string;
  unidad_medida: string;
  precio: number;
  stock: number;
  activo: boolean;
}

interface OpcionesClienteFalso {
  cooperativa?: { id: number; activa: boolean } | null;
  cliente?: { id: number; cooperativaId: number } | null;
  productos?: ProductoFalso[];
}

interface ClienteFalso {
  cliente: ClienteDb;
  actualizacionesStock: Array<{ cantidad: number; productoId: number }>;
}

function crearProducto(overrides: Partial<ProductoFalso> = {}): ProductoFalso {
  return {
    id: 1,
    cooperativaId: 10,
    nombre: "Miel de monte",
    unidad_medida: "frasco 500g",
    precio: 1200,
    stock: 8,
    activo: true,
    ...overrides,
  };
}

/**
 * Cliente SQL en memoria para aislar el servicio de la capa de datos real.
 * Registra los UPDATE de stock para poder afirmar que no hubo descuentos.
 */
function crearClienteFalso(opciones: OpcionesClienteFalso = {}): ClienteFalso {
  const cooperativa =
    opciones.cooperativa === undefined ? { id: 10, activa: true } : opciones.cooperativa;
  const cliente =
    opciones.cliente === undefined
      ? { id: 101, cooperativaId: 10 }
      : opciones.cliente;
  const productos = (opciones.productos ?? [crearProducto()]).map((producto) => ({
    ...producto,
  }));
  const actualizacionesStock: Array<{ cantidad: number; productoId: number }> = [];
  let siguienteItemId = 1;

  const clienteDb: ClienteDb = {
    async query<T extends Record<string, unknown>>(
      sql: string,
      params: readonly unknown[] = [],
    ): Promise<{ rows: T[] }> {
      const consulta = sql.replace(/\s+/g, " ").trim();

      if (consulta.startsWith("SELECT id, activa FROM cooperativas")) {
        const id = Number(params[0]);
        const filas =
          cooperativa !== null && cooperativa.id === id
            ? [{ id: cooperativa.id, activa: cooperativa.activa }]
            : [];
        return { rows: filas as unknown as T[] };
      }

      if (consulta.startsWith("SELECT id FROM clientes")) {
        const id = Number(params[0]);
        const cooperativaId = Number(params[1]);
        const filas =
          cliente !== null &&
          cliente.id === id &&
          cliente.cooperativaId === cooperativaId
            ? [{ id: cliente.id }]
            : [];
        return { rows: filas as unknown as T[] };
      }

      if (consulta.includes("FROM productos") && consulta.includes("FOR UPDATE")) {
        const ids = Array.isArray(params[0]) ? params[0].map(Number) : [];
        const filas = productos.filter((producto) => ids.includes(producto.id));
        return { rows: filas as unknown as T[] };
      }

      if (consulta.startsWith("UPDATE productos SET stock = stock -")) {
        const cantidad = Number(params[0]);
        const productoId = Number(params[1]);
        actualizacionesStock.push({ cantidad, productoId });
        const producto = productos.find((item) => item.id === productoId);
        if (producto) {
          producto.stock -= cantidad;
        }
        return { rows: [] };
      }

      if (consulta.startsWith("INSERT INTO pedidos")) {
        return {
          rows: [
            {
              id: 1,
              cooperativaId: Number(params[0]),
              cliente_id: Number(params[1]),
              estado: "pendiente",
              creado_en: new Date().toISOString(),
            },
          ] as unknown as T[],
        };
      }

      if (consulta.startsWith("INSERT INTO items_pedido")) {
        return { rows: [{ id: siguienteItemId++ }] as unknown as T[] };
      }

      throw new Error(`SQL no soportado por el cliente falso: ${consulta}`);
    },
  };

  return { cliente: clienteDb, actualizacionesStock };
}

function crearEjecutor(cliente: ClienteDb): EjecutorTransaccion {
  return async (operacion) => operacion(cliente);
}

function crearInput(items: ItemPedidoInput[]): CrearPedidoInput {
  return { cooperativaId: 10, cliente_id: 101, items };
}

async function capturarAppError(promesa: Promise<unknown>): Promise<AppError> {
  try {
    await promesa;
  } catch (error) {
    if (error instanceof AppError) {
      return error;
    }
    throw error;
  }
  throw new Error("Se esperaba un AppError y la promesa resolvió");
}

/** Cliente que delega en uno real pero falla al llegar a una consulta dada. */
function crearClienteConFallo(cliente: ClienteDb, fragmento: string): ClienteDb {
  return {
    query<T extends Record<string, unknown>>(
      sql: string,
      params?: readonly unknown[],
    ): Promise<{ rows: T[] }> {
      if (sql.includes(fragmento)) {
        return Promise.reject(new Error(`fallo simulado en: ${fragmento}`));
      }
      return cliente.query<T>(sql, params);
    },
  };
}

describe("crearPedido · casos borde de stock", () => {
  it("acepta cantidad igual al stock (límite exacto) y descuenta una sola vez", async () => {
    const { cliente, actualizacionesStock } = crearClienteFalso({
      productos: [crearProducto({ stock: 8 })],
    });

    const pedido = await crearPedido(
      crearInput([{ producto_id: 1, cantidad: 8, descuento: 0 }]),
      crearEjecutor(cliente),
    );

    expect(pedido.items).toHaveLength(1);
    expect(pedido.items[0].cantidad).toBe(8);
    expect(pedido.total).toBe(9600);
    expect(actualizacionesStock).toEqual([{ cantidad: 8, productoId: 1 }]);
  });

  it("rechaza cantidad igual a stock + 1 y no descuenta nada", async () => {
    const { cliente, actualizacionesStock } = crearClienteFalso({
      productos: [crearProducto({ stock: 8 })],
    });

    const error = await capturarAppError(
      crearPedido(
        crearInput([{ producto_id: 1, cantidad: 9, descuento: 0 }]),
        crearEjecutor(cliente),
      ),
    );

    expect(error.codigo).toBe("STOCK_INSUFICIENTE");
    expect(error.statusCode).toBe(409);
    expect(error.detalles).toEqual([
      {
        campo: "items[0].cantidad",
        mensaje: "Producto 1: solicitado 9, disponible 8.",
      },
    ]);
    expect(actualizacionesStock).toHaveLength(0);
  });

  it("rechaza un producto sin stock disponible", async () => {
    const { cliente, actualizacionesStock } = crearClienteFalso({
      productos: [crearProducto({ stock: 0 })],
    });

    const error = await capturarAppError(
      crearPedido(
        crearInput([{ producto_id: 1, cantidad: 1, descuento: 0 }]),
        crearEjecutor(cliente),
      ),
    );

    expect(error.codigo).toBe("STOCK_INSUFICIENTE");
    expect(actualizacionesStock).toHaveLength(0);
  });

  it("acumula un detalle por cada ítem que supera el stock", async () => {
    const { cliente } = crearClienteFalso({
      productos: [
        crearProducto({ id: 1, stock: 8 }),
        crearProducto({ id: 2, nombre: "Quinoa", stock: 10 }),
      ],
    });

    const error = await capturarAppError(
      crearPedido(
        crearInput([
          { producto_id: 1, cantidad: 9, descuento: 0 },
          { producto_id: 2, cantidad: 11, descuento: 0 },
        ]),
        crearEjecutor(cliente),
      ),
    );

    expect(error.codigo).toBe("STOCK_INSUFICIENTE");
    expect(error.detalles).toEqual([
      {
        campo: "items[0].cantidad",
        mensaje: "Producto 1: solicitado 9, disponible 8.",
      },
      {
        campo: "items[1].cantidad",
        mensaje: "Producto 2: solicitado 11, disponible 10.",
      },
    ]);
  });

  it("prioriza el producto inexistente sobre los errores de stock acumulados", async () => {
    const { cliente } = crearClienteFalso({
      productos: [crearProducto({ stock: 8 })],
    });

    const error = await capturarAppError(
      crearPedido(
        crearInput([
          { producto_id: 1, cantidad: 9, descuento: 0 },
          { producto_id: 999, cantidad: 1, descuento: 0 },
        ]),
        crearEjecutor(cliente),
      ),
    );

    expect(error.codigo).toBe("PRODUCTO_NO_ENCONTRADO");
    expect(error.statusCode).toBe(404);
  });

  it("rechaza con 404 un cliente que pertenece a otra cooperativa", async () => {
    const { cliente } = crearClienteFalso({
      cliente: { id: 103, cooperativaId: 20 },
    });

    const error = await capturarAppError(
      crearPedido(
        crearInput([{ producto_id: 1, cantidad: 1, descuento: 0 }]),
        crearEjecutor(cliente),
      ),
    );

    expect(error.codigo).toBe("CLIENTE_NO_ENCONTRADO");
    expect(error.statusCode).toBe(404);
  });

  describe("con la transacción real del adaptador", () => {
    beforeEach(async () => {
      await reiniciarEstadoDb();
    });

    it("no pierde pedidos ni descuentos si dos transacciones corren en paralelo", async () => {
      const [primerPedido, segundoPedido] = await Promise.all([
        crearPedido(crearInput([{ producto_id: 1, cantidad: 1, descuento: 0 }])),
        crearPedido(crearInput([{ producto_id: 2, cantidad: 1, descuento: 0 }])),
      ]);

      expect(primerPedido.id).not.toBe(segundoPedido.id);

      const resultado = await obtenerConsultorDb().query<{
        id: number;
        stock: number;
      }>(
        `SELECT id, "cooperativaId", nombre, unidad_medida, precio, stock, activo
         FROM productos
         WHERE id = ANY($1)
         FOR UPDATE`,
        [[1, 2]],
      );
      const stockPorId = new Map(
        resultado.rows.map((fila) => [fila.id, fila.stock]),
      );
      expect(stockPorId.get(1)).toBe(7);
      expect(stockPorId.get(2)).toBe(9);
    });

    it("sigue procesando transacciones después de una fallida", async () => {
      await expect(
        crearPedido(crearInput([{ producto_id: 999, cantidad: 1, descuento: 0 }])),
      ).rejects.toBeInstanceOf(AppError);

      const pedido = await crearPedido(
        crearInput([{ producto_id: 1, cantidad: 1, descuento: 0 }]),
      );

      expect(pedido.id).toBe(1);
    });

    it("revierte el descuento de stock si falla la inserción del pedido", async () => {
      const ejecutorConFallo: EjecutorTransaccion = (operacion) =>
        ejecutarEnTransaccion((cliente) =>
          operacion(crearClienteConFallo(cliente, "INSERT INTO pedidos")),
        );

      await expect(
        crearPedido(
          crearInput([{ producto_id: 1, cantidad: 2, descuento: 0 }]),
          ejecutorConFallo,
        ),
      ).rejects.toThrow("fallo simulado en: INSERT INTO pedidos");

      const resultado = await obtenerConsultorDb().query<{
        id: number;
        stock: number;
      }>(
        `SELECT id, "cooperativaId", nombre, unidad_medida, precio, stock, activo
         FROM productos
         WHERE id = ANY($1)
         FOR UPDATE`,
        [[1]],
      );

      expect(resultado.rows[0].stock).toBe(8);
    });
  });
});
