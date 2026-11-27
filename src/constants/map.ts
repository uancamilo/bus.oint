import type { LatLngPoint } from '@/utils/geo';

export interface MapStyleElement {
  featureType?: string;
  elementType?: string;
  stylers: Record<string, string | number | boolean>[];
}

export const MAX_FOLLOWED_ROUTES = 5;

export const MEDELLIN_CENTER: LatLngPoint = {
  lat: 6.2442,
  lng: -75.5812,
};

export const MEDELLIN_INITIAL_ZOOM = 13;

export const MEDELLIN_REGION = {
  latitude: MEDELLIN_CENTER.lat,
  longitude: MEDELLIN_CENTER.lng,
  latitudeDelta: 0.082,
  longitudeDelta: 0.082,
} as const;

/** Ubicación por defecto (Laureles, cerca a UPB), tomada de PaoloFront. */
export const DEFAULT_USER_LOCATION: LatLngPoint = {
  lat: 6.2415,
  lng: -75.589,
};

export const ROUTE_PALETTE = [
  '#EA580C', // Naranja cálido
  '#2563EB', // Azul vibrante
  '#7C3AED', // Púrpura
  '#059669', // Verde esmeralda
  '#DC2626', // Rojo
  '#0891B2', // Cian oscuro
  '#DB2777', // Rosa intenso
  '#D97706', // Ámbar
  '#4F46E5', // Índigo
  '#0D9488', // Turquesa
] as const;

/** Asigna un color determinista a partir del id oficial de la ruta (FNV-1a). */
export function getRouteColor(routeId: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < routeId.length; i += 1) {
    hash ^= routeId.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const index = (hash >>> 0) % ROUTE_PALETTE.length;
  return ROUTE_PALETTE[index] ?? ROUTE_PALETTE[0];
}

/** Devuelve el primer color de la paleta que no esté usado por otra ruta seguida. */
export function pickNextRouteColor(usedColors: ReadonlySet<string>): string {
  for (const color of ROUTE_PALETTE) {
    if (!usedColors.has(color)) {
      return color;
    }
  }
  return ROUTE_PALETTE[0];
}

export const UBER_MAP_STYLE: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#f5f5f5' }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#616161' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#f5f5f5' }] },
  {
    featureType: 'administrative.land_parcel',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#bdbdbd' }],
  },
  { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#eeeeee' }] },
  { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#757575' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#e5e5e5' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#ffffff' }] },
  {
    featureType: 'road.arterial',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#757575' }],
  },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#dadada' }] },
  {
    featureType: 'road.highway',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#616161' }],
  },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#e8e8e8' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#c9c9c9' }] },
];

export const UBER_DARK_MAP_STYLE: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#212121' }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#757575' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#212121' }] },
  { featureType: 'administrative', elementType: 'geometry', stylers: [{ color: '#757575' }] },
  { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#757575' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#181818' }] },
  { featureType: 'road', elementType: 'geometry.fill', stylers: [{ color: '#2c2c2c' }] },
  { featureType: 'road.highway', elementType: 'geometry.fill', stylers: [{ color: '#3c3c3c' }] },
  { featureType: 'transit', elementType: 'labels.text.fill', stylers: [{ color: '#757575' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#000000' }] },
];
