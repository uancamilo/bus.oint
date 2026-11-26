# Fase 1: Cliente de la API y tiempo real

**Objetivo:** que la app pueda leer rutas, paradas, lugares y viajes del backend, y recibir los buses en vivo por WebSocket. Esta fase no construye la UI final.

**Requisito:** fase 0 aprobada.

## Fuente de verdad del backend

No inventes campos: cópialos de estos archivos.

- `server/src/http/schemas.ts`: respuestas de la API (`RouteSummary`, `RouteDetail`, `StopDetail`, etc.).
- `server/src/http/*.ts`: rutas y parámetros de cada endpoint. Ojo con los nombres: `/viajes` recibe `origenLat`, `origenLng`, `destinoLat`, `destinoLng` (más `origenNombre` y `destinoNombre`, opcionales).
- `server/src/simulation/bus-simulator.ts`: `BusState`, el bus que llega por WebSocket.
- `server/src/realtime/realtime-hub.ts`: protocolo del WebSocket (`welcome`, `subscribe`, `subscribed`, `buses`, `error`).
- Con el backend corriendo (`cd server && npm run dev`), `http://localhost:3000/docs` muestra la API completa.

Endpoints disponibles: `GET /rutas`, `GET /rutas/:id`, `GET /rutas/:id/buses`, `GET /paradas/cercanas`, `GET /paradas/:id`, `GET /paradas/:id/llegadas`, `GET /lugares`, `GET /viajes`, `GET /health` y el WebSocket `/tiempo-real`.

## Archivos a crear

1. **`src/types/api.ts`**: tipos TypeScript equivalentes a los esquemas del backend: rutas, paradas, llegadas, lugares, viajes (tramos `walk` y `bus`), `BusState` y los mensajes del WebSocket. No importes nada de `server/`: está fuera del `tsconfig` de la app y usa imports con extensión `.ts`.

2. **`src/api/config.ts`**: URL base de la API.
   - Si `process.env.EXPO_PUBLIC_API_URL` tiene valor, se usa ese valor, sin la `/` final.
   - Si no tiene valor y la plataforma es web, se usa `window.location.origin`. Así funciona en producción, donde el backend sirve la app.
   - En iOS o Android sin la variable, se lanza un error claro que diga cómo configurarla.
   - Exporta `API_URL` y `REALTIME_URL`. Esta última cambia `http` por `ws` y `https` por `wss`, y termina en `/tiempo-real`.

3. **`src/api/client.ts`**: una función por endpoint, por ejemplo `getRoutes()`, `getRoute(id)`, `getRouteBuses(id)`, `getNearbyStops(...)`, `getStop(id)`, `getStopArrivals(id)`, `searchPlaces(q)` y `planTrip(...)`.
   - Basadas en `fetch`, con un timeout de 10 s usando `AbortController`.
   - Si la respuesta no es 2xx, lanzan un `ApiError` con `status`, `code` y `message` (el backend responde `{ error, message }`).
   - `getRoutes()` guarda el resultado en memoria y no repite la petición durante la sesión, porque son 239 rutas que no cambian.

4. **`src/api/realtime.ts`**: conexión al WebSocket, sin React.
   - `createRealtimeConnection({ onBuses, onStatus })` devuelve `{ subscribe(routeIds), close() }`.
   - **Reconexión automática** con espera creciente (1 s, 2 s, 4 s… hasta 15 s). Al reconectar, vuelve a enviar la última suscripción. Render puede reiniciar el servicio en cualquier momento.
   - Respeta el límite `maxRoutes` que llega en el mensaje `welcome`.
   - Ignora los mensajes que no entienda, sin romper la app.
   - Estados: `'connecting' | 'open' | 'reconnecting' | 'closed'`.

5. **`src/hooks/use-live-buses.ts`**: `useLiveBuses(routeIds: string[])` devuelve `{ busesByRoute, status }`.
   - Abre una sola conexión mientras el componente esté montado y actualiza la suscripción cuando cambia `routeIds`.
   - Descarta los buses con `visible === false`, que van por un tramo a terminal y no se dibujan.
   - La cierra al desmontar.

6. **`.env.example`** en la raíz, explicando los dos casos de desarrollo:
   ```bash
   # Web en desarrollo (Metro corre en :8081 y la API en :3000)
   EXPO_PUBLIC_API_URL=http://localhost:3000
   # Celular con Expo Go (Android): usa la IP del computador en la red Wi-Fi
   # EXPO_PUBLIC_API_URL=http://192.168.x.x:3000
   ```
   Verifica que `.gitignore` ignore `.env` y `.env.local`, y no subas un `.env` real.

7. **`src/app/index.tsx` temporal**, solo para la auditoría. La fase 2 lo reemplaza. Debe mostrar:
   - el estado de la conexión del WebSocket;
   - el número de rutas que devuelve `GET /rutas`;
   - la primera ruta con `plannable: true` y, en vivo, cuántos buses visibles tiene y la posición (`lat`, `lng`) del primero, actualizada cada segundo.

## Criterios de aceptación

- [ ] Con `cd server && npm run dev` y `.env.local` con `EXPO_PUBLIC_API_URL=http://localhost:3000`, `npx expo start --web` muestra 239 rutas y buses que cambian de posición cada segundo.
- [ ] Si se apaga y se vuelve a prender el backend, la pantalla muestra `reconnecting` y luego vuelve a recibir buses sin recargar la página.
- [ ] Todos los tipos de `src/types/api.ts` coinciden con los esquemas del backend: ningún campo inventado ni faltante en lo que se usa.
- [ ] Sin `any` en `src/api` ni en `src/types`.
- [ ] `npx expo lint`, `npx tsc --noEmit` y `npx expo export -p web` pasan.
- [ ] No hay cambios en `server/`.

## Commit

```
feat(app): cliente de la API y conexión en tiempo real

Notas para la auditoría:
- ...
```
