# Plan de seguridad · Módulo 4

Fecha: 2026-12-06 · Repo: `feria-andina-modulo-4`

## 1. `npm audit`

Resultado inicial: **6 vulnerabilidades (3 moderate, 1 high, 2 critical)**.

| Paquete | Severidad | Problema |
|---|---|---|
| `tinypool` | 🔴 critical | Prototype pollution → RCE en opciones de worker |
| `vitest` / `@vitest/mocker` | 🟡 moderate | Path traversal / lectura arbitraria de archivos y code injection en mocks |
| `esbuild` | 🟡 moderate | El dev server acepta requests de cualquier web y expone la respuesta |

Todas están en `devDependencies` (test/build), no en el runtime de la API. El fix disponible es `npm audit fix --force`, que instala `vitest@5` (cambio mayor): se aplica y se valida con la suite completa (OWASP A03:2025 · Software Supply Chain Failures).

## 2. Secretos en repo e historial

Búsqueda de `password`, `secret`, `api_key`, `token`, `BEGIN ... PRIVATE KEY`, `postgres://` sobre archivos versionados, historial completo (`git log --all -p`) y `.env*`:

- **No hay secretos.** Solo aparece la línea `# Variables de entorno y secretos` del `.gitignore`.
- `chat_recuperado.json` está sin trackear y no contiene credenciales, pero sí un log de chat completo: no debe commitearse.

## 3. Revisión OWASP Top 10:2025

| Categoría | Severidad | Hallazgo | Evidencia |
|---|---|---|---|
| **A01 Broken Access Control** | 🔴 | `POST /pedidos` acepta cualquier `cliente_id` con cualquier `cooperativaId`: solo verifica que el cliente exista | `pedidos.servicio.ts`: `SELECT id FROM clientes WHERE id = $1`; el cliente 103 es de la cooperativa 20 y se creó un pedido bajo la 10 (HTTP 201) |
| A01 | 🟡 | No hay autenticación ni autorización: cualquiera puede crear pedidos y leer el catálogo de cualquier cooperativa | `app.ts` no tiene middleware de auth |
| A05 Injection | 🟢 | SQL parametrizado en todas las consultas (`$1..$3`), sin interpolar valores HTTP | `productos.servicio.ts`, `pedidos.servicio.ts` |
| A02 Security Misconfiguration | 🟡 | Sin headers de seguridad (`helmet`), sin CORS explícito, sin rate limiting | `app.ts` |
| A02 | 🟢 | El handler de errores no filtra stack traces (500 genérico) | `app.ts` |
| **A03 Software Supply Chain** | 🟡 | Las 6 vulnerabilidades de `npm audit` | Ver sección 1 |
| A09 Logging | 🟡 | No hay log de auditoría de pedidos creados ni de intentos fallidos | No existe logger |
| **A08 Software and Data Integrity** | 🟡 | `ejecutarEnTransaccion` hace read-modify-write del JSON completo sin bloqueo: dos requests concurrentes pueden perder un pedido | `cliente.ts`: clona estado, espera y sobrescribe |
| **A10 Mishandling of Exceptional Conditions** | 🟢 | La transacción hace rollback y hay guardas para `rows[0]` | Test de rollback en `pedidos.servicio.test.ts` |
| A10 | 🟡 | Si una transacción falla o la persistencia falla, el estado en memoria puede quedar inconsistente | `cliente.ts` |

## 4. Correcciones planificadas

### A01 · Cliente de otra cooperativa

- `verificarClienteExistente` recibe `cooperativaId` y consulta `SELECT id FROM clientes WHERE id = $1 AND "cooperativaId" = $2`.
- Si no hay fila → `404 CLIENTE_NO_ENCONTRADO` (404 y no 403, para no filtrar si el cliente existe en otra cooperativa; el contrato ya contempla ese código).
- Actualizar el regex del adaptador JSON.
- Test de integración: `cooperativaId: 10` + `cliente_id: 103` → 404 y stock intacto. Antes del fix: 201.

### A08 / A10 · Transacciones concurrentes

- Serializar las transacciones del adaptador JSON con una cola de promesas: cada transacción espera a la anterior antes de leer el estado.
- La cola debe seguir viva si una transacción falla.
- Test: dos `crearPedido` concurrentes con productos distintos → ambos pedidos creados y ambos stocks descontados. Antes del fix se pierde uno.

### A03 · Dependencias

- `npm audit fix --force` (vitest 5) y verificar `npm test` + `npm run lint`.
- Si el upgrade rompe la suite, se documenta el riesgo aceptado con justificación.

## 5. Verificación

Cada corrección se protege con un test que falla antes y pasa después, y se cierra con `npm test` y `npm run lint` en verde. La bitácora (`docs/bitacora-m4.md`, sección Seguridad) se actualiza al final.
