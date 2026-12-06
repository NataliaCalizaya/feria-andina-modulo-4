import { AppError } from "../errores/AppError.js";
import type { ListarProductosQuery } from "../tipos/productos.tipos.js";

function parsearEnteroPositivo(valor: unknown): number | null {
  if (typeof valor !== "string" && typeof valor !== "number") {
    return null;
  }
  if (typeof valor === "string" && valor.trim() === "") {
    return null;
  }
  const numero = Number(valor);
  if (!Number.isInteger(numero) || numero <= 0) {
    return null;
  }
  return numero;
}

/** Valida los query params de GET /productos en la puerta de entrada HTTP. */
export function validarListarProductosQuery(
  query: Record<string, unknown>,
): ListarProductosQuery {
  const cooperativaId = parsearEnteroPositivo(query.cooperativaId);
  if (cooperativaId === null) {
    throw new AppError(400, "COOPERATIVA_INVALIDA", "cooperativaId inválido");
  }

  if (query.pagina === undefined) {
    return { cooperativaId, pagina: 1 };
  }

  const pagina = parsearEnteroPositivo(query.pagina);
  if (pagina === null) {
    throw new AppError(400, "PAGINA_INVALIDA", "pagina inválida");
  }

  return { cooperativaId, pagina };
}
