# Fase 2: UI de seguimiento de buses (diseño de Paolo + datos reales)

**Objetivo:** reemplazar la pantalla temporal por la UI de Paolo (mapa a pantalla completa, barra de búsqueda flotante, tarjeta inferior del bus, marcadores con rumbo y modo oscuro), alimentada por el backend real con el cliente de la fase 1.

**Requisito:** fase 1 aprobada.

## Fuente del diseño

El diseño está en la rama `origin/PaoloFront`. **No hagas merge ni cherry-pick**: lee los archivos y pásalos a TypeScript dentro de la estructura de `juan_camilo`.

```bash
git show origin/PaoloFront:App.js
git show origin/PaoloFront:src/components/MapComponent.js
git show origin/PaoloFront:src/components/FloatingSearch.js
git show origin/PaoloFront:src/components/BusDetailsCard.js
git show origin/PaoloFront:src/components/BusMarker.js
git show origin/PaoloFront:src/components/RoutePolyline.js
git show origin/PaoloFront:src/components/UserMarker.js
git show origin/PaoloFront:src/data/mockRoutesData.js   # solo los estilos de mapa y la región inicial
```

Conserva su lenguaje visual: tarjetas blancas con sombra, esquinas redondeadas, chips de rutas, colores de ruta y "modo Uber Black".

## Qué cambia respecto a `PaoloFront`

| En `PaoloFront` | En esta fase |
| --- | --- |
| `MOCK_ROUTES`: 4 rutas dibujadas a mano | `GET /rutas` (239 rutas) y `GET /rutas/:id` para el trazado (`path` en `[lat, lng]`) y las paradas |
| `INITIAL_BUSES` movidos con `setInterval` en el celular | `useLiveBuses(routeIds)`: posiciones calculadas por el servidor, una vez por segundo |
| Coordenadas `{ latitude, longitude }` | El backend usa `lat`/`lng` y `[lat, lng]`: convierte solo dentro de los componentes de mapa |
| Rumbo calculado en el cliente | `BusState.heading` (0 = norte) |
| Placa, conductor, ocupación, pasajeros, "features" | **Se quitan.** El backend no tiene esos datos y no se muestran datos inventados |
| Botones de pausa y velocidad (1x/2x/4x) | **Se quitan.** La simulación ocurre en el servidor |
| Búsqueda por placa | Búsqueda por **código o nombre de ruta**. Muestra siempre los dos, porque 19 códigos se repiten entre rutas distintas |
| `etaMinutes` inventado | `BusState.nextStop.etaS` y `nextStop.distanceM` |

## Estructura

```
src/app/index.tsx                         pantalla principal (estado y composición)
src/components/features/map/
  bus-map.types.ts                        props compartidas por las dos versiones del mapa
  bus-map.tsx                             iOS/Android: react-native-maps
  bus-map.web.tsx                         web: react-leaflet
src/components/features/search/floating-search.tsx
src/components/features/bus/bus-details-card.tsx
src/hooks/use-user-location.ts            expo-location + ubicación por defecto
src/utils/geo.ts                          conversiones y formato de distancias/tiempos
src/constants/map.ts                      región inicial, estilos de mapa, colores
```

Expo resuelve `bus-map.web.tsx` en web y `bus-map.tsx` en iOS y Android. Las dos versiones reciben **exactamente las mismas props**, definidas en `bus-map.types.ts`. Para mover la cámara, usa una prop declarativa, por ejemplo `camera: { lat, lng, zoom } | null`, y no un `ref` distinto en cada plataforma.

## Funcionalidad

1. **Mapa a pantalla completa**, centrado en Medellín (región de `PaoloFront`).
   - **Web:** `MapContainer` de `react-leaflet`, teselas de OpenStreetMap y la atribución "© OpenStreetMap contributors" visible. Importa `leaflet/dist/leaflet.css`. Los marcadores son `L.divIcon` con HTML/CSS (flecha rotada según `heading`), sin imágenes. Modo oscuro: filtro CSS sobre la capa de teselas (por ejemplo `invert(1) hue-rotate(180deg)`), sin otro proveedor de mapas.
   - **iOS/Android:** `MapView` de `react-native-maps`, como en `PaoloFront` (`mutedStandard` en iOS y `customMapStyle` en Android).

