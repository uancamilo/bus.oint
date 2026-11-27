# Fase 0: Preparación (SDK 58, limpieza y dependencias)

**Objetivo:** dejar la app de la raíz en Expo SDK 58, con una sola pantalla vacía y todas las dependencias que usarán las fases 1 y 2. Esta fase no implementa funcionalidad.

**Contexto:** la app está en SDK 57 y todavía tiene la plantilla por defecto (pestañas, `explore.tsx`, íconos animados). La UI de Paolo (`origin/PaoloFront`) usa SDK 58, la versión actual. No toques `server/`.

## Pasos

1. **Actualizar a SDK 58.** Sigue la guía oficial de actualización (`https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough/`) y las notas del SDK 58:
   ```bash
   npx expo install expo@^58.0.0 --fix
   npx expo install --fix
   ```
   Revisa que `react`, `react-native`, `expo-router` y los demás paquetes `expo-*` queden en las versiones que pide el SDK 58.

2. **Instalar las dependencias de las fases siguientes:**
   ```bash
   npx expo install react-native-maps expo-location leaflet react-leaflet
   npx expo install @types/leaflet -- --save-dev
   ```
   - `react-native-maps` (la doc del SDK 58 recomienda la 1.29.11) es el mapa en iOS y Android.
   - `leaflet` y `react-leaflet` son el mapa en web.
   - `expo-location` da la ubicación del usuario, también en web.
   - **No instales** `lucide-react-native` ni otras librerías de `PaoloFront`.
   - *Corrección posterior:* en Expo 58, `@expo/vector-icons` ya no viene incluido; se instala en el commit de correcciones (ver `auditorias/fase-0.md`).

3. **Ajustar `app.json`:**
   - `web.output`: cambiar `"static"` por `"single"`. La app se sirve como una página única (SPA) desde el backend, y Leaflet necesita `window`, así que no puede renderizarse en el servidor.
   - Agregar el plugin de `expo-location` con el texto del permiso:
     ```json
     ["expo-location", { "locationWhenInUsePermission": "bus.point usa tu ubicación para mostrarte los buses y las paradas cercanas." }]
     ```
   - No agregues `newArchEnabled` (en el SDK 58 la nueva arquitectura es obligatoria).
   - No cambies `name` ni `slug`.

4. **Quitar la plantilla:**
   - Borrar `src/app/explore.tsx`.
   - Borrar los componentes de la plantilla que ya no se usen: `app-tabs*`, `animated-icon*`, `hint-row.tsx`, `web-badge.tsx`, `external-link.tsx` y `ui/collapsible.tsx`. Conserva `themed-text.tsx`, `themed-view.tsx`, `src/constants/theme.ts` y los hooks de tema si siguen compilando.
   - Si `src/global.css` solo tenía estilos de la plantilla, déjalo vacío o bórralo y quita su import.
   - Conserva los `.gitkeep` de `src/api`, `src/store`, `src/types`, `src/utils` y `src/components/features`.

5. **Layout y pantalla mínima:**
   - `src/app/_layout.tsx`: reemplazar las pestañas por un `Stack` de `expo-router` sin encabezado (`headerShown: false`), dentro de `SafeAreaProvider`. Mantener el `ThemeProvider` claro/oscuro y ocultar la splash screen cuando la app esté lista.
   - `src/app/index.tsx`: pantalla temporal que muestre "bus.point" centrado. La fase 1 la reemplaza.

## Criterios de aceptación

- [ ] `package.json` tiene `expo` en `~58.x` y no tiene dependencias de la plantilla que ya no se usen.
- [ ] `npx expo-doctor` termina sin errores. Si queda alguna advertencia, se explica en las notas del commit.
- [ ] `npx expo lint` y `npx tsc --noEmit` pasan.
- [ ] `npx expo export -p web` genera `dist/index.html` sin errores.
- [ ] `npx expo start --web` muestra la pantalla "bus.point" sin errores en la consola del navegador.
- [ ] No hay cambios en `server/` ni en `data/`.

## Commit

```
chore(app): actualizar a Expo SDK 58 y preparar la estructura para la UI

Notas para la auditoría:
- ...
```
