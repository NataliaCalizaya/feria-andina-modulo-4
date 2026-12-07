# Bitácora M3 · Catálogo de Feria Andina

## Herramienta usada

- **Agente:** Antigravity
- **Modelo:** Gemini 4 Hydrogen (High)
- **Skill utilizada:** `nuevo-endpoint` (`skills/nuevo-endpoint/SKILL.md`)

---

## Decisiones sobre el código de la IA

### 1. Unificación del campo `cooperativaId` entre `GET /productos`, `POST /pedidos` y BD
- **Decisión:** 🟡 ajustar
- **Por qué:** El enunciado del Paso 1 pedía `cooperativaId` en `GET /productos`, mientras que `POST /pedidos` y el esquema de `docs/modelo-datos-mvp.md` usaban `cooperativa_id`. Mantener dos nombres distintos para el mismo identificador genera fricción entre backend, SQL y frontend.
- **Qué cambié:** Se unificó `cooperativaId` en `GET /productos`, en `POST /pedidos` (`pedidos.types.ts`, `pedidos.validation.ts`, `pedidos.service.ts` y sus pruebas), en la documentación (`docs/modelo-datos-mvp.md`, `docs/contrato-rest-pedidos.md`) y en el esquema SQLite (`"cooperativaId"`).

### 2. Columnas proyectadas, filtro `activo = TRUE` y paginación en `GET /productos`
- **Decisión:** 🟢 aceptar
- **Por qué:** Devolver únicamente `id, nombre, unidad_medida, precio, stock` evita exponer columnas que el front no utiliza (`creado_en`, `activo`, `cooperativaId`), y filtrar `activo = TRUE` con respuesta `{ productos, pagina, porPagina }` mantiene la implementación simple (KISS) y con consultas SQL parametrizadas (`$1, $2, $3`).
- **Qué cambié:** Se mantuvo exactamente la propuesta aprobada en `api/src/services/productos.service.ts`.

### 3. Formato de precio en pesos en `TarjetaProducto`
- **Decisión:** 🟡 ajustar
- **Por qué:** Entre `Intl.NumberFormat("es-AR")` y un helper determinista en pesos, el formateo explícito evita diferencias de caracteres no separables (`\u00a0`) entre entornos Node y `jsdom`.
- **Qué cambié:** Se implementó `formatearPrecioPesos` en `web/src/catalogo/TarjetaProducto.tsx` devolviendo el formato fijo `$10,50`.

### 4. Manejo de `paginaInicial` y paginación local en `Catalogo`
- **Decisión:** 🟡 ajustar
- **Por qué:** Si el componente aceptara y reenviara cualquier número de página recibido desde afuera sin sanitizarlo, podría mandar valores inválidos (`0`, `-1`, `"abc"`) al backend.
- **Qué cambié:** En `web/src/catalogo/Catalogo.tsx`, `paginaInicial?: number = 1` es opcional y solo se usa (sanitizado a entero `>= 1`) para inicializar el estado interno `pagina`; al navegar localmente (`1, 2, 3...`), el componente actualiza su estado y dispara `cargarCatalogo({ cooperativaId, pagina })`.

### 5. Base de datos SQLite local y modo `USE_SQLITE=true`
- **Decisión:** 🟡 ajustar
- **Por qué:** Además de crear la pequeña base SQLite con las 6 tablas de `docs/modelo-datos-mvp.md` para validar las consultas reales en los tests sin dependencias externas (usando `node:sqlite`), convenía poder levantar la API localmente sin depender de una instancia de PostgreSQL.
- **Qué cambié:** Se agregaron `api/src/db/schema.sqlite.sql`, `api/src/db/seed.sqlite.sql`, `api/data/feria-andina.sqlite` y `api/src/config/sqlite.ts`, y se incorporó el soporte opcional `USE_SQLITE=true` en `api/src/config/db.ts`.

---

## Prueba de los tests

Se introdujeron roturas controladas una por una sobre el código y se ejecutaron las suites correspondientes con Vitest (revirtiendo cada cambio inmediatamente después):

