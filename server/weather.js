// Previsioni e qualità dell'aria da Open-Meteo (senza chiave, uso privato). Coordinate arrotondate della zona, mai l'indirizzo.
const TZ = 'Europe/Zurich';
const forecastUrl = (lat, lon) => `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&timezone=${encodeURIComponent(TZ)}&timeformat=unixtime&forecast_days=7`
  + '&current=weather_code,cloud_cover&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,is_day'
  + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,snowfall_sum,wind_gusts_10m_max,uv_index_max';
const airUrl = (lat, lon) => `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&timezone=${encodeURIComponent(TZ)}&current=european_aqi,pm2_5,pm10,ozone`;

const n = (v) => (typeof v === 'number' && isFinite(v) ? v : null);

/** Risposta Open-Meteo -> forma compatta per l'app (tempi in ms) */
export function shape(f, a) {
  const h = f?.hourly, d = f?.daily;
  if (!Array.isArray(h?.time) || !Array.isArray(d?.time)) throw new Error('risposta previsioni non valida');
  const c = a?.current;
  return {
    code: n(f.current?.weather_code), cloud: n(f.current?.cloud_cover),
    hours: h.time.map((t, i) => ({ t: t * 1000, temp: n(h.temperature_2m?.[i]), feels: n(h.apparent_temperature?.[i]), prob: n(h.precipitation_probability?.[i]), rain: n(h.precipitation?.[i]), wind: n(h.wind_speed_10m?.[i]), gust: n(h.wind_gusts_10m?.[i]), code: n(h.weather_code?.[i]), day: h.is_day?.[i] === 1 })),
    // mezzogiorno del giorno, così la data locale è giusta anche col cambio d'ora
    days: d.time.map((t, i) => ({ t: t * 1000 + 12 * 3600e3, code: n(d.weather_code?.[i]), min: n(d.temperature_2m_min?.[i]), max: n(d.temperature_2m_max?.[i]), rain: n(d.precipitation_sum?.[i]), prob: n(d.precipitation_probability_max?.[i]), snow: n(d.snowfall_sum?.[i]), gust: n(d.wind_gusts_10m_max?.[i]), uv: n(d.uv_index_max?.[i]) })),
    air: c && n(c.european_aqi) !== null ? { aqi: n(c.european_aqi), pm25: n(c.pm2_5), pm10: n(c.pm10), o3: n(c.ozone) } : null,
  };
}

export async function forecast({ lat, lon }, fetchFn = fetch) {
  const get = async (u) => { const r = await fetchFn(u, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(`Open-Meteo ${r.status}`); return r.json(); };
  const [f, a] = await Promise.all([get(forecastUrl(lat, lon)), get(airUrl(lat, lon)).catch(() => null)]); // l'aria è un di più: se manca restano le previsioni
  return { at: Date.now(), ...shape(f, a) };
}
