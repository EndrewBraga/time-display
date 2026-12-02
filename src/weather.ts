export type Weather = {
  temperature: number;
  feelsLike: number;
  min: number;
  max: number;
  icon: string;
  description: string;
};

// Códigos WMO usados pela Open-Meteo: https://open-meteo.com/en/docs
const WMO: Record<number, { icon: string; nightIcon?: string; nightDescription?: string; description: string }> = {
  0: { icon: '☀️', nightIcon: '🌙', description: 'Céu limpo', nightDescription: 'Noite limpa' },
  1: { icon: '🌤️', nightIcon: '🌙', description: 'Predomínio de sol', nightDescription: 'Poucas nuvens' },
  2: { icon: '⛅', description: 'Parcialmente nublado' },
  3: { icon: '☁️', description: 'Nublado' },
  45: { icon: '🌫️', description: 'Neblina' },
  48: { icon: '🌫️', description: 'Neblina com geada' },
  51: { icon: '🌦️', description: 'Garoa fraca' },
  53: { icon: '🌦️', description: 'Garoa' },
  55: { icon: '🌦️', description: 'Garoa forte' },
  56: { icon: '🌧️', description: 'Garoa congelante' },
  57: { icon: '🌧️', description: 'Garoa congelante forte' },
  61: { icon: '🌧️', description: 'Chuva fraca' },
  63: { icon: '🌧️', description: 'Chuva' },
  65: { icon: '🌧️', description: 'Chuva forte' },
  66: { icon: '🌧️', description: 'Chuva congelante' },
  67: { icon: '🌧️', description: 'Chuva congelante forte' },
  71: { icon: '🌨️', description: 'Neve fraca' },
  73: { icon: '🌨️', description: 'Neve' },
  75: { icon: '❄️', description: 'Neve forte' },
  77: { icon: '❄️', description: 'Grãos de neve' },
  80: { icon: '🌦️', description: 'Pancadas de chuva fracas' },
  81: { icon: '🌧️', description: 'Pancadas de chuva' },
  82: { icon: '⛈️', description: 'Pancadas de chuva fortes' },
  85: { icon: '🌨️', description: 'Pancadas de neve' },
  86: { icon: '🌨️', description: 'Pancadas de neve fortes' },
  95: { icon: '⛈️', description: 'Trovoada' },
  96: { icon: '⛈️', description: 'Trovoada com granizo' },
  99: { icon: '⛈️', description: 'Trovoada com granizo forte' },
};

export async function fetchWeather(latitude: number, longitude: number): Promise<Weather> {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: 'temperature_2m,apparent_temperature,weather_code,is_day',
    daily: 'temperature_2m_max,temperature_2m_min',
    timezone: 'auto',
    forecast_days: '1',
  });

  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
  if (!response.ok) throw new Error(`Open-Meteo respondeu ${response.status}`);

  const data = await response.json();
  const code: number = data.current.weather_code;
  const isDay: boolean = data.current.is_day === 1;
  const info = WMO[code] ?? { icon: '🌡️', description: 'Indisponível' };

  const night = !isDay && info.nightIcon !== undefined;

  return {
    temperature: Math.round(data.current.temperature_2m),
    feelsLike: Math.round(data.current.apparent_temperature),
    min: Math.round(data.daily.temperature_2m_min[0]),
    max: Math.round(data.daily.temperature_2m_max[0]),
    icon: night ? info.nightIcon! : info.icon,
    description: night ? info.nightDescription ?? info.description : info.description,
  };
}
