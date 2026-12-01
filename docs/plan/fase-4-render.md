# Fase 4: Publicar en Render y preparar la presentación

**Objetivo:** el prototipo queda publicado en una URL `https://…onrender.com`, se prueba en celulares reales con datos móviles, y existe un guion con plan B para el día de la presentación.

**Requisito:** fase 3 aprobada.

Esta fase la hacen dos personas: Antigravity escribe los archivos, y Juan Camilo crea la cuenta, hace push y despliega.

## Parte A: Antigravity

1. **`render.yaml`** en la raíz (Blueprint de Render):
   ```yaml
   services:
     - type: web
       name: bus-point
       runtime: docker
       plan: free
       region: virginia
       branch: main
       healthCheckPath: /health
       envVars:
         - key: LOG_LEVEL
           value: warn
   ```
   Antes de escribirlo, confirma los nombres de los campos y regiones en `https://render.com/docs/blueprint-spec`. Se elige Virginia porque es la región de Render más cercana a Medellín, y las regiones válidas se verifican en la misma página.

2. **README de la raíz:** reemplázalo por uno que explique qué es bus.point, el enlace a la app publicada (déjalo como `<URL>`, Juan Camilo lo completa), cómo correrlo en local (backend y app) y cómo desplegarlo. Conserva los créditos del equipo y del README actual, incluido Paolo por el diseño de la UI.

3. **`docs/presentacion.md`:** guion para el día de la presentación, con:
   - **Antes de empezar (10 min antes):** abrir la URL para despertar el servicio (puede tardar 1 o 2 min: Render arranca la instancia y el servidor tarda unos 40 s en arrancar con 0.1 CPU) y dejar una pestaña abierta en el proyector, porque los mensajes del WebSocket mantienen el servicio despierto. Hacer las búsquedas del guion una vez para que queden en caché.
   - **Guion de prueba para los usuarios**, en 3 o 4 pasos: escanear el QR, buscar su ruta, tocar un bus, "Seguir bus" y "Cómo llegar".
   - **Plan B:** si Render falla, correr el backend en el portátil (`server/README.md`) con los celulares en la zona Wi-Fi de un celular.
   - **Plan C:** si falla la app, usar `/demo`.

4. **Código QR:** agrega `scripts/qr.mjs`, que reciba la URL y genere `docs/qr-bus-point.png`. Usa `npx qrcode` sin agregarlo a `package.json`; si no es posible, explícalo en las notas.

## Parte B: Juan Camilo (con Claude)

1. Fusionar `juan_camilo` en `main` con un pull request. Render despliega desde `main` (decidido el 2026-12-01).
2. Crear una cuenta en Render con GitHub (plan gratuito).
3. **New → Blueprint**, elegir el repositorio `uancamilo/bus.oint` y aplicar `render.yaml`.
4. Esperar el primer despliegue y abrir la URL.
5. Completar `<URL>` en el README, generar el QR (`node scripts/qr.mjs <URL>`), hacer commit en `juan_camilo` y pasarlo a `main` con un pull request.

## Criterios de aceptación

Claude los comprueba en la auditoría:

- [ ] `https://…onrender.com/health` responde 200.
- [ ] La app abre en **Safari en un iPhone** y en **Chrome en un Android**, ambos con **datos móviles** (no en el Wi-Fi de la casa).
- [ ] El navegador pide la ubicación y, al aceptar, el mapa la muestra (en HTTPS funciona).
- [ ] Los buses se mueven (`wss://` funciona a través de Render).
- [ ] Con el servicio dormido, la primera visita despierta el servicio en menos de 2 minutos.
- [ ] Con una sola pestaña abierta y sin otro tráfico, el servicio no se duerme en 20 minutos (se revisa en **Events** del servicio en Render).
- [ ] El bundle de la app llega comprimido (`content-encoding: br` o `gzip`). Sin comprimir pesa 1,1 MB; con gzip, unos 300 KB. Render comprime en su borde, pero hay que confirmarlo; si no lo hace, se generan archivos precomprimidos en la imagen.
- [ ] El QR abre la URL correcta.
- [ ] `docs/presentacion.md` existe y está completo.

## Commit

```
chore(deploy): blueprint de Render, guía de la presentación y QR

Notas para la auditoría:
- ...
```
