import { existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import path from 'node:path';

import { buildApp } from './app.ts';
import { config } from './config.ts';
import { InMemoryNetworkStore } from './network/network-store.ts';
import { SqliteGeocodeCache } from './places/geocode-cache.ts';
import { NominatimClient } from './places/nominatim.ts';
import { PlaceSearchService } from './places/place-search.ts';

const network = InMemoryNetworkStore.fromFile(config.networkFile);
const geocodeCache = new SqliteGeocodeCache(config.dbFile);
const places = new PlaceSearchService(
  PlaceSearchService.loadKnownPlaces(config.placesFile),
  network,
  geocodeCache,
  config.nominatimEnabled ? new NominatimClient() : null
);
const app = await buildApp({
  network,
  places,
  planner: config.planner,
  simulation: config.simulation,
  tickMs: config.tickMs,
  logger: { level: config.logLevel },
  webDistDir: config.webDistDir,
});

await app.listen({ host: config.host, port: config.port });

/** Direcciones IPv4 de la red local, para abrir el backend desde el celular. */
function lanAddresses(): string[] {
  return Object.values(networkInterfaces())
    .flat()
    .filter((iface) => iface?.family === 'IPv4' && !iface.internal)
    .map((iface) => iface!.address);
}

const hasWebApp = existsSync(path.join(config.webDistDir, 'index.html'));
const urls = [
  `http://localhost:${config.port}`,
  ...lanAddresses().map((ip) => `http://${ip}:${config.port}`),
];
console.log(
  [
    '',
    `bus.point API lista: ${network.info.routes} rutas, ${network.info.stops} paradas`,
    `Simulación: un bus cada ${config.simulation.spacingM} m a ${config.simulation.speedKmh} km/h`,
    `Lugares: ${places.knownPlaceCount} conocidos · OpenStreetMap ${config.nominatimEnabled ? 'activado' : 'desactivado'}`,
    ...(hasWebApp ? [`App web servida desde ${config.webDistDir}`] : []),
    ...urls.map(
      (url) =>
        `  ${hasWebApp ? `${url}  (app)  ·  ` : ''}${url}/demo  (mapa)  ·  ${url}/docs  (API)`
    ),
    `WebSocket: ws://<servidor>:${config.port}/tiempo-real`,
    '',
  ].join('\n')
);

let shuttingDown = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    if (shuttingDown) return;
    shuttingDown = true;
    void app
      .close()
      .catch(() => {})
      .finally(() => {
        geocodeCache.close();
        process.exit(0);
      });
  });
}
