import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../src/app.js";
import { reiniciarEstadoDb } from "../src/db/cliente.js";
import { listarProductosPorCooperativa } from "../src/servicios/productos.servicio.js";
import type { ConsultorDb } from "../src/tipos/productos.tipos.js";

describe("GET /productos", () => {
  beforeEach(async () => {
    await reiniciarEstadoDb();
  });

  it("devuelve los productos activos paginados de una cooperativa", async () => {
    const response = await request(app)
      .get("/productos")
      .query({ cooperativaId: 10, pagina: 1 });

    expect(response.status).toBe(200);
    expect(response.body.pagina).toBe(1);
    expect(response.body.porPagina).toBe(20);
    expect(response.body.productos).toHaveLength(3);
    expect(response.body.productos[0]).toMatchObject({
      nombre: "Miel de monte",
      unidad_medida: "frasco 500g",
    });
  });

  it("rechaza un cooperativaId inválido", async () => {
    const response = await request(app)
      .get("/productos")
      .query({ cooperativaId: "abc" });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("cooperativaId inválido");
  });

  it("rechaza una página inválida", async () => {
    const response = await request(app)
      .get("/productos")
      .query({ cooperativaId: 10, pagina: 0 });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("pagina inválida");
  });

  it("rechaza la ausencia de cooperativaId", async () => {
    const response = await request(app).get("/productos");

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("cooperativaId inválido");
  });

  it("devuelve 404 si la cooperativa no existe", async () => {
    const response = await request(app)
      .get("/productos")
      .query({ cooperativaId: 999 });

    expect(response.status).toBe(404);
    expect(response.body.error).toBe("Cooperativa no encontrada");
  });

  it("la página 2 no contiene productos de la página 1", async () => {
    const pag1 = await request(app).get("/productos").query({ cooperativaId: 10, pagina: 1 });
    const pag2 = await request(app).get("/productos").query({ cooperativaId: 10, pagina: 2 });

    const idsPag1 = pag1.body.productos.map((p: { id: number }) => p.id);
    const idsPag2 = pag2.body.productos.map((p: { id: number }) => p.id);
    const solapamiento = idsPag1.filter((id: number) => idsPag2.includes(id));

    expect(solapamiento).toHaveLength(0);
    expect(idsPag2).toEqual([]);
  });

  it("cada producto tiene exactamente las propiedades del contrato", async () => {
    const response = await request(app)
      .get("/productos")
      .query({ cooperativaId: 10, pagina: 1 });

    expect(response.status).toBe(200);
    const producto = response.body.productos[0] as Record<string, unknown>;
    const claves = Object.keys(producto).sort();
    expect(claves).toEqual(
      ["id", "nombre", "precio", "stock", "unidad_medida"].sort(),
    );
  });

  it("usa SQL parametrizado sin interpolar valores HTTP en la consulta", async () => {
    const queryMock = vi.fn().mockResolvedValue({ rows: [] });
    const dbMock: ConsultorDb = { query: queryMock };

    await listarProductosPorCooperativa(
      { cooperativaId: 10, pagina: 2 },
      dbMock,
      async () => true,
    );

    expect(queryMock).toHaveBeenCalledTimes(1);
    const [sql, params] = queryMock.mock.calls[0] as [string, unknown[]];
    expect(sql).toContain("$1");
    expect(sql).toContain("$2");
    expect(sql).toContain("$3");
    expect(sql).not.toContain("10");
    expect(params).toEqual([10, 20, 20]);
  });
});
