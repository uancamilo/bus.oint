# bus.point 🚍📍

Prototipo web y móvil para seguir buses de Medellín en tiempo real, consultar sus rutas y paradas oficiales, y planificar viajes en transporte público.

## Probar el prototipo publicado

- **App web (celular y computador):** `<URL>`
- **Planificador y mapa de prueba (`/demo`):** `<URL>/demo`
- **Documentación interactiva de la API (`/docs`):** `<URL>/docs`

> En el plan gratuito de Render el servicio entra en reposo tras 15 minutos sin tráfico; la primera visita puede tardar 1 a 2 minutos en despertarlo.

## Qué incluye

- **Seguimiento de buses en vivo:** catálogo de 239 rutas oficiales de Medellín (Datos Abiertos de la Alcaldía), seguimiento de hasta 5 rutas simultáneas con colores distintos, trazados, marcadores con rumbo y actualización cada segundo por WebSocket (`/tiempo-real`).
- **Detalle real del bus:** ruta, empresa, tipo, sentido (`ida`/`vuelta`), próxima parada con distancia y tiempo estimado de llegada, lista desplegable de paradas del sentido actual, modo **"Seguir bus"** y modo oscuro. Los buses son simulados y están etiquetados como tal.
- **Búsqueda y planificador de viajes:** botón **"Cómo llegar"** enlazado a `/demo`, con búsqueda de lugares conocidos, direcciones de Medellín, OpenStreetMap y planificador RAPTOR con hasta 2 transbordos.

## Correr en local

Requisitos: **Node.js 22 o superior** (probado con Node 24) y npm.

### 1. Backend (`server/`)

```bash
cd server
npm install
npm run dev
```

La primera ejecución genera la red (`data/processed/network.json`) automáticamente desde los GeoJSON oficiales. Queda disponible en `http://localhost:3000` (`/demo`, `/docs`, `/health` y WebSocket `/tiempo-real`). Más detalles en [`server/README.md`](server/README.md).

### 2. App Expo (web o móvil)

En otra terminal, desde la raíz del repositorio:

```bash
npm install
cp .env.example .env.local
npx expo start --web
```

Para abrir la app en un celular en la misma red Wi-Fi, reemplaza `localhost` en `.env.local` por la IP local del computador (ver `.env.example`).

### 3. Todo en una sola URL con Docker

```bash
docker build -t bus-point .
docker run --rm -p 3000:10000 bus-point
```

Abre `http://localhost:3000` (app web), `http://localhost:3000/demo` y `http://localhost:3000/docs`.

## Despliegue en Render

El repositorio incluye el Blueprint [`render.yaml`](render.yaml), configurado con el [`Dockerfile`](Dockerfile) multi-etapa (plan `free`, región `virginia`, health check en `/health`).

1. En Render, elige **New → Blueprint** y conecta este repositorio.
2. Aplica `render.yaml` para desplegar la rama `main`. Cada push a `main` redespliega el servicio; el trabajo en curso va en `juan_camilo` y llega a `main` con un pull request.
3. Cuando termine el despliegue, actualiza `<URL>` en este README y genera el código QR para la presentación:

```bash
node scripts/qr.mjs https://<tu-servicio>.onrender.com
```

El guion completo y los planes de respaldo para el día de la presentación están en [`docs/presentacion.md`](docs/presentacion.md).

## Equipo y créditos

- **Producto, backend e integración:** Juan Camilo
- **Diseño de la interfaz de seguimiento:** Paolo Jaramillo
- **Datos de rutas y paradas:** Portal de Datos Abiertos de la Alcaldía de Medellín
- **Mapas y geocodificación externa:** © OpenStreetMap contributors (licencia ODbL)
