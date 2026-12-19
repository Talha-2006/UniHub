export const MISSISSAUGA = {
  name: 'Mississauga',
  region: 'ON',
  latitude: 43.589,
  longitude: -79.6441,
  timezone: 'America/Toronto',
} as const

export const WEATHER_URL =
  `https://api.open-meteo.com/v1/forecast?latitude=${MISSISSAUGA.latitude}&longitude=${MISSISSAUGA.longitude}` +
  '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m' +
  '&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
  `&timezone=${encodeURIComponent(MISSISSAUGA.timezone)}&forecast_days=1`

export type WeatherKind =
  | 'sun'
  | 'partly-cloudy'
  | 'cloud'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'snow'
  | 'storm'

export interface WeatherData {
  temp: number
  feelsLike: number
  code: number
  wind: number
  high: number
  low: number
  precip: number
  updatedAt: number
}

const CACHE_KEY = 'unihub.weather.mississauga'

export function weatherSummary(code: number): { label: string, kind: WeatherKind } {
  if (code === 0) return { label: 'Clear sky', kind: 'sun' }
  if (code === 1) return { label: 'Mainly clear', kind: 'partly-cloudy' }
  if (code === 2) return { label: 'Partly cloudy', kind: 'partly-cloudy' }
  if (code === 3) return { label: 'Overcast', kind: 'cloud' }
  if (code === 45 || code === 48) return { label: 'Foggy', kind: 'fog' }
  if (code >= 51 && code <= 55) return { label: 'Light drizzle', kind: 'drizzle' }
  if (code === 56 || code === 57) return { label: 'Freezing drizzle', kind: 'drizzle' }
  if (code >= 61 && code <= 65) return { label: 'Rain', kind: 'rain' }
  if (code === 66 || code === 67) return { label: 'Freezing rain', kind: 'rain' }
  if (code >= 71 && code <= 77) return { label: 'Snow', kind: 'snow' }
  if (code >= 80 && code <= 82) return { label: 'Rain showers', kind: 'rain' }
  if (code === 85 || code === 86) return { label: 'Snow showers', kind: 'snow' }
  if (code >= 95 && code <= 99) return { label: 'Thunderstorm', kind: 'storm' }
  return { label: 'Cloudy', kind: 'cloud' }
}

const isNum = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

export function parseWeather(payload: unknown, now = Date.now()): WeatherData | null {
  if (!payload || typeof payload !== 'object') return null
  const record = payload as Record<string, unknown>
  const current = record.current as Record<string, unknown> | undefined
  const daily = record.daily as Record<string, unknown> | undefined
  if (!current || !daily) return null

  const temp = current.temperature_2m
  const feelsLike = current.apparent_temperature
  const code = current.weather_code
  const wind = current.wind_speed_10m
  const high = Array.isArray(daily.temperature_2m_max) ? daily.temperature_2m_max[0] : undefined
  const low = Array.isArray(daily.temperature_2m_min) ? daily.temperature_2m_min[0] : undefined
  const precip = Array.isArray(daily.precipitation_probability_max) ? daily.precipitation_probability_max[0] : 0

  if (!isNum(temp) || !isNum(feelsLike) || !isNum(code) || !isNum(wind) || !isNum(high) || !isNum(low)) {
    return null
  }
  return {
    temp,
    feelsLike,
    code,
    wind,
    high,
    low,
    precip: isNum(precip) ? precip : 0,
    updatedAt: now,
  }
}

export function loadCachedWeather(): WeatherData | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<WeatherData>
    if (
      !isNum(parsed.temp) || !isNum(parsed.feelsLike) || !isNum(parsed.code) ||
      !isNum(parsed.wind) || !isNum(parsed.high) || !isNum(parsed.low) ||
      !isNum(parsed.precip) || !isNum(parsed.updatedAt)
    ) {
      return null
    }
    return parsed as WeatherData
  } catch {
    return null
  }
}

export function saveCachedWeather(data: WeatherData) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data))
  } catch {
    /* Session only. */
  }
}
