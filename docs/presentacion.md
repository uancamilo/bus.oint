# Guion de presentación · bus.point

Guía operativa para presentar el prototipo en vivo desde los celulares de los asistentes, sin instalar aplicaciones y usando datos móviles.

---

## 1. Antes de empezar (10 minutos antes)

1. **Despertar el servicio en Render:** abre la URL publicada en el computador del proyector (`https://<servicio>.onrender.com`).
   - En el plan gratuito de Render el servicio se duerme tras 15 minutos sin tráfico.
   - El primer arranque puede tardar **1 a 2 minutos** (Render levanta la instancia y el servidor tarda unos ~40 s en iniciar con 0.1 CPU).
2. **Mantener el servicio despierto:** busca una ruta (por ejemplo `190`) y **deja esa pestaña abierta** en el proyector. Los mensajes del WebSocket cada segundo cuentan como tráfico y evitan que Render vuelva a dormir el servicio durante la sesión.
3. **Precargar la caché de búsquedas:** abre `/demo` una vez y ejecuta las búsquedas que se mostrarán (por ejemplo `udea`, `unicentro`, `carrera 70 con calle 44` y `Museo El Castillo`). Así las consultas externas a OpenStreetMap quedan guardadas en SQLite.
4. **Proyectar el QR:** ten abierto `docs/qr-bus-point.png` (generado con `node scripts/qr.mjs <URL>`) para que los asistentes puedan escanearlo desde sus puestos.

---

## 2. Guion de prueba para los usuarios (4 pasos)

1. **Abrir el prototipo:** escanea el código QR con la cámara del celular (Safari en iPhone o Chrome en Android, con datos móviles). Si el navegador pide permiso de ubicación, acepta para ver tu posición en el mapa (si se niega, el mapa se centra igual en Medellín sin error).
2. **Seguir una o varias rutas:** toca la barra de búsqueda, escribe `190` o `Laureles` y elige una ruta. Aparecerán su trazado, su chip de color y los buses moviéndose en vivo cada segundo. Prueba agregar otras rutas (hasta 5 a la vez, cada una con un color distinto) y quitar alguna desde su `✕`.
3. **Inspeccionar y seguir un bus:** toca cualquier marcador de bus en el mapa para abrir su tarjeta inferior. Muestra datos reales de la ruta (código, nombre, empresa, tipo, sentido `Ida`/`Vuelta`, próxima parada con distancia y ETA actualizándose, lista desplegable de paradas y la etiqueta *"Bus simulado"*). Pulsa **"Seguir bus"** para que la cámara lo acompañe y prueba el botón lateral de modo oscuro.
4. **Planificar un viaje ("Cómo llegar"):** pulsa el botón **"Cómo llegar"** en la barra superior. Se abre `/demo` en una pestaña nueva (sin perder tus rutas seguidas); allí puedes buscar origen y destino (por ejemplo de `udea` a `unicentro`) para ver opciones directas y con transbordo.

---

## 3. Plan B: si Render falla o no responde

Si el servicio en la nube falla, está saturado o el salón tiene mala señal móvil:

1. Activa la **zona Wi-Fi (hotspot)** de un celular y conecta a esa red el portátil y los celulares de prueba.
2. En el portátil, levanta el backend en local (ver [`server/README.md`](../server/README.md)):
   - Si quieres servir también la app web exportada en una sola URL:
     ```bash
     npx expo export -p web
     cd server && npm run dev
     ```
   - O, si tienes Docker corriendo:
     ```bash
     docker run --rm -p 3000:10000 bus-point
     ```
3. Comparte la dirección `http://<IP-del-portátil>:3000` que imprime la terminal (puedes generar un QR rápido para esa IP con `node scripts/qr.mjs http://<IP-del-portátil>:3000`).

---

## 4. Plan C: si falla la app web

Si por algún motivo la app Expo web no carga correctamente en algún dispositivo, abre directamente:

- En producción: `https://<servicio>.onrender.com/demo`
- En Plan B local: `http://<IP-del-portátil>:3000/demo`

`/demo` es una página ligera en HTML + Leaflet servida directamente por Fastify que incluye rutas en vivo por WebSocket, llegadas por parada y el planificador de viajes completo.
