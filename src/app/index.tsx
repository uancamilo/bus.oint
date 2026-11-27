import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getRoutes } from '@/api/client';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useLiveBuses } from '@/hooks/use-live-buses';
import type { RouteSummary } from '@/types/api';

export default function HomeScreen() {
  const [routes, setRoutes] = useState<RouteSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    getRoutes()
      .then((data) => {
        if (!active) return;
        setRoutes(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const message = err instanceof Error ? err.message : 'Error al consultar /rutas';
        setError(message);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const firstPlannable = routes.find((route) => route.plannable);
  const subscribedIds = firstPlannable ? [firstPlannable.id] : [];
  const { busesByRoute, status } = useLiveBuses(subscribedIds);

  const liveBuses = firstPlannable ? (busesByRoute[firstPlannable.id] ?? []) : [];
  const firstBus = liveBuses[0];

  return (
    <ThemedView style={styles.screen}>
      <SafeAreaView style={styles.container}>
        <ThemedText type="subtitle">bus.point</ThemedText>

        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText type="smallBold">WebSocket</ThemedText>
          <ThemedText type="code">{status}</ThemedText>
        </ThemedView>

        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText type="smallBold">Rutas (GET /rutas)</ThemedText>
          {loading ? (
            <ThemedText type="small" themeColor="textSecondary">
              Cargando rutas…
            </ThemedText>
          ) : error ? (
            <ThemedText type="small" themeColor="textSecondary">
              Error: {error}
            </ThemedText>
          ) : (
            <ThemedText type="code">{routes.length}</ThemedText>
          )}
        </ThemedView>

        {firstPlannable ? (
          <ThemedView type="backgroundElement" style={styles.card}>
            <ThemedText type="smallBold">Primera ruta planificable</ThemedText>
            <ThemedText type="small">
              {firstPlannable.code} · {firstPlannable.name} (id: {firstPlannable.id})
            </ThemedText>
            <ThemedText type="small">Buses visibles: {liveBuses.length}</ThemedText>
            {firstBus ? (
              <ThemedText type="code">
                {firstBus.id} · lat: {firstBus.lat.toFixed(6)}, lng: {firstBus.lng.toFixed(6)}
              </ThemedText>
            ) : (
              <ThemedText type="small" themeColor="textSecondary">
                Esperando posiciones en vivo…
              </ThemedText>
            )}
          </ThemedView>
        ) : null}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  container: {
    flex: 1,
    padding: Spacing.four,
    gap: Spacing.three,
    justifyContent: 'center',
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.two,
    gap: Spacing.one,
  },
});
