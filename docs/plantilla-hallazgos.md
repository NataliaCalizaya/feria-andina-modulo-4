# Hallazgos de la revisión cruzada

Equipo revisado: Feria Andina · Módulo 3

Equipo revisor: Reviewer senior (Antigravity) · 2026-11-30

## Hallazgos

| Dónde | Qué mirar | Hallazgo | Evidencia | Veredicto |
| --- | --- | --- | --- | --- |
| Componente · `Catalogo.tsx:31` | Key estable en listas | `key={index}` en el `map` de productos — AGENTS.md lo prohíbe explícitamente | `productos.map((producto, index) => (<li key={index}>` | 🟡 ajustar |
| Componente · `Catalogo.tsx:16` | Dependencias de `useEffect` | `cooperativaId` es prop pero no está en el array de dependencias de `useEffect` | `useEffect(() => { dispatch(cargarProductos(cooperativaId)); }, [])` | 🟡 ajustar |
| Endpoint · `rutas/productos.ts` | Validación y HTTP correcto | Validación completa en la puerta: 400 para `cooperativaId`/`pagina` inválidos, 404 para cooperativa inexistente | 5 tests de API pasan · `npm test` ✅ | ✅ aceptar |
| SQL · `servicios/productos.ts:12` | SQL parametrizado | Valores HTTP interpolados directamente en el string SQL en lugar de usar parámetros posicionales | `` `WHERE cooperativa_id = ${cooperativaId} LIMIT ${PRODUCTOS_POR_PAGINA} OFFSET ${offset}` `` | 🟡 ajustar |
| Tests · `api/tests/productos.test.ts` | Reglas de negocio | Los tests de API cubren validación y flujo feliz, pero no hay test que verifique que el servicio usa SQL parametrizado ni que la paginación devuelve la página correcta | No existe test para `listarProductos` directamente | 🟡 ajustar |
| Tests · `Catalogo.test.tsx` | Reglas de negocio en frontend | El test verifica render y llamada a fetch, pero no prueba que al cambiar `cooperativaId` se recarguen los productos | No existe `rerender` con distinto `cooperativaId` | 🟡 ajustar |
| Docs · `bitacora-m3.md` | Bitácora completa | La bitácora tiene solo la plantilla sin completar — AGENTS.md exige al menos 3 decisiones y 1 prueba de romper código | Archivo con todos los campos vacíos | 🟡 ajustar |


## Los dos hallazgos prioritarios
H-1: SQL interpolado en servicios/productos.ts     →  BLOQUEANTE para merge
H-2: key={index} en Catalogo.tsx                  →  BLOQUEANTE para merge

Ambos son incumplimientos literales y directos de AGENTS.md, no preferencias de estilo.

## Dos reglas nuevas para AGENTS.md

1. Nunca usar `key={index}` en listas renderizadas; usar siempre la propiedad `id` del dominio u otra clave estable única por ítem.

2. El servicio debe pasar valores como parámetros posicionales al cliente DB (`$1`, `?`, o `valores[]`); prohibido interpolar en el string SQL cualquier valor que provenga de HTTP, aunque haya sido convertido a número.
