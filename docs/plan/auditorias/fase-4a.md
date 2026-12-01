# Auditoría de la Fase 4, parte A (y de las correcciones de la Fase 3)

- **Commits auditados:**
  - `d9e37b2 fix(app): correcciones de la auditoría de la fase 3`
  - `05d53d5 chore(deploy): blueprint de Render, guía de la presentación y QR`
- **Auditor:** Claude
- **Fecha:** 2026-11-27
- **Veredicto:**
  - Correcciones de la Fase 3: ✅ **aprobadas**.
  - Fase 4, parte A: ✅ **aprobada con correcciones**. Hay dos correcciones importantes (H1 y H2), y las dos afectan el día de la presentación. Se hacen antes de la parte B (push y despliegue).
  - Correcciones (`a62ae2b`): ✅ **aprobadas** el 2026-11-27. Se puede hacer la parte B. Ver la sección final.

## Correcciones de la Fase 3

Probadas en la imagen Docker reconstruida, con `--cpus=0.1 --memory=512m`, a 375 × 812.

| Corrección | Resultado |
| --- | --- |
| H1: 190, 304, 195ii, 193ii y 300 DIR-80 con colores distintos | ✅ Naranja, azul, morado, verde y rojo. Los trazados y los marcadores usan el mismo color que su chip |
| H1: quitar una ruta y agregar otra | ✅ Al quitar 304 y agregar 250AH, las otras cuatro conservaron su color y 250AH tomó el azul que quedó libre |
| H3: ruta desconocida | ✅ `/seguir/190` redirige a `/` y muestra el mapa |

## Verificaciones de la parte A

