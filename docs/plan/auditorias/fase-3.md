# Auditoría de la Fase 3 (y de las correcciones de la Fase 2)

- **Commits auditados:**
  - `fd37da4 fix(app): correcciones de la auditoría de la fase 2`
  - `70d4e0f feat(deploy): servir la app web desde el backend e imagen Docker`
- **Auditor:** Claude
- **Fecha:** 2026-11-27
- **Veredicto:**
  - Correcciones de la Fase 2: ✅ **aprobadas**.
  - Fase 3: ✅ **aprobada**. Se puede empezar la Fase 4. Hay una corrección menor recomendada (H1), visible para los testers.

## Correcciones de la Fase 2

Probadas en la app servida por el contenedor (`http://localhost:3000`) a 375 × 812.

| Corrección | Resultado |
| --- | --- |
| H1: "Dejar de seguir" tras 20 s de seguimiento | ✅ El mapa se quedó en zoom 16 y en la misma posición durante 6 s |
| H1: cerrar la tarjeta mientras se sigue un bus | ✅ Igual: zoom 16, sin salto |
| H1: "Recentrar" y tocar otro bus siguen moviendo la cámara | ✅ "Recentrar" llevó el mapa a zoom 13 |
| H1: si el bus desaparece, se cierra la tarjeta | ✅ Revisado en el código. El prefijo `${routeId}-` es seguro porque los ids de ruta son numéricos |
| H2: 5 rutas seguidas a 375 px | ✅ Con códigos largos (`195ii`, `193ii`, `300 DIR-80`), los 5 chips se ven en dos filas. El botón de modo oscuro queda debajo de la cabecera |
| H3: "Cómo llegar" en una pestaña nueva | ✅ El bundle llama a `window.open(url, "_blank", "noopener")`. El navegador integrado de Claude abre esas ventanas en la misma pestaña, así que la pestaña nueva solo se vio en la prueba de Antigravity |

## Verificaciones de la Fase 3

| Criterio | Resultado |
| --- | --- |
| `npx expo lint`, `npx tsc --noEmit`, `npm run format:check` en la raíz | ✅ |
| `cd server && npm test && npm run typecheck` | ✅ 53/53 |
| `docker build -t bus-point .` | ✅ También sin caché (`--no-cache`), como lo hará Render: 1 min 35 s. Imagen de 575 MB |
| `/health` responde 200 en menos de 60 s con `--cpus=0.1 --memory=512m` | ✅ **38 s** (37, 38 y 39 s en tres arranques, medido desde fuera del contenedor). Ver H2 |
| La app carga en `http://localhost:3000`, se siguen rutas y los buses se mueven | ✅ 5 rutas y 56 buses en vivo, sin errores en la consola |
| `/demo`, `/docs` y `/docs/json` | ✅ 200 |
| Recargar en una ruta de la app sirve `index.html` | ✅ `/seguir/190` devuelve `index.html`. Ver H3 |
| 404 JSON para la API y para peticiones que no piden HTML | ✅ `/rutas/no-existe` y `/cualquier/ruta` con `Accept: application/json` |
| Caché | ✅ `immutable` en `/_expo/static/` y `no-cache` en `/`, `/index.html` y el fallback |
| El bundle no contiene `localhost:3000` | ✅ `limpio` |
| Memoria con 2 pestañas abiertas (rutas 190 y 304) | ✅ `docker stats`: 89 MiB; pico de RSS del proceso: 137 MB |
| Ping/pong del WebSocket | ✅ Las dos pestañas siguieron conectadas más de 60 s, sin aviso de reconexión. El test cubre el cierre de sockets muertos |
| Apagado limpio | ✅ `docker stop` termina al instante con código 0 |
| Corre como el usuario `node` | ✅ `uid=1000(node)` |
| `npm run dev` sin `dist/` | ✅ `GET /` → 302 a `/demo` |
| Binarios para `linux/x64` en los lockfiles (Render construye en x64; aquí se construyó en arm64) | ✅ `@esbuild/linux-x64` y `lightningcss-linux-x64-gnu` están en los lockfiles |

## Lo que está bien

- El fallback de la SPA y los prefijos de la API están en un solo lugar (`API_PREFIXES`), con tests para cada caso.
- `/` solo redirige a `/demo` cuando no hay app compilada, así que el modo de desarrollo no cambió.
- El ping se detiene cuando no quedan clientes, igual que la simulación, y el test usa sockets falsos sin depender de la red.
- El apagado tiene guardia contra señales repetidas.
- La imagen no hereda `.env.local`: `.dockerignore` excluye `.env*` y la etapa `web` no copia archivos de entorno.

