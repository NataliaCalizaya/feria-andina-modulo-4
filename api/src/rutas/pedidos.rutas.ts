import { Router } from "express";
import { pedidosControlador } from "../controladores/pedidos.controlador.js";

/** Router de Express para el recurso /pedidos. */
export const pedidosRouter = Router();

pedidosRouter.post("/", pedidosControlador.crear);
