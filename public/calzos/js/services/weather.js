/** Weather from Open-Meteo (free, no key, no tracking). https://open-meteo.com */
import { store } from '../core/store.js';
import { createService, getJSON } from './service.js';

const cfg = () => store.settings?.widgets?.weather;

export const weather = createService({
  name: 'weather',
  source: 'Open-Meteo',
  ttl: 20 * 60_000,
  isEnabled: () => !!cfg()?.enabled,
  isConfigured: () => !!cfg()?.place,
  cacheKey: () => { const c = cfg(); return c?.place ? `${c.place.lat},${c.place.lon},${c.unit}` : ''; },
  async fetcher() {
    const { place, unit } = cfg();
    const u = new URL('https://api.open-meteo.com/v1/forecast');
    u.search = new URLSearchParams({
      latitude: place.lat, longitude: place.lon,
      current: 'temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
      timezone: 'auto', forecast_days: '4',
      temperature_unit: unit === 'f' ? 'fahrenheit' : 'celsius',
      wind_speed_unit: 'mph'
    });
    const j = await getJSON(u.href);
    if (!j.current) throw new Error('No weather data returned');
    return {
      temp: Math.round(j.current.temperature_2m),
      feels: Math.round(j.current.apparent_temperature),
      code: j.current.weather_code,
      day: j.current.is_day === 1,
      wind: Math.round(j.current.wind_speed_10m),
      daily: (j.daily?.time || []).map((d, i) => ({
        date: d, code: j.daily.weather_code[i],
        max: Math.round(j.daily.temperature_2m_max[i]), min: Math.round(j.daily.temperature_2m_min[i]),
        rain: j.daily.precipitation_probability_max?.[i] ?? null
      }))
    };
  }
});

export async function searchPlaces(q) {
  const u = new URL('https://geocoding-api.open-meteo.com/v1/search');
  u.search = new URLSearchParams({ name: q, count: '6', language: 'en', format: 'json' });
  const j = await getJSON(u.href);
  return (j.results || []).map(r => ({
    name: r.name, region: [r.admin1, r.country].filter(Boolean).join(', '),
    lat: +r.latitude.toFixed(3), lon: +r.longitude.toFixed(3)
  }));
}

/** WMO weather code → words + icon. */
export function describe(code, day = true) {
  if (code === 0) return { text: day ? 'Clear' : 'Clear night', icon: day ? 'sun' : 'moon' };
  if (code === 1) return { text: 'Mostly clear', icon: day ? 'cloud-sun' : 'moon' };
  if (code === 2) return { text: 'Partly cloudy', icon: 'cloud-sun' };
  if (code === 3) return { text: 'Overcast', icon: 'cloud' };
  if (code === 45 || code === 48) return { text: 'Fog', icon: 'fog' };
  if (code >= 51 && code <= 57) return { text: 'Drizzle', icon: 'rain' };
  if (code >= 61 && code <= 67) return { text: code >= 65 ? 'Heavy rain' : 'Rain', icon: 'rain' };
  if (code >= 71 && code <= 77) return { text: 'Snow', icon: 'snow' };
  if (code >= 80 && code <= 82) return { text: 'Showers', icon: 'rain' };
  if (code === 85 || code === 86) return { text: 'Snow showers', icon: 'snow' };
  if (code >= 95) return { text: 'Thunderstorms', icon: 'storm' };
  return { text: 'Weather', icon: 'cloud' };
}
