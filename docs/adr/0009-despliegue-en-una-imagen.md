# ADR-0009: Una sola imagen para la web y la API, en un plan gratuito

- **Estado:** Aceptado
- **Fecha:** 2026-12-20

## Contexto
La demostración pública debe costar 0 y responder sin que el visitante espere minutos. La cookie de sesión es
`SameSite=Strict` (ADR-0008), así que la web y la API deben compartir sitio.

Medimos la aplicación en Docker con los límites de CPU de cada plan:

| CPU | Arranque | Inicio de sesión (BCrypt 12) |
|---|---|---|
| 0,1 (Render gratuito) | 205 s | 6–12 s |
| 1 | 20 s | 0,7–1,3 s |
| 2 (Cloud Run durante el arranque) | 14 s | 0,6–1,3 s |

## Decisión
- **Una imagen de Docker**: Spring Boot entrega la web compilada de Angular junto con la API.
- **Render** (plan gratuito) para la aplicación, con un ping periódico que evita que se duerma.
- **Neon** (plan gratuito) para PostgreSQL, porque el de Render se borra a los 30 días.
- En ese entorno, **BCrypt con coste 10**, el mínimo que recomienda OWASP: el inicio de sesión baja a 2–5 s.
  El valor por defecto sigue siendo 12.

La imagen no depende de Render: solo necesita variables de entorno, y lo específico está en el perfil `render`.

## Alternativas consideradas
- **Google Cloud Run:** más rápido, pero exige una cuenta de facturación y no encontramos un tope automático de gasto, solo alertas.
- **Web y API por separado** (por ejemplo, una CDN y un servidor): habría que relajar `SameSite` o pagar un dominio propio.
- **Imagen nativa (GraalVM):** arrancaría mucho antes, pero alarga y complica la compilación, y obliga a mantener
  configuración para la reflexión de Hibernate. Es la opción a retomar si el arranque llegara a ser un problema.

## Consecuencias
- (+) Un único despliegue, sin CORS en producción y sin coste.
- (+) El CI ejecuta los recorridos E2E sobre la misma imagen que se despliega.
- (−) Tras un despliegue o un reinicio de Render, la aplicación tarda unos 3 minutos en responder.
- (−) Una instancia: el límite de intentos de inicio de sesión vive en memoria y se reinicia con ella.
