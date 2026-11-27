import { AppState, type AppStateStatus } from 'react-native';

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
const DEFAULT_TICK_MS = 1_000;
const MIN_STALE_TIMEOUT_MS = 10_000;
const KEEPALIVE_SUBSCRIBE_INTERVAL_MS = 5 * 60_000;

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
  let watchdogTimer: ReturnType<typeof setTimeout> | null = null;
  let keepAliveTimer: ReturnType<typeof setInterval> | null = null;
  let maxRoutes = DEFAULT_MAX_ROUTES;
  let tickMs = DEFAULT_TICK_MS;
  let lastMessageAt = 0;
  let desiredRouteIds: string[] = [];
  let receivedWelcome = false;

  const getStaleLimitMs = (): number => Math.max(MIN_STALE_TIMEOUT_MS, 5 * tickMs);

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

  const clearWatchdogTimer = (): void => {
    if (watchdogTimer !== null) {
      clearTimeout(watchdogTimer);
      watchdogTimer = null;
    }
  };

  const clearKeepAliveTimer = (): void => {
    if (keepAliveTimer !== null) {
      clearInterval(keepAliveTimer);
      keepAliveTimer = null;
    }
  };

  const detachAndCloseSocket = (): void => {
    clearKeepAliveTimer();
    if (!socket) {
      return;
    }
    const current = socket;
    socket = null;
    current.onopen = null;
    current.onmessage = null;
    current.onerror = null;
    current.onclose = null;
    if (current.readyState === WebSocket.CONNECTING || current.readyState === WebSocket.OPEN) {
      try {
        current.close();
      } catch {
        // Ignorar errores al cerrar una conexión potencialmente muerta.
      }
    }
  };

  const resetWatchdog = (): void => {
    clearWatchdogTimer();
    if (closed || !socket || desiredRouteIds.length === 0) {
      return;
    }
    watchdogTimer = setTimeout(() => {
      watchdogTimer = null;
      if (closed || desiredRouteIds.length === 0) {
        return;
      }
      detachAndCloseSocket();
      scheduleReconnect();
    }, getStaleLimitMs());
  };

  const sendSubscribe = (resetStaleClock = true): void => {
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      return;
    }
    const payload: RealtimeSubscribeMessage = {
      type: 'subscribe',
      routeIds: desiredRouteIds.slice(0, maxRoutes),
    };
    socket.send(JSON.stringify(payload));
    if (payload.routeIds.length > 0) {
      if (resetStaleClock) {
        lastMessageAt = Date.now();
        resetWatchdog();
      } else if (watchdogTimer === null) {
        resetWatchdog();
      }
    } else {
      clearWatchdogTimer();
    }
  };

  const startKeepAliveTimer = (): void => {
    clearKeepAliveTimer();
    if (closed || KEEPALIVE_SUBSCRIBE_INTERVAL_MS <= 0) {
      return;
    }
    keepAliveTimer = setInterval(() => {
      if (closed || !socket || socket.readyState !== WebSocket.OPEN || !receivedWelcome) {
        clearKeepAliveTimer();
        return;
      }
      sendSubscribe(false);
    }, KEEPALIVE_SUBSCRIBE_INTERVAL_MS);
  };

  const scheduleReconnect = (): void => {
    if (closed || reconnectTimer !== null) {
      return;
    }
    clearWatchdogTimer();
    clearKeepAliveTimer();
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
    clearWatchdogTimer();
    clearKeepAliveTimer();
    receivedWelcome = false;

    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      scheduleReconnect();
      return;
    }

    socket = ws;
    if (desiredRouteIds.length > 0) {
      resetWatchdog();
    }

    ws.onopen = () => {
      if (closed || socket !== ws) {
        return;
      }
      setStatus('open');
      if (desiredRouteIds.length > 0) {
        resetWatchdog();
      }
    };

    ws.onmessage = (event) => {
      if (closed || socket !== ws) {
        return;
      }
      const message = parseServerMessage(event.data);
      if (!message) {
        return;
      }

      lastMessageAt = Date.now();
      if (desiredRouteIds.length > 0) {
        resetWatchdog();
      }

      if (message.type === 'welcome') {
        receivedWelcome = true;
        reconnectAttempt = 0;
        if (Number.isFinite(message.tickMs) && message.tickMs > 0) {
          tickMs = message.tickMs;
        }
        if (Number.isInteger(message.maxRoutes) && message.maxRoutes > 0) {
          maxRoutes = message.maxRoutes;
        }
        if (desiredRouteIds.length > 0) {
          sendSubscribe();
        }
        startKeepAliveTimer();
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
      clearWatchdogTimer();
      clearKeepAliveTimer();
      if (!closed) {
        scheduleReconnect();
      }
    };
  };

  const handleAppStateChange = (nextState: AppStateStatus): void => {
    if (closed || nextState !== 'active' || desiredRouteIds.length === 0) {
      return;
    }
    const isStale = lastMessageAt === 0 || Date.now() - lastMessageAt > getStaleLimitMs();
    if (isStale) {
      clearReconnectTimer();
      clearWatchdogTimer();
      detachAndCloseSocket();
      setStatus('reconnecting');
      connect();
    }
  };

  const appStateSubscription = AppState.addEventListener('change', handleAppStateChange);

  options.onStatus?.('connecting');
  connect();

  return {
    subscribe(routeIds: readonly string[]): void {
      if (closed) {
        return;
      }
      desiredRouteIds = Array.from(new Set(routeIds));
      if (desiredRouteIds.length === 0) {
        clearWatchdogTimer();
      }
      if (socket && socket.readyState === WebSocket.OPEN && receivedWelcome) {
        sendSubscribe();
      }
    },

    close(): void {
      if (closed) {
        return;
      }
      closed = true;
      appStateSubscription.remove();
      clearReconnectTimer();
      clearWatchdogTimer();
      clearKeepAliveTimer();
      detachAndCloseSocket();
      setStatus('closed');
    },
  };
}
