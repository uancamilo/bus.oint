import { API_URL } from '@/api/config';
import type {
  GetNearbyStopsParams,
  GetRoutesParams,
  GetStopArrivalsParams,
  HealthResponse,
  NearbyStop,
  PlanResponse,
  PlanTripParams,
  PlaceSearchResponse,
  RouteBuses,
  RouteDetail,
  RouteSummary,
  SearchPlacesParams,
  StopArrivals,
  StopDetail,
} from '@/types/api';

const REQUEST_TIMEOUT_MS = 10_000;

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

function isErrorPayload(value: unknown): value is { error: string; message: string } {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return typeof record.error === 'string' && typeof record.message === 'string';
}

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      searchParams.set(key, String(value));
    }
  }
  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

async function requestJson<T>(path: string): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_URL}${path}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      let code = 'http_error';
      let message = response.statusText || `Error HTTP ${response.status}`;

      try {
        const body: unknown = await response.json();
        if (isErrorPayload(body)) {
          code = body.error;
          message = body.message;
        }
      } catch {
        // Ignorar cuerpos no JSON y conservar el mensaje por defecto.
      }

      throw new ApiError(response.status, code, message);
    }

    return (await response.json()) as T;
  } catch (error: unknown) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (controller.signal.aborted) {
      throw new ApiError(0, 'timeout', 'La solicitud tardó más de 10 segundos en responder.');
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

let allRoutesCache: RouteSummary[] | null = null;
let allRoutesPromise: Promise<RouteSummary[]> | null = null;

export function clearRoutesCache(): void {
  allRoutesCache = null;
  allRoutesPromise = null;
}

export async function getRoutes(params?: GetRoutesParams): Promise<RouteSummary[]> {
  const hasFilters =
    params !== undefined &&
    (params.q !== undefined || params.tipo !== undefined || params.limite !== undefined);

  if (!hasFilters) {
    if (allRoutesCache) {
      return allRoutesCache;
    }
    if (!allRoutesPromise) {
      allRoutesPromise = requestJson<RouteSummary[]>('/rutas')
        .then((routes) => {
          allRoutesCache = routes;
          return routes;
        })
        .catch((error: unknown) => {
          allRoutesPromise = null;
          throw error;
        });
    }
    return allRoutesPromise;
  }

  const query = buildQuery({
    q: params.q,
    tipo: params.tipo,
    limite: params.limite,
  });
  return requestJson<RouteSummary[]>(`/rutas${query}`);
}

export function getRoute(id: string): Promise<RouteDetail> {
  return requestJson<RouteDetail>(`/rutas/${encodeURIComponent(id)}`);
}

export function getRouteBuses(id: string): Promise<RouteBuses> {
  return requestJson<RouteBuses>(`/rutas/${encodeURIComponent(id)}/buses`);
}

export function getNearbyStops(params: GetNearbyStopsParams): Promise<NearbyStop[]> {
  const query = buildQuery({
    lat: params.lat,
    lng: params.lng,
    radio: params.radio,
    limite: params.limite,
  });
  return requestJson<NearbyStop[]>(`/paradas/cercanas${query}`);
}

export function getStop(id: string): Promise<StopDetail> {
  return requestJson<StopDetail>(`/paradas/${encodeURIComponent(id)}`);
}

export function getStopArrivals(id: string, params?: GetStopArrivalsParams): Promise<StopArrivals> {
  const query = buildQuery({ proximos: params?.proximos });
  return requestJson<StopArrivals>(`/paradas/${encodeURIComponent(id)}/llegadas${query}`);
}

export function searchPlaces(
  q: string,
  options?: Omit<SearchPlacesParams, 'q'>
): Promise<PlaceSearchResponse> {
  const query = buildQuery({
    q,
    externo: options?.externo,
    limite: options?.limite,
  });
  return requestJson<PlaceSearchResponse>(`/lugares${query}`);
}

export function planTrip(params: PlanTripParams): Promise<PlanResponse> {
  const query = buildQuery({
    origenLat: params.origenLat,
    origenLng: params.origenLng,
    destinoLat: params.destinoLat,
    destinoLng: params.destinoLng,
    origenNombre: params.origenNombre,
    destinoNombre: params.destinoNombre,
  });
  return requestJson<PlanResponse>(`/viajes${query}`);
}

export function getHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>('/health');
}
