import { Platform } from 'react-native';

function stripTrailingSlashes(url: string): string {
  return url.replace(/\/+$/, '');
}

function resolveApiUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) {
    return stripTrailingSlashes(configured);
  }

  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.location?.origin) {
      return stripTrailingSlashes(window.location.origin);
    }
    return '';
  }

  throw new Error(
    'Falta configurar EXPO_PUBLIC_API_URL para iOS/Android. Crea un archivo .env.local en la raíz con EXPO_PUBLIC_API_URL=http://<IP-de-tu-computador>:3000 (ver .env.example).'
  );
}

function buildRealtimeUrl(apiUrl: string): string {
  if (!apiUrl) {
    return '/tiempo-real';
  }
  const wsBase = apiUrl.replace(/^http(s?):\/\//, 'ws$1://');
  return `${wsBase}/tiempo-real`;
}

export const API_URL: string = resolveApiUrl();
export const REALTIME_URL: string = buildRealtimeUrl(API_URL);
