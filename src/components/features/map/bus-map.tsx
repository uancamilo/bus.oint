import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { Fragment, memo, useEffect, useMemo, useRef } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import MapView, { Circle, Marker, Polyline } from 'react-native-maps';

import type { BusMapProps, FollowedRouteMapItem } from '@/components/features/map/bus-map.types';
import { MEDELLIN_REGION, UBER_DARK_MAP_STYLE, UBER_MAP_STYLE } from '@/constants/map';
import type { BusState, RouteDetailStop } from '@/types/api';
import { type LatLngPoint, pathToNativeCoords, toNativeCoord, zoomToDelta } from '@/utils/geo';

const NativeRoutePolylines = memo(function NativeRoutePolylines({
  routes,
}: {
  routes: readonly FollowedRouteMapItem[];
}) {
  return (
    <>
      {routes.map((route) => {
        const path = route.detail?.path;
        if (!path || path.length === 0) {
          return null;
        }
        const coordinates = pathToNativeCoords(path);
        return (
          <Fragment key={route.id}>
            <Polyline
              coordinates={coordinates}
              strokeColor={`${route.color}40`}
              strokeWidth={8}
              lineCap="round"
              lineJoin="round"
            />
            <Polyline
              coordinates={coordinates}
              strokeColor={route.color}
              strokeWidth={4.5}
              lineCap="round"
              lineJoin="round"
            />
          </Fragment>
        );
      })}
    </>
  );
});

const NativeSelectedStops = memo(function NativeSelectedStops({
  stops,
  nextStopId,
  color,
}: {
  stops: readonly RouteDetailStop[];
  nextStopId: string | null;
  color: string;
}) {
  return (
    <>
      {stops.map((stop) => {
        const isNext = stop.id === nextStopId;
        return (
          <Marker
            key={`${stop.direction}-${stop.seq}-${stop.id}`}
            coordinate={{ latitude: stop.lat, longitude: stop.lng }}
            anchor={{ x: 0.5, y: 0.5 }}
            tracksViewChanges={false}
          >
            <View
              style={[
                styles.stopDot,
                isNext && {
                  width: 14,
                  height: 14,
                  borderRadius: 7,
                  backgroundColor: color,
                  borderColor: '#FFFFFF',
                  borderWidth: 2.5,
                },
              ]}
            />
          </Marker>
        );
      })}
    </>
  );
});

const NativeUserMarker = memo(function NativeUserMarker({ location }: { location: LatLngPoint }) {
  const coordinate = toNativeCoord(location);
  return (
    <>
      <Circle
        center={coordinate}
        radius={45}
        fillColor="rgba(37, 99, 235, 0.12)"
        strokeColor="rgba(37, 99, 235, 0.35)"
        strokeWidth={1}
      />
      <Marker coordinate={coordinate} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
        <View style={styles.userContainer}>
          <View style={styles.userHalo} />
          <View style={styles.userDot}>
            <View style={styles.userInnerDot} />
          </View>
        </View>
      </Marker>
    </>
  );
});

interface NativeBusMarkerProps {
  bus: BusState;
  routeCode: string;
  routeColor: string;
  isSelected: boolean;
  onSelectBus: (bus: BusState) => void;
}

const NativeBusMarker = memo(function NativeBusMarker({
  bus,
  routeCode,
  routeColor,
  isSelected,
  onSelectBus,
}: NativeBusMarkerProps) {
  return (
    <Marker
      coordinate={{ latitude: bus.lat, longitude: bus.lng }}
      anchor={{ x: 0.5, y: 0.5 }}
      onPress={() => onSelectBus(bus)}
      tracksViewChanges
    >
      <View style={styles.busContainer}>
        {isSelected ? (
          <View
            style={[
              styles.selectedRing,
              { borderColor: routeColor, backgroundColor: `${routeColor}25` },
            ]}
          />
        ) : null}

        <View style={[styles.bearingContainer, { transform: [{ rotate: `${bus.heading}deg` }] }]}>
          <Ionicons name="caret-up" size={13} color={routeColor} style={styles.bearingCaret} />
        </View>

        <View style={[styles.markerBody, isSelected && styles.markerBodySelected]}>
          <FontAwesome5 name="bus" size={12} color="#FFFFFF" />
          <Text style={[styles.codeText, { color: routeColor }]} numberOfLines={1}>
            {routeCode}
          </Text>
        </View>
      </View>
    </Marker>
  );
});

export function BusMap({
  routes,
  buses,
  selectedBusId,
  selectedBusStops,
  selectedBusNextStopId,
  selectedBusColor,
  userLocation,
  camera,
  isDarkMode,
  onSelectBus,
}: BusMapProps) {
  const mapRef = useRef<MapView | null>(null);
  const lastAppliedNonceRef = useRef<number | null>(null);

  useEffect(() => {
    if (!camera || !mapRef.current) {
      return;
    }
    if (camera.nonce !== 0) {
      if (lastAppliedNonceRef.current === camera.nonce) {
        return;
      }
      lastAppliedNonceRef.current = camera.nonce;
    }
    const delta = zoomToDelta(camera.zoom);
    mapRef.current.animateToRegion(
      {
        latitude: camera.lat,
        longitude: camera.lng,
        latitudeDelta: delta,
        longitudeDelta: delta,
      },
      650
    );
  }, [camera]);

  const routeMetaById = useMemo(() => {
    const map = new Map<string, { code: string; color: string }>();
    for (const route of routes) {
      map.set(route.id, { code: route.code, color: route.color });
    }
    return map;
  }, [routes]);

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={MEDELLIN_REGION}
        mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
        userInterfaceStyle={isDarkMode ? 'dark' : 'light'}
        customMapStyle={
          Platform.OS === 'android'
            ? isDarkMode
              ? UBER_DARK_MAP_STYLE
              : UBER_MAP_STYLE
            : undefined
        }
        showsCompass={false}
        showsMyLocationButton={false}
        toolbarEnabled={false}
        showsUserLocation={false}
      >
        <NativeRoutePolylines routes={routes} />
        {selectedBusStops.length > 0 ? (
          <NativeSelectedStops
            stops={selectedBusStops}
            nextStopId={selectedBusNextStopId}
            color={selectedBusColor ?? '#2563EB'}
          />
        ) : null}
        <NativeUserMarker location={userLocation} />
        {buses.map((bus) => {
          const meta = routeMetaById.get(bus.routeId);
          return (
            <NativeBusMarker
              key={bus.id}
              bus={bus}
              routeCode={meta?.code ?? bus.routeId}
              routeColor={meta?.color ?? '#2563EB'}
              isSelected={bus.id === selectedBusId}
              onSelectBus={onSelectBus}
            />
          );
        })}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
  },
  map: {
    ...StyleSheet.absoluteFill,
  },
  stopDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#1F2937',
  },
  userContainer: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userHalo: {
    position: 'absolute',
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(37, 99, 235, 0.25)',
  },
  userDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#2563EB',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userInnerDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
  },
  busContainer: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedRing: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2.5,
  },
  bearingContainer: {
    position: 'absolute',
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  bearingCaret: {
    marginTop: -3,
  },
  markerBody: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#121212',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 6,
  },
  markerBodySelected: {
    borderWidth: 2.5,
    transform: [{ scale: 1.08 }],
  },
  codeText: {
    fontSize: 9,
    fontWeight: '900',
    marginTop: -1,
    maxWidth: 32,
  },
});
