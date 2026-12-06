import type { DetalleError } from "../tipos/pedidos.tipos.js";

/** Error controlado de dominio o validación con código HTTP asociado. */
export class AppError extends Error {
  readonly statusCode: number;
  readonly codigo: string;
  readonly detalles?: DetalleError[];

  constructor(
    statusCode: number,
    codigo: string,
    mensaje: string,
    detalles?: DetalleError[],
  ) {
    super(mensaje);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.codigo = codigo;
    this.detalles = detalles;
  }
}
