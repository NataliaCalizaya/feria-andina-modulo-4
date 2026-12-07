# Bitácora M4 · Calidad antes del deploy

## Tests

- Regla elegida: no se puede confirmar un pedido si la cantidad solicitada supera el stock disponible; el límite exacto (`cantidad === stock`) se acepta y descuenta una sola vez.
- Casos borde de la IA (✅ validados / ❌ descartados):
  - ✅ `cantidad === stock` → acepta y descuenta una sola vez (`api/tests/pedidos.servicio.test.ts`).
  - ✅ `cantidad === stock + 1` → 409 `STOCK_INSUFICIENTE` sin descuentos.
  - ✅ `stock === 0` → 409 sin descuentos.
  - ✅ dos ítems sin stock → acumula un detalle por ítem (`items[n].cantidad`).
  - ✅ producto inexistente → 404, prioriza sobre los errores de stock acumulados.
  - ✅ rollback real de la transacción si falla `INSERT INTO pedidos` (el stock queda intacto).
  - ✅ integración con Supertest (`api/tests/pedidos.test.ts`): pedido válido con subtotales y descuento de stock; 400 por datos inválidos, ítems repetidos y descuento fuera de rango; 404; 409 por cooperativa inactiva, producto de otra cooperativa y stock insuficiente; límite exacto consumido.
  - ❌ descartados: duplicados de `producto_id` y rango de `descuento` no se prueban en el servicio porque los valida la capa HTTP (`api/src/validaciones/pedidos.validacion.ts`), ya cubierta en los tests de integración.
- Prueba de romper código: en `validarProductoDelItem` cambié `stockDisponible < item.cantidad` por `<=`. La detectaron 3 tests: «acepta cantidad igual al stock (límite exacto) y descuenta una sola vez», «acepta un pedido que consume exactamente el stock y luego rechaza el siguiente» y «rechaza por stock insuficiente cuando la cantidad supera en 1 y no altera ningún stock». Revertido y suite en verde.
- Qué mostró la cobertura (medida en la sesión previa sobre la misma suite; el provider v8 no está instalado en este checkout y no se agregó como dependencia): API global 92,48% de líneas / 84,02% de ramas; `src/servicios` 99,46%; `pedidos.servicio.ts` 99,37% con una línea sin cubrir (rama `creado_en` cuando llega como `Date`); `pedidos.validacion.ts` 78,78%.

## Refactors

| Smell | Archivo | Commit |
|---|---|---|
| `forEach` con `throw` y validaciones anidadas por ítem | `api/src/servicios/pedidos.servicio.ts` | `365c2c9` |
| Non-null assertion en `productosPorId.get(...)!` | `api/src/servicios/pedidos.servicio.ts` | `365c2c9` |
| `crearPedido` con cinco responsabilidades en 76 líneas | `api/src/servicios/pedidos.servicio.ts` | `9312540` |
| Cálculo del importe después del `INSERT` del ítem | `api/src/servicios/pedidos.servicio.ts` | `9312540` |
| Acceso a `rows[0]` sin guarda | `api/src/servicios/pedidos.servicio.ts` | `9312540` |

Verificación en cada commit: `npm test` (23 tests de API + 4 de frontend) y `npm run lint` en verde.

## Code review (PR: link)

PR no provisto: la revisión se hizo sobre los hallazgos de `docs/plantilla-hallazgos.md` (equipo Feria Andina · Módulo 3). Los veredictos quedan pendientes de confirmar contra el diff real del PR.

| Comentario de la IA | Veredicto | Motivo |
|---|---|---|
| `key={index}` en `Catalogo.tsx` | 🟢 correcto | `AGENTS.md` lo prohíbe literalmente; además rompe la reconciliación al filtrar u ordenar. |
| `useEffect` sin `cooperativaId` en dependencias | 🟢 correcto | Es una prop usada dentro del efecto con `[]`: nunca se recarga al cambiarla. |
| Validación completa en la puerta (400/404) | 🟢 correcto | Coincide con el contrato de `GET /productos`. |
| SQL interpolado en `productos.ts` | 🟢 correcto, con matiz | `cooperativaId` y `offset` vienen de HTTP → deben ser parámetros. Interpolar una constante como el `LIMIT` no es un riesgo de inyección; conviene separar ambos casos. |
| Falta test de «usa SQL parametrizado» y paginación | 🟡 discutible | El pedido es válido, pero testear «usa SQL parametrizado» espía la implementación. Mejor testear comportamiento: página 2, sin duplicados y respetando el filtro. |
| El test de `Catalogo` no prueba cambio de `cooperativaId` | 🟢 correcto | Es exactamente el test que protege el bug del `useEffect`; sin `rerender` el hallazgo no queda cubierto. |
| `bitacora-m3.md` incompleta | 🟢 correcto | `AGENTS.md` exige 3 decisiones y una prueba de romper código. |

- Mi observación: la consulta paginada revisada no tiene `ORDER BY`. Con `LIMIT/OFFSET` sin orden determinista se pueden repetir o saltear filas entre páginas aunque la cooperativa no cambie; el contrato promete páginas estables de 20 elementos, así que el orden por `id` debería ser parte del fix y del test de página 2. (En este repo `productos.servicio.ts` ya ordena por `id`.)

## Seguridad

- npm audit: pendiente
- Vulnerabilidad corregida: pendiente (categoría OWASP: …)
- Test que lo demuestra: …
