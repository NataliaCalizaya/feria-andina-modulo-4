import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { reiniciarEstadoDb } from "../src/db/cliente.js";

describe("POST /pedidos", () => {
  beforeEach(async () => {
    await reiniciarEstadoDb();
  });

  it("crea un pedido válido, calcula subtotales con descuento y descuenta el stock", async () => {
    const response = await request(app)
      .post("/pedidos")
      .send({
        cooperativaId: 10,
        cliente_id: 101,
        items: [
          { producto_id: 1, cantidad: 2, descuento: 0.1 },
          { producto_id: 2, cantidad: 3, descuento: 0 },
        ],
      });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      cooperativaId: 10,
      cliente_id: 101,
      estado: "pendiente",
      total: 4710,
    });
    expect(response.body.items).toHaveLength(2);
    expect(response.body.items[0]).toMatchObject({
      producto_id: 1,
      nombre: "Miel de monte",
      unidad_medida: "frasco 500g",
      cantidad: 2,
      precio_unitario: 1200,
      descuento: 0.1,
      subtotal: 2160,
    });

    const catalogoResponse = await request(app)
      .get("/productos")
      .query({ cooperativaId: 10, pagina: 1 });
    const miel = catalogoResponse.body.productos.find(
      (p: { id: number }) => p.id === 1,
    );
    const quinoa = catalogoResponse.body.productos.find(
      (p: { id: number }) => p.id === 2,
    );
    expect(miel.stock).toBe(6);
    expect(quinoa.stock).toBe(7);
  });

  it("rechaza con 400 cuando faltan datos o hay ítems inválidos", async () => {
    const response = await request(app)
      .post("/pedidos")
      .send({
        cooperativaId: -1,
        cliente_id: "abc",
        items: [],
      });

    expect(response.status).toBe(400);
    expect(response.body.codigo).toBe("VALIDACION_FALLIDA");
    expect(response.body.detalles.length).toBeGreaterThanOrEqual(3);
  });

  it("rechaza con 400 productos repetidos en un mismo pedido", async () => {
    const response = await request(app)
      .post("/pedidos")
      .send({
        cooperativaId: 10,
        cliente_id: 101,
        items: [
          { producto_id: 1, cantidad: 5, descuento: 0 },
          { producto_id: 1, cantidad: 5, descuento: 0 },
        ],
      });

    expect(response.status).toBe(400);
    expect(response.body.codigo).toBe("VALIDACION_FALLIDA");
  });

  it("devuelve 404 si la cooperativa, cliente o producto no existen", async () => {
    const sinCoop = await request(app)
      .post("/pedidos")
      .send({
        cooperativaId: 999,
        cliente_id: 101,
        items: [{ producto_id: 1, cantidad: 1, descuento: 0 }],
      });
    expect(sinCoop.status).toBe(404);
    expect(sinCoop.body.codigo).toBe("COOPERATIVA_NO_ENCONTRADA");

    const sinCliente = await request(app)
      .post("/pedidos")
      .send({
        cooperativaId: 10,
        cliente_id: 9999,
        items: [{ producto_id: 1, cantidad: 1, descuento: 0 }],
      });
    expect(sinCliente.status).toBe(404);
    expect(sinCliente.body.codigo).toBe("CLIENTE_NO_ENCONTRADO");

    const sinProducto = await request(app)
      .post("/pedidos")
      .send({
        cooperativaId: 10,
        cliente_id: 101,
        items: [{ producto_id: 9999, cantidad: 1, descuento: 0 }],
      });
    expect(sinProducto.status).toBe(404);
    expect(sinProducto.body.codigo).toBe("PRODUCTO_NO_ENCONTRADO");
  });

  it("rechaza con 404 si el cliente pertenece a otra cooperativa y no descuenta stock", async () => {
    const response = await request(app)
      .post("/pedidos")
      .send({
        cooperativaId: 10,
        cliente_id: 103,
        items: [{ producto_id: 1, cantidad: 1, descuento: 0 }],
      });

    expect(response.status).toBe(404);
    expect(response.body.codigo).toBe("CLIENTE_NO_ENCONTRADO");

    const catalogoResponse = await request(app)
      .get("/productos")
      .query({ cooperativaId: 10, pagina: 1 });
    const miel = catalogoResponse.body.productos.find(
      (p: { id: number }) => p.id === 1,
    );
    expect(miel.stock).toBe(8);
  });

  it("devuelve 409 si la cooperativa está inactiva o el producto pertenece a otra cooperativa", async () => {
    const coopInactiva = await request(app)
      .post("/pedidos")
      .send({
        cooperativaId: 50,
        cliente_id: 101,
        items: [{ producto_id: 1, cantidad: 1, descuento: 0 }],
      });
    expect(coopInactiva.status).toBe(409);
    expect(coopInactiva.body.codigo).toBe("COOPERATIVA_INACTIVA");

    const productoInactivo = await request(app)
      .post("/pedidos")
      .send({
        cooperativaId: 10,
        cliente_id: 101,
        items: [{ producto_id: 13, cantidad: 1, descuento: 0 }],
      });
    expect(productoInactivo.status).toBe(409);
    expect(productoInactivo.body.codigo).toBe("PRODUCTO_INACTIVO");

    const otraCoop = await request(app)
      .post("/pedidos")
      .send({
        cooperativaId: 10,
        cliente_id: 101,
        items: [{ producto_id: 4, cantidad: 1, descuento: 0 }],
      });
    expect(otraCoop.status).toBe(409);
    expect(otraCoop.body.codigo).toBe("PRODUCTO_OTRA_COOPERATIVA");
  });

  it("devuelve 409 si no hay stock suficiente y revierte cambios en la transacción", async () => {
    const response = await request(app)
      .post("/pedidos")
      .send({
        cooperativaId: 10,
        cliente_id: 101,
        items: [
          { producto_id: 1, cantidad: 2, descuento: 0 },
          { producto_id: 2, cantidad: 99, descuento: 0 },
        ],
      });

    expect(response.status).toBe(409);
    expect(response.body.codigo).toBe("STOCK_INSUFICIENTE");
    expect(response.body.detalles).toEqual([
      {
        campo: "items[1].cantidad",
        mensaje: "Producto 2: solicitado 99, disponible 10.",
      },
    ]);

    const catalogoResponse = await request(app)
      .get("/productos")
      .query({ cooperativaId: 10, pagina: 1 });
    const miel = catalogoResponse.body.productos.find(
      (p: { id: number }) => p.id === 1,
    );
    expect(miel.stock).toBe(8);
  });

  it("acepta un pedido que consume exactamente el stock y luego rechaza el siguiente", async () => {
    const response = await request(app)
      .post("/pedidos")
      .send({
        cooperativaId: 10,
        cliente_id: 101,
        items: [{ producto_id: 1, cantidad: 8, descuento: 0 }],
      });

    expect(response.status).toBe(201);
    expect(response.body.items[0]).toMatchObject({
      producto_id: 1,
      cantidad: 8,
      subtotal: 9600,
    });
    expect(response.body.total).toBe(9600);

    const catalogoResponse = await request(app)
      .get("/productos")
      .query({ cooperativaId: 10, pagina: 1 });
    const miel = catalogoResponse.body.productos.find(
      (p: { id: number }) => p.id === 1,
    );
    expect(miel.stock).toBe(0);

    const segundoPedido = await request(app)
      .post("/pedidos")
      .send({
        cooperativaId: 10,
        cliente_id: 101,
        items: [{ producto_id: 1, cantidad: 1, descuento: 0 }],
      });

    expect(segundoPedido.status).toBe(409);
    expect(segundoPedido.body.codigo).toBe("STOCK_INSUFICIENTE");
    expect(segundoPedido.body.detalles).toEqual([
      {
        campo: "items[0].cantidad",
        mensaje: "Producto 1: solicitado 1, disponible 0.",
      },
    ]);
  });

  it("rechaza con 400 un descuento fuera del rango permitido", async () => {
    const response = await request(app)
      .post("/pedidos")
      .send({
        cooperativaId: 10,
        cliente_id: 101,
        items: [{ producto_id: 1, cantidad: 1, descuento: 1.5 }],
      });

    expect(response.status).toBe(400);
    expect(response.body.codigo).toBe("VALIDACION_FALLIDA");
    expect(response.body.detalles).toContainEqual({
      campo: "items[0].descuento",
      mensaje: "descuento debe ser un número entre 0 y 1.",
    });
  });

  it("rechaza por stock insuficiente cuando la cantidad supera en 1 y no altera ningún stock", async () => {
    const antes = await request(app)
      .get("/productos")
      .query({ cooperativaId: 10, pagina: 1 });

    const response = await request(app)
      .post("/pedidos")
      .send({
        cooperativaId: 10,
        cliente_id: 101,
        items: [
          { producto_id: 1, cantidad: 8, descuento: 0 },
          { producto_id: 2, cantidad: 11, descuento: 0 },
        ],
      });

    expect(response.status).toBe(409);
    expect(response.body.codigo).toBe("STOCK_INSUFICIENTE");
    expect(response.body.detalles).toEqual([
      {
        campo: "items[1].cantidad",
        mensaje: "Producto 2: solicitado 11, disponible 10.",
      },
    ]);

    const despues = await request(app)
      .get("/productos")
      .query({ cooperativaId: 10, pagina: 1 });
    expect(despues.body.productos).toEqual(antes.body.productos);
  });
});
