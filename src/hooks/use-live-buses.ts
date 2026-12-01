import { useEffect, useMemo, useRef, useState } from 'react';

import { createRealtimeConnection, type RealtimeConnection } from '@/api/realtime';
import type { BusState, RealtimeStatus } from '@/types/api';

export interface UseLiveBusesOptions {
  onBusesUpdate?: (visibleByRoute: Record<string, BusState[]>) => void;
}

export interface UseLiveBusesResult {
  busesByRoute: Record<string, BusState[]>;
  status: RealtimeStatus;
}

export function useLiveBuses(
  routeIds: readonly string[],
  options?: UseLiveBusesOptions
): UseLiveBusesResult {
  const [rawBusesByRoute, setRawBusesByRoute] = useState<Record<string, BusState[]>>({});
  const [status, setStatus] = useState<RealtimeStatus>('connecting');

  const subscriptionKey = JSON.stringify(Array.from(new Set(routeIds)));
  const normalizedIds = useMemo(() => JSON.parse(subscriptionKey) as string[], [subscriptionKey]);
  const connectionRef = useRef<RealtimeConnection | null>(null);
  const onBusesUpdateRef = useRef(options?.onBusesUpdate);

  useEffect(() => {
    onBusesUpdateRef.current = options?.onBusesUpdate;
  }, [options?.onBusesUpdate]);

  useEffect(() => {
    const connection = createRealtimeConnection({
      onStatus: (nextStatus) => {
        setStatus(nextStatus);
      },
      onBuses: (routes) => {
        const visibleByRoute: Record<string, BusState[]> = {};
        for (const [routeId, buses] of Object.entries(routes)) {
          visibleByRoute[routeId] = buses.filter((bus) => bus.visible);
        }
        setRawBusesByRoute(visibleByRoute);
        onBusesUpdateRef.current?.(visibleByRoute);
      },
    });

    connectionRef.current = connection;

    return () => {
      connection.close();
      connectionRef.current = null;
    };
  }, []);

  useEffect(() => {
    connectionRef.current?.subscribe(normalizedIds);
  }, [normalizedIds]);

  const busesByRoute = useMemo(() => {
    const filtered: Record<string, BusState[]> = {};
    for (const routeId of normalizedIds) {
      const buses = rawBusesByRoute[routeId];
      if (buses) {
        filtered[routeId] = buses;
      }
    }
    return filtered;
  }, [normalizedIds, rawBusesByRoute]);

  return { busesByRoute, status };
}
