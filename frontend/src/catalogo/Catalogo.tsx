import { useEffect } from "react";
import { useAppDispatch, useAppSelector } from "../hooks.js";
import { cargarProductos } from "./catalogoSlice.js";
import { TarjetaProducto } from "./TarjetaProducto.js";

interface CatalogoProps {
  cooperativaId: number;
}

export function Catalogo({ cooperativaId }: CatalogoProps) {
  const dispatch = useAppDispatch();
  const { productos, estado, error } = useAppSelector((state) => state.catalogo);

  useEffect(() => {
    dispatch(cargarProductos(cooperativaId));
  }, [dispatch, cooperativaId]);

  if (estado === "cargando") {
    return <p>Cargando productos...</p>;
  }

  if (estado === "error") {
    return <p role="alert">{error}</p>;
  }

  return (
    <main>
      <h1>Catálogo de productos</h1>
      <ul>
        {productos.map((producto) => (
          <li key={producto.id} >
            <TarjetaProducto producto={producto} />
          </li>
        ))}
      </ul>
    </main>
  );
}
