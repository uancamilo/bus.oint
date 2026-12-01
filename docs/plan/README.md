# Plan: consolidar y desplegar bus.point para la presentación

**Objetivo:** que en la presentación (en menos de una semana) los usuarios prueben el prototipo en sus propios celulares, iPhone o Android, abriendo una URL o escaneando un QR, sin instalar nada y sin depender del Wi-Fi del salón.

## Quién hace qué

| Rol | Responsable | Qué hace |
| --- | --- | --- |
| Producto y decisiones | Juan Camilo | Aprueba el plan, crea las cuentas (Render), hace push y prueba en celulares |
| Planificación y auditoría | Claude | Escribe las instrucciones de cada fase y revisa lo implementado |
| Implementación | Antigravity | Escribe el código de cada fase siguiendo su archivo en `docs/plan/` |

## Decisiones tomadas

1. **No se hace merge de `PaoloFront`.** Esa rama usa SDK 58 sin Expo Router, JavaScript y datos inventados, y borra la estructura de `juan_camilo`. Se pasa su **diseño** (barra de búsqueda flotante, tarjeta inferior del bus, marcadores con rumbo, modo oscuro) a la estructura de `juan_camilo`, conectado al backend real. Paolo Jaramillo queda como coautor en los commits de la UI.
2. **La web es el canal principal.** Según la documentación de Expo, la app Expo Go de la App Store llega solo hasta el SDK 54, así que un iPhone no puede abrir este proyecto con Expo Go. La versión web funciona en cualquier celular con navegador.
3. **Una sola URL.** El backend de `server/` sirve también la versión web de la app. API, WebSocket, `/demo` y `/docs` quedan en el mismo dominio: sin problemas de CORS y con `wss://` automático.
4. **Hosting gratuito: Render, plan `free`.** Da 0.1 CPU y 512 MB de RAM, acepta WebSocket y tiene disco efímero. Se duerme tras 15 minutos sin tráfico y tarda cerca de un minuto en despertar. Medido en local: el backend usa unos 185 MB de RAM y planifica un viaje en menos de 30 ms.
5. **Se trabaja directamente en la rama `juan_camilo`, con un commit por fase.** `main` es la rama publicada: Render despliega desde ella, y `juan_camilo` llega a `main` con un pull request (decidido el 2026-12-01).

## Arquitectura del despliegue

```
 Celular (Safari / Chrome)
        │  https://<servicio>.onrender.com
        ▼
 ┌──────────── Render (plan free, contenedor Docker) ────────────┐
 │ Fastify (server/)                                             │
 │   /            → app web exportada con `expo export -p web`   │
 │   /rutas, /paradas, /viajes, /lugares, /health → API REST     │
 │   /tiempo-real → WebSocket (buses en vivo)                    │
 │   /demo, /docs → mapa de prueba y Swagger (ya existen)        │
 └───────────────────────────────────────────────────────────────┘
```

## Fases

| Fase | Archivo | Resultado | Prioridad |
| --- | --- | --- | --- |
| 0 | [fase-0-preparacion.md](fase-0-preparacion.md) | App en SDK 58, sin la plantilla, dependencias instaladas | Obligatoria |
| 1 | [fase-1-cliente-api.md](fase-1-cliente-api.md) | Cliente de la API y conexión en tiempo real | Obligatoria |
| 2 | [fase-2-ui-seguimiento.md](fase-2-ui-seguimiento.md) | UI de Paolo funcionando con buses reales en vivo | Obligatoria |
| 3 | [fase-3-docker-web.md](fase-3-docker-web.md) | Imagen Docker que sirve la app y la API en una URL | Obligatoria |
| 4 | [fase-4-render.md](fase-4-render.md) | Prototipo publicado en Render y guion de la presentación | Obligatoria |
| 5 | Se escribe si queda tiempo | Paradas cercanas y llegadas dentro de la app | Opcional |
| 6 | Se escribe si queda tiempo | Planificador "¿A dónde vas?" dentro de la app | Opcional |

Mientras no existan las fases 5 y 6, la app enlaza a `/demo`, que ya tiene el planificador y las llegadas a cada parada.

## Protocolo para Antigravity

1. **Lee primero `AGENTS.md`.** Para cualquier API de Expo o React Native, consulta la documentación de la versión instalada (`https://docs.expo.dev/versions/v58.0.0/` desde la fase 0) y no confíes en lo que recuerdas.
2. **Una fase a la vez.** Implementa solo lo que pide el archivo de la fase. Si algo del archivo no se puede hacer o conviene hacerlo distinto, no improvises: explícalo en las notas del commit.
3. **Un commit por fase en `juan_camilo`**, con el mensaje que indica cada archivo (Conventional Commits en español, como el historial). En el cuerpo del commit agrega una sección `Notas para la auditoría` con las desviaciones, las decisiones y cómo probar.
4. **No hagas push.** Juan Camilo decide cuándo se sube.
5. **No empieces la fase siguiente** hasta que la auditoría de la fase actual quede aprobada.
6. **Instala dependencias de la app solo con `npx expo install`**, y solo las que pide la fase.
7. **No crees ni edites `ios/` ni `android/`.**
8. **Antes del commit corre los comandos de verificación de la fase**, y todos deben pasar.

## Protocolo de auditoría (Claude)

Por cada fase, Claude revisa el commit (`git show`), corre los comandos de verificación, prueba lo que indican los criterios de aceptación y escribe `docs/plan/auditorias/fase-N.md` con:

- **Veredicto:** aprobada, o aprobada con correcciones, o rechazada.
- **Hallazgos** clasificados como *Bloqueante* (impide seguir), *Importante* (se corrige antes de la presentación) o *Menor* (opcional).

Antigravity corrige los hallazgos en un commit `fix(...)` y la fase se vuelve a auditar.

## Riesgos conocidos

| Riesgo | Mitigación |
| --- | --- |
| Render se duerme tras 15 min sin tráfico entrante (despertar tarda 1 a 2 min) | Abrir la URL 10 min antes de presentar y dejar una pestaña abierta. Solo cuentan los mensajes que llegan al servidor, así que la app reenvía su suscripción cada 5 min (auditoría de la fase 4, parte A) |
| Cada push a `main` redespliega y reinicia el servicio | No hacer push a `main` ni fusionar pull requests el día de la presentación. Los push a `juan_camilo` no despliegan |
| 0.1 CPU puede volver lento el arranque | La red (`network.json`) se genera al construir la imagen, no al arrancar. Se audita con `docker run --cpus=0.1 --memory=512m` |
| Disco efímero: la caché de búsquedas se pierde al reiniciar | Los 74 lugares conocidos funcionan sin internet. Ensayar las búsquedas externas el mismo día |
| OpenStreetMap (Nominatim) limita las consultas si muchos buscan a la vez | El backend ya cae a los resultados locales |
| Render puede reiniciar el servicio en cualquier momento | La app reconecta el WebSocket sola (fase 1) |
| Falla Render el día de la presentación | Plan B: backend en el portátil y celulares conectados a la zona Wi-Fi de un celular (`server/README.md`) |
