# Auditoría de la Fase 0

- **Commit auditado:** `c638d45 chore(app): actualizar a Expo SDK 58 y preparar la estructura para la UI`
- **Auditor:** Claude
- **Fecha:** 2026-11-26
- **Veredicto:** ✅ **Aprobada con correcciones menores.** Ningún hallazgo bloquea la Fase 1.

## Verificaciones ejecutadas

| Verificación | Resultado |
| --- | --- |
| `npm ci` desde el lockfile (instalación limpia, como la usará Docker) | ✅ 763 paquetes, sin errores |
| `npx expo lint` | ✅ |
| `npx tsc --noEmit` | ✅ |
| `npm run format:check` | ✅ |
| `npx expo install --check` | ✅ Dependencias al día con el SDK 58 |
| `npx expo export -p web` | ✅ Genera `dist/index.html` |
| `npx expo-doctor` | ⚠️ 19/20: falla el `slug` (ver H2) |
| App exportada servida con `npx expo serve`, vista a 375 × 812 | ✅ Muestra "bus.point" sin errores de JavaScript |
| Sin cambios en `server/` ni `data/` | ✅ |

## Lo que está bien

- Expo 58.1.0, React 19.3.0, React Native 0.88.1 y expo-router 58.0.33: versiones que pide el SDK 58.
- Se quitaron `react-native-gesture-handler`, `react-native-reanimated`, `react-native-worklets`, `@expo/ui` y `expo-symbols`. Comprobado en `expo-router@58.0.33`: los cinco son *peer dependencies* opcionales, así que quitarlos no rompe nada.
- `expo-font` sigue disponible como dependencia de `expo`.
- El layout usa `Stack` sin encabezado, `SafeAreaProvider` y el tema claro/oscuro. La splash screen se oculta al montar.
- El ajuste de `use-theme.ts` es correcto: en React Native 0.88, `ColorSchemeName` ya no incluye `'unspecified'`.
- El commit documenta bien la desviación de `@expo/vector-icons` en lugar de instalar algo fuera del plan.

## Hallazgos

### H1. `@expo/vector-icons` no viene con Expo 58 · Importante

El plan decía que venía incluido, y era un error del plan. La UI de la Fase 2 usa `Ionicons` y `FontAwesome5`.

**Corrección:** instalarlo con `npx expo install @expo/vector-icons`. El plan de la Fase 2 ya está actualizado.

### H2. `name` y `slug` de `app.json` · Menor

`"bus.oint"` no cumple el patrón del `slug`, y además es el nombre que ven los testers en la pestaña del navegador.

**Corrección (decidida por Juan Camilo):** `"name": "bus.point"` y `"slug": "bus-point"`. No cambies `scheme` (`busoint`).

### H3. `expo` con `^` en lugar de `~` · Menor

`package.json` tiene `"expo": "^58.0.0"`. Expo y el resto de dependencias del SDK usan `~` para no saltar de versión menor sin querer.

**Corrección:** `npx expo install expo@~58.1.0` y luego `npx expo install --check`.

### H4. Script `reset-project` de la plantilla · Menor

`npm run reset-project` mueve `src/` a `example/` y deja una app vacía. Ya no aplica y es un riesgo si alguien lo corre por error.

**Corrección:** borrar `scripts/reset-project.js` y quitar el script `reset-project` de `package.json`.

## Para Antigravity

Antes de empezar la Fase 1, haz **un commit** con las cuatro correcciones:

```
fix(app): correcciones de la auditoría de la fase 0

- Instala @expo/vector-icons (H1)
- name "bus.point" y slug "bus-point" en app.json (H2)
- expo en ~58.1.0 (H3)
- Quita el script reset-project de la plantilla (H4)
```

Verificación: `npx expo-doctor` debe pasar **20/20**, y `npx expo lint`, `npx tsc --noEmit` y `npx expo export -p web` deben seguir pasando.
