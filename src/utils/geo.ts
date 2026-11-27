import type { Direction, LatLngTuple } from '@/types/api';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface NativeLatLng {
  latitude: number;
  longitude: number;
}

export function toNativeCoord(point: LatLngPoint): NativeLatLng {
  return { latitude: point.lat, longitude: point.lng };
}

export function tupleToNativeCoord(tuple: LatLngTuple): NativeLatLng {
  return { latitude: tuple[0], longitude: tuple[1] };
}

export function pathToNativeCoords(path: readonly LatLngTuple[]): NativeLatLng[] {
  return path.map(tupleToNativeCoord);
}

export function zoomToDelta(zoom: number): number {
  const clamped = Math.max(10, Math.min(19, zoom));
  return 360 / 2 ** clamped;
}

/** Normaliza texto para búsqueda sin distinguir mayúsculas ni tildes. */
export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function formatDistance(meters: number): string {
  const rounded = Math.max(0, Math.round(meters));
  if (rounded < 1000) {
    return `${rounded} m`;
  }
  return `${(rounded / 1000).toFixed(1)} km`;
}

export function formatEtaText(etaS: number, distanceM: number): string {
  if (etaS < 60) {
    return `a ${formatDistance(distanceM)}`;
  }
  const minutes = Math.max(1, Math.round(etaS / 60));
  return `llega en ${minutes} min`;
}

export function formatEtaSubtext(etaS: number, distanceM: number): string {
  if (etaS < 60) {
    const seconds = Math.max(1, Math.round(etaS));
    return `~${seconds} s`;
  }
  return `a ${formatDistance(distanceM)}`;
}

export function formatDirection(direction: Direction | null): string {
  if (direction === 'ida') {
    return 'Ida';
  }
  if (direction === 'vuelta') {
    return 'Vuelta';
  }
  return 'En tránsito';
}