## Hallazgos

### H1. Dos rutas seguidas pueden tener el mismo color · Menor (recomendada)

**Qué pasa:** `getRouteColor` elige el color con un hash del id de la ruta, entre 10 colores. Con 5 rutas seguidas, la probabilidad de que dos tengan el mismo color es del 70 %; con 3 rutas, del 28 %. En la prueba, 190 y 300 DIR-80 salieron moradas, y sus trazados no se distinguían en el mapa.

**Corrección:** asigna el color según el orden en que se siguen las rutas. Cada ruta nueva recibe el primer color de `ROUTE_PALETTE` que no esté usando otra ruta seguida, y lo conserva mientras se siga. Los chips, los trazados, los marcadores y la tarjeta deben usar ese mismo color.

**Criterio de aceptación:** al seguir 190, 304, 195ii, 193ii y 300 DIR-80, los 5 chips tienen colores distintos. Al quitar una ruta y agregar otra, las demás no cambian de color.

### H2. El servidor tarda 38 s en arrancar con 0.1 CPU · Menor (opcional)

**Qué pasa:** cumple el criterio (menos de 60 s), pero el reporte de Antigravity decía "menos de 10 s". Medido por partes dentro del contenedor con 0.1 CPU:

| Paso | Tiempo |
| --- | --- |
| Importar `app.ts` con `tsx` (compila TypeScript en cada arranque) | 25,6 s |
| Importar el mismo código ya compilado a JavaScript | 11,6 s |
| De eso, solo cargar Fastify y sus plugins | 7,4 s |
| Arranque completo con `node --experimental-transform-types` en vez de `tsx` | 30 s |

En Render, cada vez que el servicio despierta se suma este tiempo al de la instancia.

**Decisión:** no se cambia antes de la presentación. La guía de la Fase 4 ya dice que se abra la URL 10 minutos antes; actualicé allí el tiempo estimado a 1 o 2 minutos.

Si después hace falta, la opción con más ganancia es compilar el servidor con `tsc` durante la construcción de la imagen. Debe conservar la estructura de `src/`, porque `config.ts` y `demo.ts` resuelven rutas con `import.meta`. Así se ahorran unos 14 s.

**Para los reportes:** al dar un tiempo, indica cómo se midió (desde `docker run` hasta el primer 200, consultando desde fuera del contenedor). Si se consulta `/health` desde dentro del contenedor, el proceso que consulta compite por la misma 0.1 CPU y el número sale mal.

### H3. Una ruta desconocida muestra "Unmatched Route" en inglés · Menor (opcional)

**Qué pasa:** el fallback funciona, pero la app solo tiene la pantalla `/`, así que cualquier otra ruta muestra la pantalla por defecto de Expo Router en inglés ("Unmatched Route", "Go back", "Sitemap"). Solo pasa si alguien escribe mal la URL, porque el QR apunta a la raíz.

**Corrección:** agrega `src/app/+not-found.tsx` que lleve al mapa, por ejemplo redirigiendo a `/`. Confirma la API en la documentación de Expo Router para el SDK 58 antes de escribirla.

### H4. `chown -R` en el `Dockerfile` duplica unos 87 MB · Nota

`RUN npm run data:build && chown -R node:node /app` crea una capa nueva con una copia de `node_modules` y `data/`. No afecta el funcionamiento ni la memoria, solo el tamaño de la imagen (575 MB) y el tiempo de subida en Render.

El servidor no escribe dentro de `/app`, porque la base va en `/tmp`, así que el `chown` sobra. Si se toca el `Dockerfile` por otra razón, quítalo. Si alguna vez hace falta, usa `COPY --chown=node:node`.

### H5. `HEAD` a una ruta de la app devuelve 404 · Nota

El fallback solo atiende `GET`. Los navegadores usan `GET`, así que no afecta a los testers. No requiere cambios.

## Para Antigravity

Antes de la Fase 4, haz **un commit** con H1 y, si quieres, H3:

```
fix(app): correcciones de la auditoría de la fase 3

- Cada ruta seguida tiene un color distinto (H1)
- Las rutas desconocidas llevan al mapa (H3)
```

Verificación:

- `npx expo lint`, `npx tsc --noEmit`, `npm run format:check` y `npx expo export -p web` pasan.
- Se cumple el criterio de aceptación de H1 en el navegador a 375 × 812.

Después sigue con la **Parte A** de `docs/plan/fase-4-render.md`. Ese archivo tiene dos cambios de esta auditoría: el tiempo de despertar en la guía de la presentación y un criterio nuevo sobre la compresión del bundle.
