import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';
import { fetchWeather, Weather } from './weather';

const REFRESH_MS = 15 * 60 * 1000;

type State = {
  weather: Weather | null;
  city: string | null;
  error: string | null;
};

export function useWeather(): State {
  const [state, setState] = useState<State>({ weather: null, city: null, error: null });

  const load = useCallback(async () => {
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        setState((s) => ({ ...s, error: 'Permita a localização para ver o clima' }));
        return;
      }

      // Precisão baixa basta para clima e economiza bateria.
      const position =
        (await Location.getLastKnownPositionAsync()) ??
        (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));
      const { latitude, longitude } = position.coords;

      const [weather, city] = await Promise.all([
        fetchWeather(latitude, longitude),
        Location.reverseGeocodeAsync({ latitude, longitude })
          .then((r) => r[0]?.city ?? r[0]?.subregion ?? null)
          .catch(() => null),
      ]);

      setState({ weather, city, error: null });
    } catch {
      // Mantém o último clima válido; só mostra erro se nunca houve dado.
      setState((s) => (s.weather ? s : { ...s, error: 'Clima indisponível' }));
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  return state;
}
