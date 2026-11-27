# Auditoría de la Fase 2 (y de las correcciones de la Fase 1)

- **Commits auditados:**
  - `67d21ea fix(app): correcciones de la auditoría de la fase 1`
  - `217b560 feat(app): UI de seguimiento de buses en vivo basada en el diseño de Paolo`
- **Auditor:** Claude
- **Fecha:** 2026-11-26
- **Veredicto:**
  - Correcciones de la Fase 1: ✅ **aprobadas**.
  - Fase 2: ✅ **aprobada con correcciones**. Hay una corrección importante (H1) y una menor recomendada (H2), ambas visibles para los testers.

## Correcciones de la Fase 1

| Corrección | Resultado |
| --- | --- |
| H1: watchdog de conexión muerta | ✅ Backend congelado con `kill -STOP`: el aviso "Sin conexión con el servidor. Reintentando…" apareció a los **10 s**. Con `kill -CONT`, la app reconectó en 1 s y los buses volvieron a moverse |
| H1: reconexión al volver a la app | ✅ Revisado en el código: `AppState` en `active` con datos viejos fuerza la reconexión, y el listener se quita en `close()` |
| H2: la espera entre reintentos se reinicia con `welcome` | ✅ |

## Verificaciones de la Fase 2

| Verificación | Resultado |
| --- | --- |
| `npm ci`, `npx expo lint`, `npx tsc --noEmit`, `npm run format:check` | ✅ |
| `npx expo install --check` y `npx expo-doctor` (20/20) | ✅ |
| Sin `any` en `src/`; sin dependencias nuevas; sin cambios en `server/` ni `data/` | ✅ |
| Paolo como coautor en el commit | ✅ |
| Ningún dato inventado (placa, conductor, ocupación, pasajeros, velocidad) | ✅ |
| **En vivo a 375 × 812** (backend en :3000, Expo web en :8080) | Ver la tabla siguiente |

| Prueba en vivo | Resultado |
| --- | --- |
| Mapa de OpenStreetMap a pantalla completa, con atribución | ✅ |
| Buscar "190" → "Laureles Parque"; al elegirla aparecen el trazado, el chip y 10 buses moviéndose | ✅ |
| Buscar "laureles" sin distinguir mayúsculas → 190, 191, 192, 193… | ✅ |
| Tope de 5 rutas: aviso "Máximo 5 rutas seguidas…" y resultados desactivados | ✅ |
| Quitar una ruta desde su chip: desaparecen la ruta y sus buses | ✅ |
| Tocar un bus abre la tarjeta: ruta, empresa, "Sentido: Ida", "Bus simulado", próxima parada "CR 48 x CL 43" a 243 m (~49 s), 31 paradas | ✅ |
| "Seguir bus": el bus se mantiene centrado durante 16 s | ✅ |
| **"Dejar de seguir" o cerrar la tarjeta** | ❌ Ver H1 |
| Modo oscuro (mapa y controles) y cierre de la tarjeta | ✅ |
| Rendimiento con 48 buses: ninguna tarea del navegador de más de 50 ms en 8 s | ✅ |
| Errores en consola desde la carga de la página | ✅ Ninguno |
| Android con Expo Go | ⚪ No probado. No es el canal de la presentación |

## Lo que está bien

- La estructura es la que pedía el plan: `bus-map.tsx` y `bus-map.web.tsx` comparten `BusMapProps`, y la cámara se mueve de forma declarativa.
- El diseño de Paolo se nota (tarjetas, chips de color, marcador con flecha de rumbo, modo oscuro), pero todo sale de la API.
- Los trazados y las paradas están memoizados, y no se vuelven a dibujar en cada actualización de buses.
- Los marcadores web son HTML/CSS (`L.divIcon`), con el texto escapado y una transición suave que se desactiva durante el zoom.
- Hay estados claros para la carga, los errores con reintento, el tope de rutas y la falta de conexión.

## Hallazgos

### H1. La cámara salta hacia atrás al dejar de seguir un bus · Importante

**Qué pasa:** al tocar "Dejar de seguir" o cerrar la tarjeta, el mapa vuelve al punto y al zoom (15) donde se tocó el bus por primera vez, aunque el bus ya avanzó. Se midió: tras 20 s de seguimiento en zoom 16, el mapa volvió a zoom 15 y el bus quedó fuera del centro.

**Causa:** en `index.tsx`, `activeCamera` vuelve a ser `manualCamera` (el objeto guardado al seleccionar el bus). `CameraController` (web) y el `useEffect` del mapa nativo reaccionan a cualquier cambio de objeto, y por eso vuelven a aplicar esa cámara vieja.

**Corrección:**

1. En los dos mapas, aplicar una cámara manual solo cuando cambie su `nonce`. Guarda el último `nonce` aplicado en un `useRef`. La cámara de seguimiento (`nonce: 0`) se aplica siempre.
2. Si el bus seleccionado deja de existir, porque va a la terminal (`visible: false`) o porque se quitó su ruta, cierra la tarjeta y desactiva el seguimiento. Hoy `isFollowing` puede quedar en `true` sin bus.

**Criterio de aceptación:**

- Seguir un bus 20 s y tocar "Dejar de seguir": el mapa se queda donde está, con el mismo zoom.
- Lo mismo al cerrar la tarjeta.
- "Recentrar" y tocar otro bus siguen moviendo la cámara.

### H2. A 375 px solo se ven 2 de las rutas seguidas · Menor (recomendada)

**Qué pasa:** la fila de chips comparte espacio con el botón "Cómo llegar". Con 4 rutas seguidas, los chips de la tercera en adelante quedan debajo del botón, y hay que deslizar la fila para verlos y quitarlos. Un tester no lo va a descubrir.

**Corrección:** a 375 px, todas las rutas seguidas (hasta 5) deben verse sin desplazamiento horizontal. Por ejemplo, los chips en su propia fila con `flexWrap: 'wrap'`, y "Cómo llegar" junto al contador de buses. El diseño concreto lo decide Antigravity.

### H3. "Cómo llegar" hace perder las rutas seguidas · Menor (recomendada)

**Qué pasa:** en web abre `/demo` en la misma pestaña (`window.location.assign`). Al volver, la app se recarga y se pierden las rutas seguidas.

El plan pedía la misma pestaña; es un cambio de criterio de la auditoría.

**Corrección:** en web, abrir `/demo` en una pestaña nueva con `window.open(url, '_blank', 'noopener')`. En iOS y Android se mantiene `WebBrowser.openBrowserAsync`.

### H4. Marcadores nativos con `tracksViewChanges` siempre activo · Nota

En `bus-map.tsx`, los marcadores de bus usan `tracksViewChanges`, lo que en Android con decenas de marcadores consume mucho. No afecta la presentación, que es web.

Si se retoma la app nativa, se puede activar solo mientras cambia el ícono.

## Para Antigravity

Antes de empezar la Fase 3, haz **un commit** con H1, H2 y H3:

```
fix(app): correcciones de la auditoría de la fase 2

- La cámara no salta al dejar de seguir un bus o cerrar su tarjeta (H1)
- Las rutas seguidas se ven completas a 375 px (H2)
- "Cómo llegar" abre /demo en una pestaña nueva en web (H3)
```

Verificación:

- `npx expo lint`, `npx tsc --noEmit`, `npm run format:check` y `npx expo export -p web` pasan.
- Se cumple el criterio de aceptación de H1 en el navegador a 375 × 812.
