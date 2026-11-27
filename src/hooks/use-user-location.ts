import * as Location from 'expo-location';
import { useEffect, useState } from 'react';

import { DEFAULT_USER_LOCATION } from '@/constants/map';
import type { LatLngPoint } from '@/utils/geo';

export interface UserLocationState {
  location: LatLngPoint;
  hasRealLocation: boolean;
}

export function useUserLocation(): UserLocationState {
  const [state, setState] = useState<UserLocationState>({
    location: DEFAULT_USER_LOCATION,
    hasRealLocation: false,
  });

  useEffect(() => {
    let active = true;

    async function loadLocation(): Promise<void> {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (!active || status !== 'granted') {
          return;
        }
        const position = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (!active) {
          return;
        }
        setState({
          location: {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          },
          hasRealLocation: true,
        });
      } catch {
        // Si el permiso se niega o falla la geolocalización, se conserva DEFAULT_USER_LOCATION sin error.
      }
    }

    void loadLocation();

    return () => {
      active = false;
    };
  }, []);

  return state;
}
