# Feria Andina - Módulo 3

## Objetivo
Revisar código generado con IA antes de incorporarlo al repositorio.

## Stack
React, TypeScript, Redux Toolkit, Node, Express, SQL, Vitest, Testing Library y Supertest.

## Reglas
- Usar TypeScript estricto, nombres del dominio en español y props tipadas.
- Separar rutas, servicios y acceso a datos; mantener los datos en `api/data/`.
- Validar `cooperativaId` y `pagina` en la puerta y responder `{ error }` con HTTP correcto.
- Usar SQL parametrizado y seleccionar solo las columnas que consume el frontend.
- Usar Redux para datos compartidos; el thunk debe manejar carga, éxito y error.
- Incluir dependencias completas en `useEffect` y no guardar datos derivados en estado.
- Usar hooks tipados, keys estables, CSS Modules y HTML accesible (`alt`, roles).
- Mantener tests de API, componente y reglas de negocio; no probar solo el render.
- Mantener documentación del contrato y decisiones en `docs/`.

## Revisión y entrega
- Primero entender y revisar; no modificar archivos durante el análisis inicial.
- Cada hallazgo debe incluir evidencia y veredicto: `aceptar`, `ajustar` o `descartar`.
- Proteger el cambio con un test, aplicar el cambio mínimo y volver a verificar.
- Ejecutar `npm test` y `npm run lint` antes de aceptar cambios.
- Registrar al menos tres decisiones y una prueba de romper código en la bitácora.

## No hacer
- No aceptar `any`, `key={index}` ni props o respuestas sin tipo.
- No concatenar valores recibidos por HTTP dentro de SQL.
- No agregar dependencias sin justificarlo.
