# Fase 3: Una sola URL (el backend sirve la app web) e imagen Docker

**Objetivo:** una imagen Docker que, al arrancar, sirva en el mismo puerto la app web exportada, la API, el WebSocket, `/demo` y `/docs`, y que funcione con los recursos del plan gratuito de Render (0.1 CPU y 512 MB de RAM).

**Requisito:** fase 2 aprobada.

## 1. El backend sirve la app web (`server/`)

1. **Dependencias:**
   - Instala `@fastify/static` en `server/` (`cd server && npm install @fastify/static`).
   - Pasa `tsx` de `devDependencies` a `dependencies`, porque `npm start` lo usa en producción.

2. **Configuración** (`server/src/config.ts`): agrega `webDistDir`, que toma `process.env.WEB_DIST_DIR` o, por defecto, `path.resolve(SERVER_ROOT, '../dist')` (la salida de `npx expo export -p web` en la raíz).

3. **`buildApp`** (`server/src/app.ts`): agrega la opción `webDistDir?: string` y pásala desde `server.ts`.
   - **Si la carpeta existe y tiene `index.html`:** registra `@fastify/static` con `root: webDistDir` y `prefix: '/'`, después de todas las rutas de la API, y agrega el fallback de SPA. Con `setNotFoundHandler`, una petición `GET` que acepte `text/html` y no sea de la API (`/rutas`, `/paradas`, `/viajes`, `/lugares`, `/tiempo-real`, `/health`, `/docs`, `/demo`) recibe `index.html`. Cualquier otra recibe el 404 JSON de siempre (`{ error, message }`).
   - **Si no existe:** se mantiene el comportamiento actual, en el que `/` redirige a `/demo`. Así `npm run dev` sigue funcionando sin compilar la app.
   - Mueve la redirección de `/` en `server/src/http/demo.ts` para que solo se registre cuando no hay app web.
   - Los archivos con hash en `dist/_expo/static/` llevan `Cache-Control: public, max-age=31536000, immutable`, e `index.html` lleva `no-cache`.

4. **WebSocket estable** (`server/src/http/realtime.ts` y `realtime-hub.ts`):
   - Envía un `ping` cada 30 s a cada socket y cierra los que no respondan con `pong`. Es lo que recomienda Render, y libera conexiones muertas.
   - El temporizador del ping se detiene cuando no quedan clientes, igual que el de la simulación.

5. **Apagado limpio** (`server/src/server.ts`): al recibir `SIGTERM` o `SIGINT`, llama a `app.close()` y termina el proceso. Render envía `SIGTERM` en cada despliegue.

6. **Tests** (`server/src/app.test.ts` o un archivo nuevo):
   - Con un `webDistDir` temporal que tenga `index.html`, `GET /` y `GET /cualquier/ruta` (con `Accept: text/html`) devuelven ese HTML.
   - `GET /rutas/no-existe` sigue devolviendo el 404 JSON.
   - Sin `webDistDir`, `GET /` redirige a `/demo`.

## 2. Imagen Docker (raíz del repositorio)

**`Dockerfile`** en dos etapas, con `node:24-slim` en ambas:

1. **Etapa `web`:**
   - Copia `package.json` y `package-lock.json`, corre `npm ci` y luego copia lo que necesita la app: `app.json`, `tsconfig.json`, `eslint.config.js`, `src/`, `assets/` y `scripts/` si hace falta.
   - Corre `npx expo export -p web` **sin** `EXPO_PUBLIC_API_URL`, para que la app use el mismo origen.

2. **Etapa final:**
   - `WORKDIR /app/server`.
   - Copia `server/package*.json`, corre `npm ci --omit=dev` y luego copia `server/` y `data/` (en `/app/data`).
   - Corre `npm run data:build` **durante la construcción**, para que el arranque con 0.1 CPU no tenga que generar la red.
   - Copia `dist/` de la etapa `web` a `/app/dist`.
   - Variables:
     ```
     NODE_ENV=production
     HOST=0.0.0.0
     PORT=10000
     WEB_DIST_DIR=/app/dist
     DB_FILE=/tmp/bus-point.sqlite
     LOG_LEVEL=warn
     ```
   - Corre como el usuario `node`.
   - `CMD ["node", "--import", "tsx", "src/server.ts"]` (sin `npm start`, para no repetir `ensure-data` ni gastar memoria en npm).
   - `EXPOSE 10000`.

**`.dockerignore`:** `node_modules`, `server/node_modules`, `.git`, `.expo`, `dist`, `data/processed`, `server/var`, `ios`, `android`, `.env*` y `docs`.

## 3. Documentación

En `server/README.md`, agrega una sección corta **"Docker"** con cómo construir y correr la imagen.

## Criterios de aceptación

Claude los comprueba en la auditoría:

- [ ] `docker build -t bus-point .` termina sin errores.
- [ ] `docker run --rm --cpus=0.1 --memory=512m -p 3000:10000 bus-point` responde `GET /health` con 200 en **menos de 60 s** desde que arranca.
- [ ] En `http://localhost:3000`, la app web carga, se puede seguir una ruta y los buses se mueven. `/demo` y `/docs` siguen funcionando.
- [ ] Al recargar en una ruta de la app, se sirve `index.html` y no un 404.
- [ ] El bundle de la imagen no contiene `localhost:3000`, es decir, no se coló un `.env.local` (`docker run --rm bus-point sh -c "grep -rl localhost:3000 /app/dist || echo limpio"`).
- [ ] Con 0.1 CPU, `docker stats` muestra menos de 400 MB de memoria con la app abierta en dos pestañas.
- [ ] `cd server && npm test && npm run typecheck` pasan.
- [ ] `npm run dev` en `server/`, sin `dist/`, sigue funcionando como antes (`/` redirige a `/demo`).
- [ ] En la raíz pasan `npx expo lint` y `npx tsc --noEmit`.

## Commit

```
feat(deploy): servir la app web desde el backend e imagen Docker

Notas para la auditoría:
- ...
```
