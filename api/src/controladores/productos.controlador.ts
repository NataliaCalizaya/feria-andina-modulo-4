import type { NextFunction, Request, Response } from "express";
import { listarProductosPorCooperativa } from "../servicios/productos.servicio.js";
import { validarListarProductosQuery } from "../validaciones/productos.validacion.js";

/** Controlador HTTP para las operaciones de productos. */
export const productosControlador = {
  /** Recibe GET /productos, valida query params, consulta el catálogo y responde 200 OK. */
  async listar(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filtros = validarListarProductosQuery(req.query as Record<string, unknown>);
      const resultado = await listarProductosPorCooperativa(filtros);
      res.status(200).json(resultado);
    } catch (error) {
      next(error);
    }
  },
};
