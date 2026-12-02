import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as NavigationBar from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useClock } from './src/useClock';
import { useWeather } from './src/useWeather';

const pad = (n: number) => String(n).padStart(2, '0');

export default function App() {
  const now = useClock();
  const { weather, city, error } = useWeather();
  const { width, height } = useWindowDimensions();
  const landscape = width > height;

  // Mantém a tela ligada e esconde a barra de navegação (modo imersivo).
  useEffect(() => {
    activateKeepAwakeAsync();
    NavigationBar.setVisibilityAsync('hidden').catch(() => {});
    return () => {
      deactivateKeepAwake();
    };
  }, []);

  // Desloca o conteúdo poucos pixels a cada minuto para evitar burn-in em OLED.
  const minuteOfDay = now.getHours() * 60 + now.getMinutes();
  const shift = useMemo(
    () => ({ x: ((minuteOfDay * 7) % 21) - 10, y: ((minuteOfDay * 5) % 21) - 10 }),
    [minuteOfDay],
  );

  const timeSize = landscape ? Math.min(height * 0.55, width * 0.28) : width * 0.3;
  const date = now.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <View style={styles.container}>
      <StatusBar hidden />
      <View
        style={[
          styles.content,
          landscape && styles.contentLandscape,
          { transform: [{ translateX: shift.x }, { translateY: shift.y }] },
        ]}
      >
        <View style={styles.clock}>
          <Text style={[styles.time, { fontSize: timeSize }]} numberOfLines={1} adjustsFontSizeToFit>
            {pad(now.getHours())}:{pad(now.getMinutes())}
          </Text>
          <Text style={[styles.date, { fontSize: timeSize * 0.17 }]}>{date}</Text>
        </View>

        <View style={styles.weather}>
          {weather ? (
            <>
              <Text style={[styles.icon, { fontSize: timeSize * 0.45 }]}>{weather.icon}</Text>
              <Text style={[styles.temp, { fontSize: timeSize * 0.4 }]}>{weather.temperature}°</Text>
              <Text style={[styles.detail, { fontSize: timeSize * 0.12 }]}>{weather.description}</Text>
              <Text style={[styles.detail, { fontSize: timeSize * 0.1 }]}>
                Sensação {weather.feelsLike}° · Mín {weather.min}° · Máx {weather.max}°
              </Text>
              {city && <Text style={[styles.city, { fontSize: timeSize * 0.1 }]}>{city}</Text>}
            </>
          ) : (
            <Text style={[styles.detail, { fontSize: timeSize * 0.1 }]}>
              {error ?? 'Carregando clima…'}
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  contentLandscape: { flexDirection: 'row', justifyContent: 'space-around' },
  clock: { alignItems: 'center' },
  time: { color: '#f2f2f2', fontWeight: '200', fontVariant: ['tabular-nums'] },
  date: { color: '#9a9a9a', textTransform: 'capitalize' },
  weather: { alignItems: 'center' },
  icon: { includeFontPadding: false },
  temp: { color: '#f2f2f2', fontWeight: '200' },
  detail: { color: '#9a9a9a', textAlign: 'center' },
  city: { color: '#6a6a6a', marginTop: 4 },
});
