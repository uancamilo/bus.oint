import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Fragment, memo, useEffect, useMemo, useRef } from 'react';
import {
  Circle,
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  useMap,
} from 'react-leaflet';
import { StyleSheet, View } from 'react-native';

import type {
  BusMapProps,
  FollowedRouteMapItem,
  MapCameraTarget,
} from '@/components/features/map/bus-map.types';
import { MEDELLIN_CENTER, MEDELLIN_INITIAL_ZOOM } from '@/constants/map';
import type { BusState, RouteDetailStop } from '@/types/api';
import type { LatLngPoint } from '@/utils/geo';

const MAP_STYLE_TAG_ID = 'bus-point-leaflet-styles';

const LEAFLET_CUSTOM_CSS = `
.bus-point-map {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
}
.bus-point-map .leaflet-container {
  width: 100%;
  height: 100%;
  background: #e5e7eb;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.bus-point-map-dark .leaflet-container {
  background: #111827;
}
.bus-point-map-dark .leaflet-tile-pane {
  filter: invert(1) hue-rotate(180deg) brightness(0.92) contrast(0.9);
}
.bus-point-map-dark .leaflet-control-attribution {
  background: rgba(17, 24, 39, 0.85);
  color: #d1d5db;
}
.bus-point-map-dark .leaflet-control-attribution a {
  color: #93c5fd;
}
.bus-point-marker-icon {
  background: transparent;
  border: none;
  transition: transform 0.85s linear;
}
.leaflet-zoom-anim .bus-point-marker-icon {
  transition: none !important;
}
`;

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function createBusDivIcon(
  code: string,
  color: string,
  heading: number,
  isSelected: boolean,
  busId: string
): L.DivIcon {
  const safeCode = escapeHtml(code);
  const safeBusId = escapeHtml(busId);
  const safeColor = escapeHtml(color);
  const roundedHeading = Math.round(heading);
  const scale = isSelected ? 'transform: scale(1.08);' : '';
  const borderWidth = isSelected ? '2.5px' : '2px';
  const ring = isSelected
    ? `<div style="position:absolute;width:48px;height:48px;border-radius:24px;border:2.5px solid ${safeColor};background:${safeColor}26;pointer-events:none;"></div>`
    : '';

  const html = `
    <div
      role="button"
      aria-label="Bus ruta ${safeCode}"
      data-bus-id="${safeBusId}"
      style="position:relative;width:52px;height:52px;display:flex;align-items:center;justify-content:center;cursor:pointer;"
    >
      ${ring}
      <div style="position:absolute;inset:0;display:flex;align-items:flex-start;justify-content:center;transform:rotate(${roundedHeading}deg);pointer-events:none;">
        <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-bottom:10px solid ${safeColor};margin-top:-1px;filter:drop-shadow(0 1px 1px rgba(0,0,0,0.35));"></div>
      </div>
      <div style="width:38px;height:38px;border-radius:19px;background:#121212;border:${borderWidth} solid #FFFFFF;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 4px 8px rgba(0,0,0,0.35);${scale}">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="#FFFFFF" aria-hidden="true" style="display:block;margin-bottom:1px;">
          <path d="M4 16c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4s-8 .5-8 4v10zm3.5 1c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm1.5-6H6V6h12v5z"/>
        </svg>
        <span style="font-size:9px;line-height:9px;font-weight:900;color:${safeColor};max-width:34px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${safeCode}</span>
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'bus-point-marker-icon',
    iconSize: [52, 52],
    iconAnchor: [26, 26],
  });
}

function CameraController({ camera }: { camera: MapCameraTarget | null }) {
  const map = useMap();
  const lastAppliedNonceRef = useRef<number | null>(null);

  useEffect(() => {
    const container = map.getContainer();
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(container);
    return () => {
      observer.disconnect();
    };
  }, [map]);

  useEffect(() => {
    if (!camera) {
      return;
    }
    if (camera.nonce !== 0) {
      if (lastAppliedNonceRef.current === camera.nonce) {
        return;
      }
      lastAppliedNonceRef.current = camera.nonce;
    }
    map.setView([camera.lat, camera.lng], camera.zoom, { animate: true, duration: 0.6 });
  }, [camera, map]);

  return null;
}

const WebRoutePolylines = memo(function WebRoutePolylines({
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
        return (
          <Fragment key={route.id}>
            <Polyline
              positions={path}
              pathOptions={{
                color: route.color,
                weight: 9,
                opacity: 0.28,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />
            <Polyline
              positions={path}
              pathOptions={{
                color: route.color,
                weight: 4.5,
                opacity: 0.95,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />
          </Fragment>
        );
      })}
    </>
  );
});

const WebSelectedStops = memo(function WebSelectedStops({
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
          <CircleMarker
            key={`${stop.direction}-${stop.seq}-${stop.id}`}
            center={[stop.lat, stop.lng]}
            radius={isNext ? 6.5 : 4}
            pathOptions={{
              color: isNext ? '#FFFFFF' : '#1F2937',
              weight: isNext ? 2.5 : 1.8,
              fillColor: isNext ? color : '#FFFFFF',
              fillOpacity: 1,
            }}
          />
        );
      })}
    </>
  );
});

const WebUserLocation = memo(function WebUserLocation({ location }: { location: LatLngPoint }) {
  return (
    <>
      <Circle
        center={[location.lat, location.lng]}
        radius={45}
        pathOptions={{
          color: 'rgba(37, 99, 235, 0.4)',
          weight: 1,
          fillColor: 'rgba(37, 99, 235, 0.14)',
          fillOpacity: 1,
        }}
      />
      <CircleMarker
        center={[location.lat, location.lng]}
        radius={7}
        pathOptions={{
          color: '#FFFFFF',
          weight: 2.5,
          fillColor: '#2563EB',
          fillOpacity: 1,
        }}
      />
    </>
  );
});

interface WebBusMarkerProps {
  bus: BusState;
  routeCode: string;
  routeColor: string;
  isSelected: boolean;
  onSelectBus: (bus: BusState) => void;
}

const WebBusMarker = memo(function WebBusMarker({
  bus,
  routeCode,
  routeColor,
  isSelected,
  onSelectBus,
}: WebBusMarkerProps) {
  const latestBusRef = useRef(bus);
  const latestOnSelectRef = useRef(onSelectBus);

  useEffect(() => {
    latestBusRef.current = bus;
    latestOnSelectRef.current = onSelectBus;
  }, [bus, onSelectBus]);

  const icon = useMemo(
    () => createBusDivIcon(routeCode, routeColor, bus.heading, isSelected, bus.id),
    [routeCode, routeColor, bus.heading, isSelected, bus.id]
  );

  const eventHandlers = useMemo(
    () => ({
      click: () => {
        latestOnSelectRef.current(latestBusRef.current);
      },
    }),
    []
  );

  return (
    <Marker
      position={[bus.lat, bus.lng]}
      icon={icon}
      zIndexOffset={isSelected ? 1000 : 100}
      eventHandlers={eventHandlers}
    />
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
  useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }
    if (!document.getElementById(MAP_STYLE_TAG_ID)) {
      const styleEl = document.createElement('style');
      styleEl.id = MAP_STYLE_TAG_ID;
      styleEl.textContent = LEAFLET_CUSTOM_CSS;
      document.head.appendChild(styleEl);
    }
  }, []);

  const routeMetaById = useMemo(() => {
    const map = new Map<string, { code: string; color: string }>();
    for (const route of routes) {
      map.set(route.id, { code: route.code, color: route.color });
    }
    return map;
  }, [routes]);

  return (
    <View style={styles.container}>
      <div className={isDarkMode ? 'bus-point-map bus-point-map-dark' : 'bus-point-map'}>
        <MapContainer
          center={[MEDELLIN_CENTER.lat, MEDELLIN_CENTER.lng]}
          zoom={MEDELLIN_INITIAL_ZOOM}
          zoomControl={false}
          attributionControl
        >
          <TileLayer
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            maxZoom={19}
          />
          <CameraController camera={camera} />
          <WebRoutePolylines routes={routes} />
          {selectedBusStops.length > 0 ? (
            <WebSelectedStops
              stops={selectedBusStops}
              nextStopId={selectedBusNextStopId}
              color={selectedBusColor ?? '#2563EB'}
            />
          ) : null}
          <WebUserLocation location={userLocation} />
          {buses.map((bus) => {
            const meta = routeMetaById.get(bus.routeId);
            return (
              <WebBusMarker
                key={bus.id}
                bus={bus}
                routeCode={meta?.code ?? bus.routeId}
                routeColor={meta?.color ?? '#2563EB'}
                isSelected={bus.id === selectedBusId}
                onSelectBus={onSelectBus}
              />
            );
          })}
        </MapContainer>
      </div>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
  },
});