1. **B4 — Omitir la validación de `cooperativaId` obligatorio:**
   - **Qué rompí a propósito:** En `api/src/services/validations/productos.validation.ts`, asigné `1` por defecto cuando `params.cooperativaId === undefined` en lugar de agregar el error en `detalles`.
   - **Qué test falló:** `npx vitest run api/src/tests/productos/productos.routes.test.ts` -> `"devuelve 400 con { error } cuando falta cooperativaId"` (`AssertionError: expected 500 to be 400`, ya que intentó consultar PostgreSQL sin credenciales en lugar de rechazar con `400`).

2. **B3 — Quitar el filtro `AND activo = TRUE` en SQL:**
   - **Qué rompí a propósito:** En `api/src/services/productos.service.ts`, dejé `WHERE "cooperativaId" = $1` sin `AND activo = TRUE`.
   - **Qué test falló:** `npx vitest run api/src/tests/productos/productos.routes.test.ts` -> `"consulta la base SQLite real cuando USE_SQLITE=true"` (`AssertionError`, al incluir en la respuesta el producto inactivo `id: 16`, `"Charqui artesanal"`).

3. **B1 — Ignorar `pagina` inválida (`0` o negativa) en la validación:**
   - **Qué rompí a propósito:** En `api/src/services/validations/productos.validation.ts`, omití `detalles.push(...)` cuando `paginaParseada === null` dejando `pagina = 1`.
   - **Qué test falló:** `npx vitest run api/src/tests/productos/productos.routes.test.ts` -> `"devuelve 400 con { error } cuando pagina es 0 o negativa"` (`AssertionError: expected 500 to be 400`, ya que superó la validación e intentó consultar PostgreSQL).

4. **F1 — Romper la condición de «Sin stock» en `TarjetaProducto`:**
   - **Qué rompí a propósito:** En `web/src/catalogo/TarjetaProducto.tsx`, cambié `const sinStock = producto.stock === 0;` por `const sinStock = false;`.
   - **Qué test falló:** `npx vitest run web/src/catalogo/tests/TarjetaProducto.test.tsx` -> `"muestra «Sin stock» cuando el stock es 0"` (`TestingLibraryElementError: Unable to find an element with the text: Sin stock`, porque renderizó `Stock: 0 kg`).

5. **F2 — Romper el formato del precio en pesos en `TarjetaProducto`:**
   - **Qué rompí a propósito:** En `web/src/catalogo/TarjetaProducto.tsx`, reemplacé `formatearPrecioPesos` para devolver `String(precio)` sin `"$"` ni coma decimal.
   - **Qué test falló:** `npx vitest run web/src/catalogo/tests/TarjetaProducto.test.tsx` -> fallaron ambos tests: `"muestra nombre, precio en pesos y stock disponible cuando hay unidades"` (`Unable to find an element with the text: $10,50`) y `"muestra «Sin stock» cuando el stock es 0"` (`Unable to find an element with the text: $8,50`).

---

## Lo que sumaría al AGENTS.md

- **Consistencia de nombres entre capas:** Definir explícitamente la convención de identificadores compartidos (por ejemplo `cooperativaId` en `camelCase` en JSON, TypeScript y columnas SQL entre comillas dobles en PostgreSQL/SQLite) para no mezclar `snake_case` y `camelCase` entre endpoints.
- **Modo local sin PostgreSQL (`USE_SQLITE=true`):** Documentar que la API y las pruebas de integración SQL pueden usar `node:sqlite` con `USE_SQLITE=true` sobre `api/src/db/schema.sqlite.sql`, manteniendo PostgreSQL como stack principal y sin modificar archivos `.env`.
- **Resiliencia en componentes y tests:** Indicar que los componentes con paginación deben sanitizar los props iniciales (`paginaInicial >= 1`) antes de disparar thunks y utilizar formateadores deterministas de moneda/fechas para evitar falsos negativos en Testing Library.
