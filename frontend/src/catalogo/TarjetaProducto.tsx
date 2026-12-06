import styles from "./TarjetaProducto.module.css";
import type { Producto } from "../types.js";

interface TarjetaProductoProps {
  producto: Producto;
}

export function TarjetaProducto({ producto }: TarjetaProductoProps) {
  const precioEnPesos = new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
  }).format(producto.precio);

  return (
    <article className={styles.tarjeta}>
      <h2>{producto.nombre}</h2>
      <p className={styles.unidad}>{producto.unidad_medida}</p>
      <p>{precioEnPesos}</p>
      <p>{producto.stock === 0 ? "Sin stock" : `Stock: ${producto.stock}`}</p>
    </article>
  );
}
