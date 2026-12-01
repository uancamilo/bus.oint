export interface ErrorResponse {
  error: string;
  message: string;
}

export type Direction = 'ida' | 'vuelta';

export type LatLngTuple = [number, number];

export interface RouteSummary {
  id: string;
  code: string;
  name: string;
  company: string;
  type: string;
  system: string;
  lengthM: number;
  stopCount: number;
  plannable: boolean;
}

export interface Bounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export type CircuitSegmentKind = 'service' | 'connector' | 'deadhead';

export interface CircuitSegment {
  kind: CircuitSegmentKind;
  direction?: Direction;
  startM: number;
  endM: number;
}

export interface RouteDetailStop {
  id: string;
  direction: Direction;
  seq: number;
  atM: number;
  address: string | null;
  lat: number;
  lng: number;
}

export interface RouteDetail extends RouteSummary {
  bounds: Bounds;
  path: LatLngTuple[];
  segments: CircuitSegment[];
  stops: RouteDetailStop[];
}

export interface RouteRef {
  id: string;
  code: string;
  name: string;
}

export interface StopDetail {
  id: string;
  address: string | null;
  lat: number;
  lng: number;
  routes: RouteRef[];
}

export interface NearbyStop extends StopDetail {
  distanceM: number;
}

export interface HealthResponse {
  status: 'ok';
  uptimeS: number;
  network: {
    generatedAt: string;
    routes: number;
    stops: number;
    footpaths: number;
    sources: {
      routes: { file: string; updatedAt: string };
      stops: {
        file: string;
        updatedFrom: string;
        updatedTo: string;
      };
    };
  };
  simulation: {
    buses: number;
    spacingM: number;
    speedKmh: number;
    realtimeClients: number;
  };
}

export interface BusNextStop {
  id: string;
  seq: number;
  distanceM: number;
  etaS: number;
}

export interface BusState {
  id: string;
  routeId: string;
  lat: number;
  lng: number;
  heading: number;
  direction: Direction | null;
  visible: boolean;
  atM: number;
  nextStop: BusNextStop | null;
}

export interface RouteBuses {
  routeId: string;
  at: number;
  buses: BusState[];
}

export interface BusArrival {
  busId: string;
  etaS: number;
  distanceM: number;
}

export interface StopRouteArrivals {
  route: RouteRef;
  direction: Direction;
  seq: number;
  arrivals: BusArrival[];
}

export interface StopArrivals {
  stopId: string;
  at: number;
  routes: StopRouteArrivals[];
}

export type PlaceSource = 'lugar' | 'parada' | 'osm';

export interface PlaceResult {
  id: string;
  name: string;
  detail: string;
  lat: number;
  lng: number;
  source: PlaceSource;
}

export interface PlaceSearchResponse {
  results: PlaceResult[];
  external: {
    used: boolean;
    cached: boolean;
    error?: string;
  };
  attribution?: string;
}

export interface LegPlace {
  name: string;
  lat: number;
  lng: number;
  stopId?: string;
}

export interface LegCommon {
  from: LegPlace;
  to: LegPlace;
  departAt: number;
  arriveAt: number;
  durationS: number;
  distanceM: number;
  path: LatLngTuple[];
}

export interface WalkLeg extends LegCommon {
  type: 'walk';
}

export interface BusLeg extends LegCommon {
  type: 'bus';
  route: RouteRef;
  direction: Direction;
  busId: string;
  waitS: number;
  stopCount: number;
}

export type JourneyLeg = WalkLeg | BusLeg;

export interface Journey {
  departAt: number;
  arriveAt: number;
  durationS: number;
  transfers: number;
  walkM: number;
  waitS: number;
  routeCodes: string[];
  legs: JourneyLeg[];
}

export interface PlanResponse {
  at: number;
  journeys: Journey[];
  notices: string[];
}

export interface GetRoutesParams {
  q?: string;
  tipo?: string;
  limite?: number;
}

export interface GetNearbyStopsParams {
  lat: number;
  lng: number;
  radio?: number;
  limite?: number;
}

export interface GetStopArrivalsParams {
  proximos?: number;
}

export interface SearchPlacesParams {
  q: string;
  externo?: boolean;
  limite?: number;
}

export interface PlanTripParams {
  origenLat: number;
  origenLng: number;
  destinoLat: number;
  destinoLng: number;
  origenNombre?: string;
  destinoNombre?: string;
}

export interface RealtimeSubscribeMessage {
  type: 'subscribe';
  routeIds: string[];
}

export type RealtimeClientMessage = RealtimeSubscribeMessage;

export interface RealtimeWelcomeMessage {
  type: 'welcome';
  tickMs: number;
  maxRoutes: number;
}

export interface RealtimeSubscribedMessage {
  type: 'subscribed';
  routeIds: string[];
  unknownRouteIds: string[];
}

export interface RealtimeBusesMessage {
  type: 'buses';
  at: number;
  routes: Record<string, BusState[]>;
}

export interface RealtimeErrorMessage {
  type: 'error';
  message: string;
}

export type RealtimeServerMessage =
  RealtimeWelcomeMessage | RealtimeSubscribedMessage | RealtimeBusesMessage | RealtimeErrorMessage;

export type RealtimeStatus = 'connecting' | 'open' | 'reconnecting' | 'closed';