2. **Barra de búsqueda flotante** (`floating-search`):
   - Busca entre las rutas de `GET /rutas` por código o nombre, sin distinguir mayúsculas ni tildes.
   - Al elegir una ruta, la agrega a **rutas seguidas** (máximo 5) y carga su detalle con `GET /rutas/:id`. Las rutas seguidas se ven como chips horizontales con su color y una ✕ para quitarlas.
   - Una ruta con `plannable: false` se puede seguir, pero se marca "sin paradas oficiales".
   - Botón de recentrar: vuelve a la ubicación del usuario o, si no hay, a Medellín.
   - Botón **"Cómo llegar"**: abre `${API_URL}/demo`, que ya tiene el planificador, en la misma pestaña en web y con `expo-web-browser` o `Linking` en iOS/Android.

3. **Mapa con datos en vivo:**
   - Trazado (`path`) de cada ruta seguida, con su color. Paolo asigna un color fijo a cada ruta: aquí asígnalo de forma determinista a partir del `id`, con una paleta fija.
   - Buses de las rutas seguidas desde `useLiveBuses`. Cuando llega la posición nueva, el marcador se mueve, con una transición suave si no complica el código.
   - Paradas de la ruta del bus seleccionado como puntos pequeños.

4. **Tarjeta del bus** (`bus-details-card`), al tocar un bus:
   - Código, nombre, empresa y tipo de la ruta.
   - Sentido (`ida`/`vuelta`) y próxima parada: dirección (`address`) o "Parada {seq}", y "llega en N min" o "a N m".
   - Botón **"Seguir bus"**: la cámara acompaña al bus en cada actualización.
   - Lista desplegable de paradas del sentido actual, ordenadas por `seq`, con la próxima resaltada.
   - Etiqueta discreta **"Bus simulado"**. Los testers deben saber que no es GPS real.

5. **Ubicación del usuario** (`use-user-location`): pide permiso con `expo-location`, que en web usa la geolocalización del navegador y exige HTTPS o `localhost`. Si se niega o falla, usa la ubicación por defecto de `PaoloFront` (Laureles) **sin mostrar error**.

6. **Estados visibles:**
   - **Carga inicial de rutas:** indicador de carga.
   - **Sin conexión con el backend:** aviso "Sin conexión con el servidor. Reintentando…" mientras el WebSocket esté en `reconnecting`.
   - **Sin rutas seguidas:** mensaje guía en la barra, por ejemplo "Busca tu ruta: 190, Laureles…".

7. **Modo oscuro:** botón lateral como en `PaoloFront`, además del tema del sistema.

## Reglas

- TypeScript estricto, sin `any`.
- Componentes funcionales y `StyleSheet.create`.
- No agregues dependencias nuevas: todo lo necesario se instaló en la fase 0 y en su corrección. Los íconos salen de `@expo/vector-icons`.
- **Rendimiento:** con 5 rutas seguidas pueden ser decenas de marcadores actualizándose cada segundo. Usa `key={bus.id}` estable y no vuelvas a renderizar los trazados en cada actualización de buses.
- Áreas táctiles de al menos 44 × 44 y textos legibles a 375 px de ancho.

## Criterios de aceptación

Con el backend local (`cd server && npm run dev`) y `npx expo start --web`, en el navegador a **375 × 812** (vista de celular):

- [ ] Buscar "190" muestra las rutas con ese código; al elegir una, se dibuja el trazado y aparecen buses que se mueven cada segundo.
- [ ] Se pueden seguir hasta 5 rutas a la vez y quitarlas desde los chips.
- [ ] Tocar un bus abre la tarjeta con datos reales: próxima parada y ETA cambian con el tiempo.
- [ ] "Seguir bus" mueve la cámara con el bus; cerrar la tarjeta lo desactiva.
- [ ] Modo oscuro, recentrar y "Cómo llegar" funcionan.
- [ ] Al apagar el backend aparece el aviso de reconexión, y al encenderlo los buses vuelven solos.
- [ ] No queda ningún dato inventado: placa, conductor, ocupación ni nombres de pasajeros.
- [ ] No hay errores ni advertencias de React en la consola del navegador.
- [ ] `npx expo lint`, `npx tsc --noEmit` y `npx expo export -p web` pasan.
- [ ] (Si hay un Android con Expo Go SDK 58) La app abre y muestra el mapa nativo. Si no se pudo probar, se indica en las notas.

## Commit

Incluye a Paolo como coautor:

```
feat(app): UI de seguimiento de buses en vivo basada en el diseño de Paolo

Notas para la auditoría:
- ...

Co-authored-by: Paolo Jaramillo <260544023+Elpadoin2001@users.noreply.github.com>
```
