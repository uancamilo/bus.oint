import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getRoute, getRoutes } from '@/api/client';
import { BusDetailsCard } from '@/components/features/bus/bus-details-card';
import { BusMap } from '@/components/features/map/bus-map';
import type {
  FollowedRouteMapItem,
  MapCameraTarget,
} from '@/components/features/map/bus-map.types';
import {
  FloatingSearch,
  type FollowedRouteChip,
} from '@/components/features/search/floating-search';
import {
  getRouteColor,
  MAX_FOLLOWED_ROUTES,
  MEDELLIN_CENTER,
  MEDELLIN_INITIAL_ZOOM,
} from '@/constants/map';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useLiveBuses } from '@/hooks/use-live-buses';
import { useUserLocation } from '@/hooks/use-user-location';
import type { BusState, RouteDetail, RouteSummary } from '@/types/api';

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const systemScheme = useColorScheme();
  const [darkModeOverride, setDarkModeOverride] = useState<boolean | null>(null);
  const isDarkMode = darkModeOverride ?? systemScheme === 'dark';

  const [routes, setRoutes] = useState<RouteSummary[]>([]);
  const [loadingRoutes, setLoadingRoutes] = useState(true);
  const [routesError, setRoutesError] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  const [followedRouteIds, setFollowedRouteIds] = useState<string[]>([]);
  const [routeDetailsById, setRouteDetailsById] = useState<Record<string, RouteDetail>>({});
  const [selectedBusId, setSelectedBusId] = useState<string | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [manualCamera, setManualCamera] = useState<MapCameraTarget | null>(null);
  const [headerBottom, setHeaderBottom] = useState<number | null>(null);

  const cameraNonceRef = useRef(1);
  const inFlightDetailsRef = useRef<Set<string>>(new Set());
  const selectedBusIdRef = useRef<string | null>(null);

  useEffect(() => {
    selectedBusIdRef.current = selectedBusId;
  }, [selectedBusId]);

  const handleLiveBusesUpdate = useCallback((visibleByRoute: Record<string, BusState[]>) => {
    const activeId = selectedBusIdRef.current;
    if (!activeId) {
      return;
    }
    const stillVisible = Object.values(visibleByRoute).some((list) =>
      list.some((bus) => bus.id === activeId)
    );
    if (!stillVisible) {
      setSelectedBusId(null);
      setIsFollowing(false);
    }
  }, []);

  const { location: userLocation, hasRealLocation } = useUserLocation();
  const { busesByRoute, status: wsStatus } = useLiveBuses(followedRouteIds, {
    onBusesUpdate: handleLiveBusesUpdate,
  });

  useEffect(() => {
    let active = true;
    getRoutes()
      .then((data) => {
        if (!active) return;
        setRoutes(data);
        setRoutesError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const message = err instanceof Error ? err.message : 'No se pudieron cargar las rutas.';
        setRoutesError(message);
      })
      .finally(() => {
        if (active) {
          setLoadingRoutes(false);
        }
      });

    return () => {
      active = false;
    };
  }, [reloadCount]);

  const handleRetryRoutes = useCallback(() => {
    setLoadingRoutes(true);
    setRoutesError(null);
    setReloadCount((prev) => prev + 1);
  }, []);

  const routesById = useMemo(() => {
    const map = new Map<string, RouteSummary>();
    for (const route of routes) {
      map.set(route.id, route);
    }
    return map;
  }, [routes]);

  const moveCamera = useCallback((lat: number, lng: number, zoom: number) => {
    cameraNonceRef.current += 1;
    setManualCamera({ lat, lng, zoom, nonce: cameraNonceRef.current });
  }, []);

  const ensureRouteDetail = useCallback(
    (routeId: string, centerAfterLoad: boolean) => {
      const existing = routeDetailsById[routeId];
      if (existing) {
        if (centerAfterLoad) {
          const { north, south, east, west } = existing.bounds;
          moveCamera((north + south) / 2, (east + west) / 2, 13);
        }
        return;
      }
      if (inFlightDetailsRef.current.has(routeId)) {
        return;
      }
      inFlightDetailsRef.current.add(routeId);
      getRoute(routeId)
        .then((detail) => {
          setRouteDetailsById((prev) => ({ ...prev, [routeId]: detail }));
          if (centerAfterLoad) {
            const { north, south, east, west } = detail.bounds;
            moveCamera((north + south) / 2, (east + west) / 2, 13);
          }
        })
        .catch(() => {
          // Si falla el detalle, los buses en vivo de la ruta igual se muestran.
        })
        .finally(() => {
          inFlightDetailsRef.current.delete(routeId);
        });
    },
    [moveCamera, routeDetailsById]
  );

  const handleAddRoute = useCallback(
    (route: RouteSummary) => {
      setFollowedRouteIds((prev) => {
        if (prev.includes(route.id) || prev.length >= MAX_FOLLOWED_ROUTES) {
          return prev;
        }
        return [...prev, route.id];
      });
      ensureRouteDetail(route.id, !isFollowing);
    },
    [ensureRouteDetail, isFollowing]
  );

  const handleRemoveRoute = useCallback(
    (routeId: string) => {
      setFollowedRouteIds((prev) => prev.filter((id) => id !== routeId));
      if (selectedBusId) {
        const currentSelected = Object.values(busesByRoute)
          .flat()
          .find((bus) => bus.id === selectedBusId);
        if (currentSelected?.routeId === routeId || selectedBusId.startsWith(`${routeId}-`)) {
          setSelectedBusId(null);
          setIsFollowing(false);
        }
      }
    },
    [busesByRoute, selectedBusId]
  );

  const handleSelectBus = useCallback(
    (bus: BusState) => {
      setSelectedBusId(bus.id);
      moveCamera(bus.lat, bus.lng, 15);
    },
    [moveCamera]
  );

  const handleCloseCard = useCallback(() => {
    setSelectedBusId(null);
    setIsFollowing(false);
  }, []);

  const handleRecenter = useCallback(() => {
    setSelectedBusId(null);
    setIsFollowing(false);
    if (hasRealLocation) {
      moveCamera(userLocation.lat, userLocation.lng, 14);
    } else {
      moveCamera(MEDELLIN_CENTER.lat, MEDELLIN_CENTER.lng, MEDELLIN_INITIAL_ZOOM);
    }
  }, [hasRealLocation, moveCamera, userLocation.lat, userLocation.lng]);

  const followedChips: FollowedRouteChip[] = useMemo(() => {
    const chips: FollowedRouteChip[] = [];
    for (const id of followedRouteIds) {
      const route = routesById.get(id);
      if (route) {
        chips.push({ route, color: getRouteColor(route.id) });
      }
    }
    return chips;
  }, [followedRouteIds, routesById]);

  const mapRoutes: FollowedRouteMapItem[] = useMemo(
    () =>
      followedChips.map(({ route, color }) => ({
        id: route.id,
        code: route.code,
        name: route.name,
        color,
        detail: routeDetailsById[route.id] ?? null,
      })),
    [followedChips, routeDetailsById]
  );

  const liveBuses = useMemo(() => {
    const result: BusState[] = [];
    for (const id of followedRouteIds) {
      const list = busesByRoute[id];
      if (list) {
        result.push(...list);
      }
    }
    return result;
  }, [busesByRoute, followedRouteIds]);

  const selectedBus = useMemo(
    () => (selectedBusId ? (liveBuses.find((bus) => bus.id === selectedBusId) ?? null) : null),
    [liveBuses, selectedBusId]
  );

  const selectedRoute = selectedBus ? (routesById.get(selectedBus.routeId) ?? null) : null;
  const selectedRouteDetail = selectedBus ? (routeDetailsById[selectedBus.routeId] ?? null) : null;
  const selectedBusColor = selectedBus ? getRouteColor(selectedBus.routeId) : null;

  const selectedBusStops = useMemo(() => {
    if (!selectedRouteDetail || !selectedBus) {
      return [];
    }
    if (!selectedBus.direction) {
      return selectedRouteDetail.stops;
    }
    return selectedRouteDetail.stops.filter((stop) => stop.direction === selectedBus.direction);
  }, [selectedBus, selectedRouteDetail]);

  const activeCamera: MapCameraTarget | null = useMemo(() => {
    if (isFollowing && selectedBus) {
      return { lat: selectedBus.lat, lng: selectedBus.lng, zoom: 16, nonce: 0 };
    }
    return manualCamera;
  }, [isFollowing, manualCamera, selectedBus]);

  const sideControlTop =
    headerBottom !== null
      ? headerBottom + 10
      : Math.max(insets.top + 148, 152) + (wsStatus === 'reconnecting' ? 52 : 0);

  return (
    <View style={[styles.container, isDarkMode && styles.containerDark]}>
      <StatusBar style={isDarkMode ? 'light' : 'dark'} />

      <BusMap
        routes={mapRoutes}
        buses={liveBuses}
        selectedBusId={selectedBus?.id ?? null}
        selectedBusStops={selectedBusStops}
        selectedBusNextStopId={selectedBus?.nextStop?.id ?? null}
        selectedBusColor={selectedBusColor}
        userLocation={userLocation}
        camera={activeCamera}
        isDarkMode={isDarkMode}
        onSelectBus={handleSelectBus}
      />

      <FloatingSearch
        routes={routes}
        followedRoutes={followedChips}
        loadingRoutes={loadingRoutes}
        routesError={routesError}
        wsStatus={wsStatus}
        activeBusesCount={liveBuses.length}
        isDarkMode={isDarkMode}
        onAddRoute={handleAddRoute}
        onRemoveRoute={handleRemoveRoute}
        onRecenter={handleRecenter}
        onRetryRoutes={handleRetryRoutes}
        onHeaderHeightChange={setHeaderBottom}
      />

      <View style={[styles.sideControls, { top: sideControlTop }]}>
        <Pressable
          onPress={() => setDarkModeOverride(!isDarkMode)}
          style={({ pressed }) => [
            styles.sideBtn,
            isDarkMode ? styles.sideBtnDark : styles.sideBtnLight,
            pressed && styles.pressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={isDarkMode ? 'Activar modo claro' : 'Activar modo oscuro'}
        >
          <Ionicons
            name={isDarkMode ? 'sunny' : 'moon'}
            size={20}
            color={isDarkMode ? '#FBBF24' : '#111827'}
          />
        </Pressable>
      </View>

      <BusDetailsCard
        bus={selectedBus}
        route={selectedRoute}
        routeDetail={selectedRouteDetail}
        routeColor={selectedBusColor ?? '#2563EB'}
        isFollowing={isFollowing}
        isDarkMode={isDarkMode}
        onToggleFollow={() => setIsFollowing((prev) => !prev)}
        onClose={handleCloseCard}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  containerDark: {
    backgroundColor: '#111827',
  },
  sideControls: {
    position: 'absolute',
    right: 12,
    zIndex: 90,
    gap: 8,
  },
  sideBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 6,
  },
  sideBtnLight: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E5E7EB',
  },
  sideBtnDark: {
    backgroundColor: '#18181B',
    borderColor: '#27272A',
  },
  pressed: {
    opacity: 0.8,
  },
});
