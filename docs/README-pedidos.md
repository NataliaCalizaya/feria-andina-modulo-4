# Tests y cobertura · POST /pedidos

Documento de la revisión de `crearPedido` / `bloquearYValidarProductos`
(`api/src/servicios/pedidos.servicio.ts`) y de la validación de entrada
(`api/src/validaciones/pedidos.validacion.ts`).

## Archivos de test

| Archivo | Tipo | Tests |
| --- | --- | --- |
| `api/tests/pedidos.servicio.test.ts` | Unitario (servicio aislado con `ClienteDb` falso) | 6 |
| `api/tests/pedidos.test.ts` | Integración HTTP con Supertest sobre `api/data/catalogo.json` | 9 (6 previos + 3 nuevos) |
| `api/tests/productos.test.ts` | Integración HTTP de `GET /productos` (sin cambios) | 8 |

Base de prueba: el catálogo JSON en memoria, reiniciado antes de cada test con
`reiniciarEstadoDb()`. No requiere una base externa.

## Casos borde agregados

### Unitarios (`pedidos.servicio.test.ts`)

1. **Límite exacto**: `cantidad === stock` → el pedido se crea y el stock se
   descuenta una sola vez. Protege el borde de `stockDisponible < item.cantidad`.
2. **Límite + 1**: `cantidad === stock + 1` → `409 STOCK_INSUFICIENTE`, con el
   detalle del ítem y sin ningún `UPDATE` de stock.
3. **Stock cero**: producto con `stock = 0` y `cantidad = 1` → 409 sin descuento.
4. **Acumulación de detalles**: dos ítems que superan stock → dos `detalles` con
   el índice correcto (`items[0]`, `items[1]`).
5. **Precedencia**: un ítem sin stock + un producto inexistente → gana
   `PRODUCTO_NO_ENCONTRADO` (404) sobre los errores de stock acumulados.
6. **Rollback real**: se ejecuta la transacción del adaptador y se fuerza un
   fallo en `INSERT INTO pedidos` después de los `UPDATE` de stock. El stock del
   producto queda intacto porque `ejecutarEnTransaccion` solo commitea si la
   operación resuelve.

### Integración (`pedidos.test.ts`)

- **Válido en el límite**: pedido que consume exactamente el stock → `201`,
  subtotal y total correctos, stock en `0`; el siguiente pedido por 1 unidad →
  `409` con `"Producto 1: solicitado 1, disponible 0."`.
- **Inválido (400)**: `descuento = 1.5` → `VALIDACION_FALLIDA` con el detalle de
  `items[0].descuento`.
- **Sin stock (409)**: `cantidad = stock + 1` en un ítem mientras otro está justo
  en el límite → 409 con un único detalle y **ningún** producto cambia de stock
  (se compara el catálogo completo antes y después).

Los tres escenarios básicos pedidos (válido 201, inválido 400 y sin stock 409)
ya existían; se mantuvieron y se agregaron los bordes y las verificaciones de
atomicidad.

## Cobertura

Comando (el proyecto no tiene proveedor de cobertura declarado):

```bash
npm install --no-save --no-package-lock @vitest/coverage-v8@2.1.9
node node_modules/vitest/vitest.mjs run --config api/vitest.config.ts \
  --coverage --coverage.provider=v8 \
  --coverage.include="api/src/**/*.ts"
npm install   # restaura node_modules al lockfile
```

Resultado con 23 tests de API:

| Archivo | Stmts | Branch | Funcs | Lines |
| --- | --- | --- | --- | --- |
| `api/src/servicios/pedidos.servicio.ts` | 99.37 | 97.05 | 100 | 99.37 |
| `api/src/servicios/productos.servicio.ts` | 100 | 100 | 100 | 100 |
| `api/src/validaciones/pedidos.validacion.ts` | 78.78 | 75 | 100 | 78.78 |
| `api/src/validaciones/productos.validacion.ts` | 93.33 | 93.75 | 100 | 93.33 |
| Total `api/src` | 92.48 | 84.02 | 96.42 | 92.48 |

### Qué no estaba probado

- `pedidos.servicio.ts:226`: la rama `creado_en instanceof Date` → ISO. El
  adaptador JSON siempre devuelve string, así que la rama `Date` no se ejecuta.
- `pedidos.validacion.ts`:
  - líneas 15-20: cuerpo que no es objeto (`CUERPO_INVALIDO`);
  - líneas 50-55: ítem que no es objeto;
  - líneas 68-71: `producto_id` inválido;
  - líneas 82-86: `cantidad` inválida;
  - rama 60: `descuento` ausente (default `0`).
