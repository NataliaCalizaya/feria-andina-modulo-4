import { Router } from "express";
import { productosControlador } from "../controladores/productos.controlador.js";

/** Router de Express para el recurso /productos. */
export const productosRouter = Router();

productosRouter.get("/", productosControlador.listar);
