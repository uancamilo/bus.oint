import type { BusState, RouteDetail, RouteDetailStop } from '@/types/api';
import type { LatLngPoint } from '@/utils/geo';

export interface MapCameraTarget {
  lat: number;
  lng: number;
  zoom: number;
  /** Permite disparar un recentrado aunque las coordenadas coincidan con el destino anterior. */
  nonce: number;
}

export interface FollowedRouteMapItem {
  id: string;
  code: string;
  name: string;
  color: string;
  detail: RouteDetail | null;
}

export interface BusMapProps {
  routes: readonly FollowedRouteMapItem[];
  buses: readonly BusState[];
  selectedBusId: string | null;
  selectedBusStops: readonly RouteDetailStop[];
  selectedBusNextStopId: string | null;
  selectedBusColor: string | null;
  userLocation: LatLngPoint;
  camera: MapCameraTarget | null;
  isDarkMode: boolean;
  onSelectBus: (bus: BusState) => void;
}
