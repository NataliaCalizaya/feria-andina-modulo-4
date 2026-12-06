import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { Producto, RespuestaProductosPaginada } from "../types.js";

type EstadoCatalogo = "inicial" | "cargando" | "listo" | "error";

interface EstadoCatalogoState {
  productos: Producto[];
  pagina: number;
  porPagina: number;
  estado: EstadoCatalogo;
  error: string | null;
}

const initialState: EstadoCatalogoState = {
  productos: [],
  pagina: 1,
  porPagina: 20,
  estado: "inicial",
  error: null,
};

export const cargarProductos = createAsyncThunk(
  "catalogo/cargarProductos",
  async (cooperativaId: number): Promise<RespuestaProductosPaginada> => {
    const response = await fetch(
      `/productos?cooperativaId=${cooperativaId}&pagina=1`,
    );

    if (!response.ok) {
      throw new Error("No se pudo cargar el catálogo");
    }

    return (await response.json()) as RespuestaProductosPaginada;
  },
);

const catalogoSlice = createSlice({
  name: "catalogo",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(cargarProductos.pending, (state) => {
        state.estado = "cargando";
        state.error = null;
      })
      .addCase(cargarProductos.fulfilled, (state, action) => {
        state.estado = "listo";
        state.productos = action.payload.productos;
        state.pagina = action.payload.pagina;
        state.porPagina = action.payload.porPagina;
      })
      .addCase(cargarProductos.rejected, (state) => {
        state.estado = "error";
        state.error = "No pudimos cargar el catálogo";
      });
  },
});

export default catalogoSlice.reducer;