| Verificación | Resultado |
| --- | --- |
| `npx expo lint`, `npx tsc --noEmit`, `npm run format:check` | ✅ |
| Sin cambios en `server/`, `package.json` ni `package-lock.json` | ✅ |
| `docker build` y arranque con 0.1 CPU | ✅ `/health` en 38 s, 87 MiB |
| `render.yaml` frente a la [especificación de Blueprint](https://render.com/docs/blueprint-spec) | ✅ Todos los campos y valores son válidos (`virginia` es una región válida). Por defecto, Render usa `./Dockerfile`, la raíz del repositorio como contexto y `autoDeployTrigger: commit`, es decir, **cada push a `juan_camilo` redespliega** |
| `node scripts/qr.mjs https://bus-point.onrender.com` | ✅ PNG de 600 × 600. Decodificado con `jsQR`: `https://bus-point.onrender.com/` |
| `scripts/qr.mjs` sin URL o con `ftp://x` | ✅ Muestra el uso o el error, y termina con código 1 |
| README de la raíz | ✅ Completo: URL pendiente, cómo correrlo en local y con Docker, despliegue, QR y créditos |
| `docs/presentacion.md` | ⚠️ Ver H1, H2 y H3 |

## Hallazgos

### H1. El servicio puede dormirse aunque haya una pestaña abierta · Importante

**Qué pasa:** la guía dice que una pestaña abierta mantiene el servicio despierto "porque los mensajes del WebSocket cuentan como tráfico". La [documentación del plan gratuito](https://render.com/docs/free) dice que Render duerme el servicio tras 15 minutos sin tráfico **entrante**: peticiones HTTP o mensajes que llegan por un WebSocket abierto.

La app solo le envía mensajes al servidor al conectarse y al cambiar las rutas seguidas. Los buses van del servidor al cliente, así que no cuentan. Los `pong` de la Fase 3 son tramas de control, y la documentación no dice que cuenten.

Si pasan 15 minutos sin que nadie abra la app ni cambie rutas, el servicio se duerme en plena presentación. Despertarlo tarda 1 a 2 minutos.

**Corrección:**

1. En `src/api/realtime.ts`, mientras el socket esté abierto, reenvía la suscripción actual cada **5 minutos**. Usa el mismo mensaje `subscribe` con las rutas vigentes, aunque la lista esté vacía; el servidor lo trata como una suscripción repetida y no cambia nada.
   - El temporizador se detiene al cerrar o perder la conexión, y se reinicia al reconectar.
   - Deja el intervalo en una constante con nombre.
2. En `docs/presentacion.md`, explica que la pestaña abierta mantiene el servicio despierto porque la app envía un mensaje cada 5 minutos. Agrega también: **"No hacer push a `juan_camilo` el día de la presentación"**, porque cada push redespliega y reinicia el servicio.

Un servicio siempre despierto gasta como máximo 744 horas al mes, por debajo de las 750 horas gratis de Render.

**Criterio de aceptación:**

- Con el intervalo bajado temporalmente a unos segundos, en el navegador se ve el reenvío periódico de `subscribe` (por ejemplo, interceptando `WebSocket.prototype.send`), y el servidor sigue enviando buses.
- El temporizador no sigue enviando mensajes después de que se cierra la conexión.
- Antes del commit, el intervalo vuelve a 5 minutos.

En la parte B se comprueba en Render que el servicio no se duerme en 20 minutos con una sola pestaña abierta. Ya lo agregué a los criterios de `fase-4-render.md`.

### H2. El plan B deja `localhost:3000` dentro de la app · Importante

**Qué pasa:** el plan B dice `npx expo export -p web` y luego `cd server && npm run dev`. En el portátil existe `.env.local` con `EXPO_PUBLIC_API_URL=http://localhost:3000`, y Expo lo carga al exportar (`env: load .env.local`).

Lo comprobé: el bundle exportado así contiene `localhost:3000`. En los celulares, la app buscaría el servidor en el propio celular y no cargaría nada. Con `EXPO_NO_DOTENV=1 npx expo export -p web`, el bundle sale limpio.

Hay otros dos problemas en el plan B:

- Con Docker, la terminal muestra la IP interna del contenedor (`172.17.x.x`), que no sirve para los celulares. En macOS, la IP del portátil se obtiene con `ipconfig getifaddr en0`.
- En `http://` (sin HTTPS), los navegadores no comparten la ubicación, así que el mapa se centra en Medellín. Es normal y no es una falla.

**Corrección** en `docs/presentacion.md`:

1. **Opción recomendada:** Docker, con la imagen construida el día anterior (`colima start`, `docker build -t bus-point .`) y arrancada con `docker run --rm -p 3000:10000 bus-point`. La IP se obtiene con `ipconfig getifaddr en0`.
2. **Sin Docker:** `EXPO_NO_DOTENV=1 npx expo export -p web` y luego `cd server && npm run dev`. Aquí sí sirven las IP que muestra la terminal.
3. Agrega la nota sobre la ubicación en `http://`.
4. Agrega **ensayar el plan B el día anterior** con un celular conectado a la zona Wi-Fi.

### H3. `docs/presentacion.md` no pasa Prettier · Nota

`npx prettier --check docs/presentacion.md` falla, porque se usó `*"Bus simulado"*` en vez de `_"Bus simulado"_`. `format:check` solo revisa `src/`, por eso no lo detectó. Corrígelo con `npx prettier --write docs/presentacion.md` en el mismo commit.

### H4. El color de una ruta cambia al seguirla · Nota

En los resultados de búsqueda, una ruta que no se sigue muestra su color por hash. Al seguirla, toma el primer color libre, así que el color puede cambiar al tocarla. No requiere cambios. Si se quiere, los resultados no seguidos pueden usar un color neutro.

### H5. Créditos del README · Nota (para Juan Camilo)

El README anterior no tenía lista de equipo. Antigravity escribió los roles ("Producto, backend e integración: Juan Camilo"; "Diseño de la interfaz de seguimiento: Paolo Jaramillo"). Confirma los nombres y los roles, y agrega a quien falte.

## Para Antigravity

Haz **un commit** con H1, H2 y H3:

```
fix(deploy): correcciones de la auditoría de la fase 4 (parte A)

- La app reenvía su suscripción cada 5 minutos para que Render no duerma el servicio (H1)
- El plan B exporta la app sin .env.local e indica cómo obtener la IP del portátil (H2)
- docs/presentacion.md con formato de Prettier (H3)
```

Verificación:

- `npx expo lint`, `npx tsc --noEmit`, `npm run format:check`, `npx prettier --check docs/presentacion.md` y `npx expo export -p web` pasan.
- Se cumple el criterio de aceptación de H1 en el navegador.

No hagas push ni la parte B: el despliegue lo hacen Juan Camilo y Claude cuando esta corrección esté aprobada.

## Revisión de las correcciones (`a62ae2b`)

- **Commit auditado:** `a62ae2b fix(deploy): correcciones de la auditoría de la fase 4 (parte A)`
- **Veredicto:** ✅ **aprobadas**. Se puede hacer la parte B.

| Corrección | Resultado |
| --- | --- |
| H1: reenvío de la suscripción | ✅ Probado con el intervalo real de 5 minutos, en la imagen Docker reconstruida. Una pestaña que seguía la ruta 190 reenvió `{"type":"subscribe","routeIds":["90282"]}` a los 301 s. Otra pestaña sin rutas reenvió `{"type":"subscribe","routeIds":[]}` a los 301 s. Las dos siguieron conectadas, y los buses siguieron llegando |
| H1: el reenvío no oculta conexiones muertas | ✅ Revisado en el código. El reenvío no reinicia el reloj del watchdog (`sendSubscribe(false)`), y el temporizador se limpia al cerrar, al reconectar y en `close()` |
| H1: guía | ✅ Explica el reenvío cada 5 minutos y avisa que no se haga push el día de la presentación |
| H2: plan B | ✅ Docker como opción recomendada, con `ipconfig getifaddr en0`. Sin Docker, `EXPO_NO_DOTENV=1`, que en la auditoría dejó el bundle sin `localhost:3000`. Incluye la nota sobre la ubicación en `http://` y el ensayo del día anterior |
| H3: Prettier | ✅ `npx prettier --check docs/presentacion.md README.md` pasa |
| `npx expo lint`, `npx tsc --noEmit`, `npm run format:check`, `docker build` | ✅ |
| Arranque con 0.1 CPU y 512 MB | ✅ `/health` en 36 s, 86 MiB |

**Nota:** `node scripts/qr.mjs http://<IP>:3000`, el QR rápido del plan B, sobrescribe `docs/qr-bus-point.png`. Si se usa, después de la presentación se recupera el QR de Render con `git checkout docs/qr-bus-point.png`.
