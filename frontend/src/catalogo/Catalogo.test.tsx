import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Catalogo } from "./Catalogo.js";
import { store } from "../store.js";
import catalogoReducer from "./catalogoSlice.js";

function crearStoreFresco() {
  return configureStore({ reducer: { catalogo: catalogoReducer } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Catalogo", () => {
  it("muestra los productos recibidos por la API", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          productos: [
            {
              id: 1,
              nombre: "Miel de monte",
              unidad_medida: "frasco 500g",
              precio: 1200,
              stock: 8,
            },
          ],
          pagina: 1,
          porPagina: 20,
        }),
      }),
    );

    render(
      <Provider store={store}>
        <Catalogo cooperativaId={10} />
      </Provider>,
    );

    expect(await screen.findByRole("heading", { name: "Miel de monte" })).toBeVisible();
    expect(screen.getByText("frasco 500g")).toBeVisible();
    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith("/productos?cooperativaId=10&pagina=1"),
    );
  });

  it("vuelve a cargar cuando cambia cooperativaId", async () => {
    const mockFetch = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          productos: [
            { id: 1, nombre: "Miel de monte", unidad_medida: "frasco 500g", precio: 1200, stock: 8 },
          ],
          pagina: 1,
          porPagina: 20,
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          productos: [
            { id: 3, nombre: "Cerámica artesanal", unidad_medida: "unidad", precio: 2000, stock: 0 },
          ],
          pagina: 1,
          porPagina: 20,
        }),
      });
    vi.stubGlobal("fetch", mockFetch);

    const storeFresco = crearStoreFresco();
    const { rerender } = render(
      <Provider store={storeFresco}>
        <Catalogo cooperativaId={10} />
      </Provider>,
    );

    await waitFor(() =>
      expect(mockFetch).toHaveBeenCalledWith("/productos?cooperativaId=10&pagina=1"),
    );

    rerender(
      <Provider store={storeFresco}>
        <Catalogo cooperativaId={20} />
      </Provider>,
    );

    await waitFor(() =>
      expect(mockFetch).toHaveBeenCalledWith("/productos?cooperativaId=20&pagina=1"),
    );
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(
      await screen.findByRole("heading", { name: "Cerámica artesanal" }),
    ).toBeVisible();
  });

  it("muestra un mensaje de error si la API falla", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));

    const storeFresco = crearStoreFresco();
    render(
      <Provider store={storeFresco}>
        <Catalogo cooperativaId={10} />
      </Provider>,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No pudimos cargar el catálogo",
    );
  });
});