- `productos.validacion.ts:9-10`: valor que no es string ni number.
- `app.ts:27-31`: JSON malformado; `app.ts:33-36`: manejador de error 500.
- `server.ts`: entrypoint, no se importa en tests.
- `api/src/tipos/*`: interfaces y tipos, sin código ejecutable en runtime.
- `api/src/db/cliente.ts:32-33, 41-42, 162`: lectura inicial del catálogo,
  persistencia fuera de tests y SQL no soportado por el adaptador.

### Huecos de comportamiento detectados (no fijados con tests)

| Caso | Comportamiento actual | Riesgo | Veredicto |
| --- | --- | --- | --- |
| Mismo producto repetido llamando directo al servicio | Cada ítem pasa el chequeo por separado y el stock puede quedar negativo (`5 + 5` con stock `8` → `-2`) | Alto | 🟡 ajustar: el servicio debería agregar cantidades por producto o rechazar duplicados |
| `items: []` directo | Crea un pedido sin ítems, total `0` | Medio | 🟡 ajustar: decidir si el servicio valida el invariante |
| `cantidad` 0, negativa, fraccionaria o `NaN` directo | Puede aumentar el stock o dejarlo `NaN` | Alto | 🟡 ajustar: el servicio confía en la validación HTTP |
| Concurrencia real | El adaptador JSON no implementa lock de fila; dos transacciones pueden pisarse (lost update) | Medio en tests, bajo en Postgres real por `FOR UPDATE` | 🟢 aceptar en el adaptador; probar el invariante contra Postgres si se usa |
| `descuento` fuera de `[0,1]` directo al servicio | Subtotal y total negativos | Bajo (la puerta lo valida) | 🟢 aceptar: defensa en la capa HTTP |

No se escribieron tests para los huecos 🟡 porque fijarían el comportamiento
incorrecto actual como esperado. Quedan documentados para decidir el ajuste.

## Decisiones

### 1. Cliente falso en memoria para los unitarios

- Decisión: 🟢 aceptar
- Por qué: permite afirmar "no hubo `UPDATE` de stock" y acumular detalles sin
  acoplarse al orden exacto de las consultas SQL.
- Evidencia: `actualizacionesStock` registra cada `UPDATE` ejecutado.
- Qué cambié: creé `crearClienteFalso` en `api/tests/pedidos.servicio.test.ts`.

### 2. Rollback con la transacción real del adaptador

- Decisión: 🟢 aceptar
- Por qué: un ejecutor falso con rollback propio probaría el fake, no el sistema.
  Se usa `ejecutarEnTransaccion` real y un proxy que falla en el `INSERT` del pedido.
- Evidencia: `api/src/db/cliente.ts:178-190` clona el estado y solo lo commitea si
  la operación resuelve; el test verifica stock `8` después del fallo.
- Qué cambié: agregué el test "revierte el descuento de stock si falla la
  inserción del pedido".

### 3. Cobertura con proveedor temporal, sin declarar dependencia

- Decisión: 🟢 aceptar (con nota)
- Por qué: no había proveedor de cobertura instalado y no se agregan
  dependencias sin justificación. Se usó `--no-save --no-package-lock` y se
  restauró `node_modules` con `npm install` al terminar.
- Evidencia: `package.json` y `package-lock.json` quedaron sin cambios; el lint
  final pasa.
- Qué cambié: ninguno en dependencias; solo se documenta el comando.

### 4. Reutilizar los tests de integración existentes y sumar bordes

- Decisión: 🟢 aceptar
- Por qué: los escenarios válido / 400 / 409 ya existían; duplicarlos no aportaba.
  Se agregaron los bordes y las verificaciones de atomicidad que faltaban.
- Evidencia: `api/tests/pedidos.test.ts` previo, tests de líneas 11, 54 y 148.
- Qué cambié: tres tests nuevos de integración en el mismo archivo.

## Prueba de romper código

Se cambió el borde del chequeo de stock:

```diff
- if (stockDisponible < item.cantidad) {
+ if (stockDisponible <= item.cantidad) {
```

Resultado: fallaron 3 tests, exactamente los que protegen el límite:

- unitario "acepta cantidad igual al stock (límite exacto) y descuenta una sola vez";
- integración "acepta un pedido que consume exactamente el stock y luego rechaza el siguiente";
- integración "rechaza por stock insuficiente cuando la cantidad supera en 1 y no altera ningún stock".

Luego se revirtió el cambio y la suite volvió a verde (23 tests de API + 4 de
frontend).

## Comandos de verificación

```bash
npm run test:api   # 23 tests
npm test           # API + frontend
npm run lint       # tsc --noEmit de API y frontend
```
