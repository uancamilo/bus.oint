# Auditoría de la Fase 1 (y de las correcciones de la Fase 0)

- **Commits auditados:**
  - `3fb3a61 fix(app): correcciones de la auditoría de la fase 0`
  - `0f4e4d1 feat(app): cliente de la API y conexión en tiempo real`
- **Auditor:** Claude
- **Fecha:** 2026-11-26
- **Veredicto:**
  - Correcciones de la Fase 0: ✅ **aprobadas**.
  - Fase 1: ✅ **aprobada con una corrección importante** (H1), que se hace antes de empezar la Fase 2.

## Correcciones de la Fase 0

Las cuatro quedaron bien:

- **H1:** `@expo/vector-icons` instalado, junto con `expo-font`, que es su dependencia.
- **H2:** `name` es `bus.point` y `slug` es `bus-point`. El navegador ya muestra "bus.point" en la pestaña.
- **H3:** `expo` está en `~58.1.0`.
- **H4:** se quitó `reset-project`.
- `expo-doctor` pasa 20/20.

## Verificaciones de la Fase 1

| Verificación | Resultado |
| --- | --- |
| `npm ci`, `npx expo lint`, `npx tsc --noEmit`, `npm run format:check` | ✅ |
| `npx expo install --check` y `npx expo-doctor` (20/20) | ✅ |
| Sin `any` en `src/api`, `src/types` ni `src/hooks` | ✅ |
| `src/types/api.ts` frente a `server/src/http/schemas.ts`, `trips.ts`, `places.ts` y `bus-simulator.ts` | ✅ Campos y parámetros coinciden, sin inventados ni faltantes |
| En vivo (backend en :3000, Expo web en :8080): estado `open`, 239 rutas y la ruta 6 con 10 buses moviéndose | ✅ |
| Backend apagado → `reconnecting`; backend encendido → `open` en unos 9 s y buses en movimiento, sin recargar | ✅ |
| **Backend congelado 20 s (`kill -STOP`)**, que equivale a una conexión muerta sin cierre | ❌ Ver H1 |
| Sin cambios en `server/` ni `data/`; `.env.local` ignorado por Git | ✅ |

## Lo que está bien

- Los tipos son una copia fiel de los esquemas del backend, y los parámetros (`origenLat`, `radio`, `proximos`, `externo`, `limite`…) coinciden con los del servidor.
- `requestJson` cubre el timeout de 10 s también mientras se lee el cuerpo de la respuesta y convierte el `{ error, message }` del backend en `ApiError`.
- `getRoutes()` deduplica las peticiones simultáneas y no deja en caché una petición fallida.
- `realtime.ts` valida cada mensaje antes de usarlo, ignora lo desconocido, respeta `maxRoutes`, reenvía la suscripción después del `welcome` y no deja temporizadores vivos al cerrar.
- `useLiveBuses` abre una sola conexión, actualiza la suscripción sin reconectar y filtra los buses con `visible: false`.

## Hallazgos

### H1. No detecta una conexión muerta · Importante

**Qué pasa:** si la conexión queda abierta pero deja de llegar información, la app sigue en `open` con los buses quietos y no intenta reconectar. Se reprodujo congelando el backend 20 s: la pantalla siguió en `open` y la posición del bus no cambió.

**Por qué importa para la presentación:** es lo que pasa en un celular que bloquea la pantalla, cambia de Wi-Fi a datos o pierde señal un momento. El navegador puede mantener el socket "abierto" durante minutos, y el usuario vería buses detenidos sin ningún aviso.

**Corrección** (en `src/api/realtime.ts`):

1. **Guardar la hora del último mensaje recibido.** Mientras haya rutas suscritas, el servidor envía `buses` cada `tickMs` (1 s).
2. **Watchdog:** si hay rutas suscritas y no llega ningún mensaje en `max(10 s, 5 × tickMs)`, forzar la reconexión:
   - quitar los handlers del socket actual;
   - intentar `close()`;
   - poner `socket = null`;
   - llamar a `scheduleReconnect()`.

   No esperes el evento `close`: en una conexión muerta puede tardar mucho en llegar. Sin rutas suscritas el watchdog no se arma, porque el servidor no envía nada.
3. **Al volver a la app:** escuchar `AppState` de `react-native`, que en web usa la visibilidad de la página. Al pasar a `active`, si el último mensaje es más viejo que el límite, reconectar de inmediato. Quitar el listener en `close()`.

**Criterio de aceptación:** con la ruta suscrita, `kill -STOP <pid del backend>` hace que el estado pase a `reconnecting` en 15 s o menos. Después de `kill -CONT`, vuelve a `open` y los buses se mueven otra vez.

### H2. Reconexión acelerada si el servidor acepta y cierra de inmediato · Menor

Hoy `reconnectAttempt` vuelve a 0 en cuanto el socket se abre. Si un proxy acepta la conexión y la cierra enseguida (puede pasar con Render mientras el servicio despierta), la app reintenta cada segundo sin aumentar la espera.

**Corrección:** reiniciar `reconnectAttempt` al recibir el `welcome`, no en `onopen`.

### H3. Las posiciones viejas siguen visibles mientras reconecta · Nota para la Fase 2

Mientras el estado es `reconnecting`, `useLiveBuses` sigue devolviendo las últimas posiciones. Está bien, porque así el mapa no queda vacío, pero la Fase 2 debe mostrar el aviso de reconexión que ya pide su plan.

**Opcional:** exponer `lastUpdateAt` en el hook, para mostrar "actualizado hace N s".

### H4. `.env.local` queda dentro de la versión exportada · Nota para la Fase 3

Se comprobó que un `npx expo export -p web` local incluye `http://localhost:3000` en el bundle si existe `.env.local`. Sin ese archivo, la app usa el mismo origen, como se espera.

En Docker no debería pasar, porque `.dockerignore` excluye `.env*`. Se agregó un criterio a la Fase 3 para comprobarlo.

## Para Antigravity

Antes de empezar la Fase 2, haz **un commit** con H1 y H2:

```
fix(app): correcciones de la auditoría de la fase 1

- Watchdog de conexión muerta y reconexión al volver a la app (H1)
- La espera entre reintentos se reinicia al recibir welcome (H2)
```

Verificación:

- `npx expo lint`, `npx tsc --noEmit`, `npm run format:check` y `npx expo export -p web` pasan.
- Se cumple el criterio de H1 (`kill -STOP` / `kill -CONT`) con la pantalla temporal de la Fase 1.
