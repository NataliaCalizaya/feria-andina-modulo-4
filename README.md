# Feria Andina - Módulo 4

Proyecto integrado con arquitectura en capas en español (`rutas`, `validaciones`, `controladores`, `servicios`, `db`, `errores`, `tipos`) respaldada por `api/data/catalogo.json`.

## Preparar el proyecto

```bash
npm install
```

## Comandos

```bash
npm test
npm run lint
npm run dev
```

`npm run dev` inicia el backend en `http://localhost:3001` y el frontend en `http://localhost:5173`.

## Endpoints disponibles

- `GET /productos?cooperativaId=10&pagina=1` → devuelve `{ productos, pagina, porPagina }` con productos activos de la cooperativa (`id`, `nombre`, `unidad_medida`, `precio`, `stock`).
- `POST /pedidos` → valida cooperativa activa, cliente, pertenencia de productos y stock en transacción con rollback ante errores (`201 Created`).

## Documentación y pruebas

- `docs/contrato-api.md`: contrato actualizado de `GET /productos` y `POST /pedidos`.
- `docs/checklist-revision.md`: tablas de revisión.
- `docs/consigna-revision-cruzada.md`: consigna del trabajo en equipos.
- `docs/bitacora-m3.md`: bitácora de decisiones y pruebas.
- `docs/plantilla-hallazgos.md`: registro de hallazgos.
- `postman/Feria-Andina-Modulo-4.postman_collection.json`: colección de requests para probar `/productos` y `/pedidos`.
