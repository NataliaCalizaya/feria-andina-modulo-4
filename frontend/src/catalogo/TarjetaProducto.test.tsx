import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TarjetaProducto } from "./TarjetaProducto.js";

describe("TarjetaProducto", () => {
  it("muestra la unidad de medida, el precio en pesos y la leyenda cuando no hay stock", () => {
    render(
      <TarjetaProducto
        producto={{
          id: 3,
          nombre: "Cerámica artesanal",
          unidad_medida: "unidad",
          precio: 2000,
          stock: 0,
        }}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Cerámica artesanal" }),
    ).toBeVisible();
    expect(screen.getByText("unidad")).toBeVisible();
    expect(screen.getByText(/2\.000/)).toBeVisible();
    expect(screen.getByText("Sin stock")).toBeVisible();
  });
});
