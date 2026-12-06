import type { NextFunction, Request, Response } from "express";
import { crearPedido } from "../servicios/pedidos.servicio.js";
import { validarCrearPedido } from "../validaciones/pedidos.validacion.js";

/** Controlador HTTP para las operaciones de pedidos. */
export const pedidosControlador = {
  /** Recibe POST /pedidos, valida el cuerpo, delega al servicio y responde 201 Created. */
  async crear(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const datosValidados = validarCrearPedido(req.body);
      const pedidoCreado = await crearPedido(datosValidados);
      res.status(201).json(pedidoCreado);
    } catch (error) {
      next(error);
    }
  },
};
