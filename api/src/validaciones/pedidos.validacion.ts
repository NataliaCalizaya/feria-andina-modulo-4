import { AppError } from "../errores/AppError.js";
import type {
  CrearPedidoInput,
  DetalleError,
  ItemPedidoInput,
} from "../tipos/pedidos.tipos.js";

function esEnteroPositivo(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isInteger(valor) && valor > 0;
}

/** Valida el cuerpo de POST /pedidos en la puerta de entrada HTTP. */
export function validarCrearPedido(body: unknown): CrearPedidoInput {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new AppError(
      400,
      "CUERPO_INVALIDO",
      "El cuerpo del pedido debe ser un objeto JSON válido.",
    );
  }

  const datos = body as Record<string, unknown>;
  const detalles: DetalleError[] = [];

  if (!esEnteroPositivo(datos.cooperativaId)) {
    detalles.push({
      campo: "cooperativaId",
      mensaje: "cooperativaId debe ser un entero positivo.",
    });
  }

  if (!esEnteroPositivo(datos.cliente_id)) {
    detalles.push({
      campo: "cliente_id",
      mensaje: "cliente_id debe ser un entero positivo.",
    });
  }

  const itemsValidados: ItemPedidoInput[] = [];
  const productosVistos = new Set<number>();

  if (!Array.isArray(datos.items) || datos.items.length === 0) {
    detalles.push({
      campo: "items",
      mensaje: "items debe ser un arreglo con al menos un producto.",
    });
  } else {
    datos.items.forEach((itemRaw, indice) => {
      if (typeof itemRaw !== "object" || itemRaw === null || Array.isArray(itemRaw)) {
        detalles.push({
          campo: `items[${indice}]`,
          mensaje: "Cada ítem debe ser un objeto válido.",
        });
        return;
      }

      const item = itemRaw as Record<string, unknown>;
      const productoValido = esEnteroPositivo(item.producto_id);
      const cantidadValida = esEnteroPositivo(item.cantidad);
      const descuentoRaw = item.descuento === undefined ? 0 : item.descuento;
      const descuentoValido =
        typeof descuentoRaw === "number" &&
        Number.isFinite(descuentoRaw) &&
        descuentoRaw >= 0 &&
        descuentoRaw <= 1;

      if (!productoValido) {
        detalles.push({
          campo: `items[${indice}].producto_id`,
          mensaje: "producto_id debe ser un entero positivo.",
        });
      } else if (productosVistos.has(item.producto_id as number)) {
        detalles.push({
          campo: `items[${indice}].producto_id`,
          mensaje: "No se permiten productos repetidos en un mismo pedido.",
        });
      } else {
        productosVistos.add(item.producto_id as number);
      }

      if (!cantidadValida) {
        detalles.push({
          campo: `items[${indice}].cantidad`,
          mensaje: "cantidad debe ser un entero positivo.",
        });
      }

      if (!descuentoValido) {
        detalles.push({
          campo: `items[${indice}].descuento`,
          mensaje: "descuento debe ser un número entre 0 y 1.",
        });
      }

      if (productoValido && cantidadValida && descuentoValido) {
        itemsValidados.push({
          producto_id: item.producto_id as number,
          cantidad: item.cantidad as number,
          descuento: descuentoRaw as number,
        });
      }
    });
  }

  if (detalles.length > 0) {
    throw new AppError(
      400,
      "VALIDACION_FALLIDA",
      "Datos inválidos para crear el pedido.",
      detalles,
    );
  }

  return {
    cooperativaId: datos.cooperativaId as number,
    cliente_id: datos.cliente_id as number,
    items: itemsValidados,
  };
}
