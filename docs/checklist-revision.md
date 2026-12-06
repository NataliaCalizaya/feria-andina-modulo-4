# Checklist de revisión cruzada

## Componente React

| Qué mirar | Señal de alarma | Evidencia |
| --- | --- | --- |
| Tipos | `any`, `as unknown as`, props sin tipo, tipos duplicados | Archivo y línea |
| Estado | Datos derivados guardados, estado compartido sin necesidad | Flujo de datos |
| Efectos | `useEffect` sin dependencias o con dependencias faltantes | Dependencias y comportamiento |
| Listas | `key={index}` en listas que pueden cambiar | Identidad del elemento |
| Accesibilidad | Imágenes sin `alt`, controles no semánticos, errores no anunciados | HTML renderizado |
| Convenciones | Nombres, ubicación o estilos que contradicen `AGENTS.md` | Regla incumplida |

## Endpoint

| Qué mirar | Señal de alarma | Evidencia |
| --- | --- | --- |
| Validación | Query params no válidos tratados como error interno | Respuesta HTTP |
| Capas | Ruta con SQL o servicio que conoce HTTP | Dependencias |
| HTTP | `500` para datos inválidos, mensajes internos al cliente | Test o respuesta |
| SQL | Valores concatenados dentro de la consulta | Texto SQL |
| Tests | Solo caso feliz, sin regla de negocio | Casos cubiertos |
| Docs | Endpoint o respuesta no documentados | README o contrato |

## Veredicto

- **Aceptar:** se entiende, respeta las reglas y tiene evidencia.
- **Ajustar:** la idea sirve, pero hay que corregir un detalle.
- **Descartar:** no entiende el proyecto, agrega riesgo o cambia el contrato sin justificación.
