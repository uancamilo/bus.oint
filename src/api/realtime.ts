import { REALTIME_URL } from '@/api/config';
import type {
  BusState,
  Direction,
  RealtimeServerMessage,
  RealtimeStatus,
  RealtimeSubscribeMessage,
} from '@/types/api';

const INITIAL_RECONNECT_DELAY_MS = 1_000;
const MAX_RECONNECT_DELAY_MS = 15_000;
const DEFAULT_MAX_ROUTES = 20;

export interface RealtimeConnectionOptions {
  url?: string;
  onBuses: (routes: Record<string, BusState[]>, at: number) => void;
  onStatus?: (status: RealtimeStatus) => void;
  onError?: (message: string) => void;
}

export interface RealtimeConnection {
  subscribe: (routeIds: readonly string[]) => void;
  close: () => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isDirection(value: unknown): value is Direction {
  return value === 'ida' || value === 'vuelta';
}

function isBusState(value: unknown): value is BusState {
  if (!isRecord(value)) {
    return false;
  }
  const nextStop = value.nextStop;
  const validNextStop =
    nextStop === null ||
    (isRecord(nextStop) &&
      typeof nextStop.id === 'string' &&
      typeof nextStop.seq === 'number' &&
      typeof nextStop.distanceM === 'number' &&
      typeof nextStop.etaS === 'number');

  return (
    typeof value.id === 'string' &&
    typeof value.routeId === 'string' &&
    typeof value.lat === 'number' &&
    typeof value.lng === 'number' &&
    typeof value.heading === 'number' &&
    (value.direction === null || isDirection(value.direction)) &&
    typeof value.visible === 'boolean' &&
    typeof value.atM === 'number' &&
    validNextStop
  );
}

function parseServerMessage(raw: unknown): RealtimeServerMessage | null {
  if (typeof raw !== 'string') {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!isRecord(parsed) || typeof parsed.type !== 'string') {
    return null;
  }

  switch (parsed.type) {
    case 'welcome':
      if (typeof parsed.tickMs === 'number' && typeof parsed.maxRoutes === 'number') {
        return { type: 'welcome', tickMs: parsed.tickMs, maxRoutes: parsed.maxRoutes };
      }
      return null;

    case 'subscribed':
      if (
        Array.isArray(parsed.routeIds) &&
        parsed.routeIds.every((id) => typeof id === 'string') &&
        Array.isArray(parsed.unknownRouteIds) &&
        parsed.unknownRouteIds.every((id) => typeof id === 'string')
      ) {
        return {
          type: 'subscribed',
          routeIds: parsed.routeIds,
          unknownRouteIds: parsed.unknownRouteIds,
        };
      }
      return null;

    case 'buses': {
      if (typeof parsed.at !== 'number' || !isRecord(parsed.routes)) {
        return null;
      }
      const routes: Record<string, BusState[]> = {};
      for (const [routeId, candidateList] of Object.entries(parsed.routes)) {
        if (!Array.isArray(candidateList) || !candidateList.every(isBusState)) {
          return null;
        }
        routes[routeId] = candidateList;
      }
      return { type: 'buses', at: parsed.at, routes };
    }

    case 'error':
      if (typeof parsed.message === 'string') {
        return { type: 'error', message: parsed.message };
      }
      return null;

    default:
      return null;
  }
}

export function createRealtimeConnection(options: RealtimeConnectionOptions): RealtimeConnection {
  const url = options.url ?? REALTIME_URL;

  let socket: WebSocket | null = null;
  let closed = false;
  let status: RealtimeStatus = 'connecting';
  let reconnectAttempt = 0;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let maxRoutes = DEFAULT_MAX_ROUTES;
  let desiredRouteIds: string[] = [];
  let receivedWelcome = false;

  const setStatus = (next: RealtimeStatus): void => {
    if (status === next) {
      return;
    }
    status = next;
    options.onStatus?.(next);
  };

  const clearReconnectTimer = (): void => {
    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  const sendSubscribe = (): void => {
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      return;
    }
    const payload: RealtimeSubscribeMessage = {
      type: 'subscribe',
      routeIds: desiredRouteIds.slice(0, maxRoutes),
    };
    socket.send(JSON.stringify(payload));
  };

  const scheduleReconnect = (): void => {
    if (closed || reconnectTimer !== null) {
      return;
    }
    setStatus('reconnecting');
    const delayMs = Math.min(
      INITIAL_RECONNECT_DELAY_MS * 2 ** reconnectAttempt,
      MAX_RECONNECT_DELAY_MS
    );
    reconnectAttempt += 1;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, delayMs);
  };

  const connect = (): void => {
    if (closed) {
      return;
    }
    receivedWelcome = false;

    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      scheduleReconnect();
      return;
    }

    socket = ws;

    ws.onopen = () => {
      if (closed || socket !== ws) {
        return;
      }
      reconnectAttempt = 0;
      setStatus('open');
    };

    ws.onmessage = (event) => {
      if (closed || socket !== ws) {
        return;
      }
      const message = parseServerMessage(event.data);
      if (!message) {
        return;
      }

      if (message.type === 'welcome') {
        receivedWelcome = true;
        if (Number.isInteger(message.maxRoutes) && message.maxRoutes > 0) {
          maxRoutes = message.maxRoutes;
        }
        if (desiredRouteIds.length > 0) {
          sendSubscribe();
        }
        return;
      }

      if (message.type === 'buses') {
        options.onBuses(message.routes, message.at);
        return;
      }

      if (message.type === 'error') {
        options.onError?.(message.message);
      }
    };

    ws.onerror = () => {
      // El evento close gestiona el estado reconnecting y la reconexión exponencial.
    };

    ws.onclose = () => {
      if (socket === ws) {
        socket = null;
      }
      if (!closed) {
        scheduleReconnect();
      }
    };
  };

  options.onStatus?.('connecting');
  connect();

  return {
    subscribe(routeIds: readonly string[]): void {
      if (closed) {
        return;
      }
      desiredRouteIds = Array.from(new Set(routeIds));
      if (socket && socket.readyState === WebSocket.OPEN && receivedWelcome) {
        sendSubscribe();
      }
    },

    close(): void {
      if (closed) {
        return;
      }
      closed = true;
      clearReconnectTimer();
      if (socket) {
        socket.onopen = null;
        socket.onmessage = null;
        socket.onerror = null;
        socket.onclose = null;
        if (socket.readyState === WebSocket.CONNECTING || socket.readyState === WebSocket.OPEN) {
          socket.close();
        }
        socket = null;
      }
      setStatus('closed');
    },
  };
}
