import express from "express";
import { AppError } from "./errores/AppError.js";
import { pedidosRouter } from "./rutas/pedidos.rutas.js";
import { productosRouter } from "./rutas/productos.rutas.js";

export const app = express();

app.use(express.json());
app.use("/productos", productosRouter);
app.use("/pedidos", pedidosRouter);

app.use(
  (
    error: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    if (error instanceof AppError) {
      return res.status(error.statusCode).json({
        error: error.message,
        codigo: error.codigo,
        ...(error.detalles ? { detalles: error.detalles } : {}),
      });
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "type" in error &&
      (error as { type?: string }).type === "entity.parse.failed"
    ) {
      return res.status(400).json({ error: "JSON inválido" });
    }

    return res.status(500).json({ error: "Error interno" });
  },
);
