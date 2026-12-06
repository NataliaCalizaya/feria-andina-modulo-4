# Contrato de la API · Feria Andina (Módulo 4)

La API lee y actualiza los datos de cooperativas, clientes, productos, pedidos e ítems en `api/data/catalogo.json` mediante consultas SQL parametrizadas y soporte transaccional.

## `GET /productos`

Lista los productos activos (`activo = true`) de una cooperativa, paginados de a 20 elementos.

### Parámetros de query

| Parámetro | Tipo | Obligatorio | Regla |
| --- | --- | --- | --- |
| `cooperativaId` | entero positivo | Sí | Si falta o es inválido responde `400` |
| `pagina` | entero positivo | No (default `1`) | Si es inválido responde `400` |

### Respuestas

- `200 OK`:
  ```json
  {
    "productos": [
      {
        "id": 1,
        "nombre": "Miel de monte",
        "unidad_medida": "frasco 500g",
        "precio": 1200,
        "stock": 8
      }
    ],
    "pagina": 1,
    "porPagina": 20
  }
  ```
- `400 Bad Request`: `{ "error": "cooperativaId inválido", "codigo": "COOPERATIVA_INVALIDA" }` o `{ "error": "pagina inválida", "codigo": "PAGINA_INVALIDA" }`
- `404 Not Found`: `{ "error": "Cooperativa no encontrada", "codigo": "COOPERATIVA_NO_ENCONTRADA" }`

---

## `POST /pedidos`

Crea un pedido de forma transaccional: verifica cooperativa activa, cliente existente, productos activos pertenecientes a la cooperativa y stock disponible. Si falla cualquier validación de stock o negocio, realiza rollback sin descontar stock.

### Cuerpo (`application/json`)

```json
{
  "cooperativaId": 10,
  "cliente_id": 101,
  "items": [
    { "producto_id": 1, "cantidad": 2, "descuento": 0.1 }
  ]
}
```

### Reglas de validación

- `cooperativaId` y `cliente_id`: enteros positivos.
- `items`: arreglo no vacío sin `producto_id` repetidos.
- Cada ítem: `producto_id` y `cantidad` enteros positivos; `descuento` numérico entre `0` y `1` (default `0`).

### Respuestas

- `201 Created`: devuelve el pedido creado con `id`, `cooperativaId`, `cliente_id`, `estado: "pendiente"`, `creado_en`, `items` (con `subtotal`) y `total`.
- `400 Bad Request`: `{ "error": "Datos inválidos para crear el pedido.", "codigo": "VALIDACION_FALLIDA", "detalles": [...] }`
- `404 Not Found`: `COOPERATIVA_NO_ENCONTRADA`, `CLIENTE_NO_ENCONTRADO` o `PRODUCTO_NO_ENCONTRADO`.
- `409 Conflict`: `COOPERATIVA_INACTIVA`, `PRODUCTO_INACTIVO`, `PRODUCTO_OTRA_COOPERATIVA` o `STOCK_INSUFICIENTE` (con `detalles` por ítem).
