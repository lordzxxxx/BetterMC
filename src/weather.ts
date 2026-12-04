export const MALAYBALAY_COORDINATES = {
  latitude: 8.1575,
  longitude: 125.12778,
} as const;

export const MALAYBALAY_BOUNDS = {
  minLat: 7.9,
  maxLat: 8.36,
  minLon: 124.95,
  maxLon: 125.45,
} as const;

export function buildOpenMeteoWeatherUrl(
  latitude: number = MALAYBALAY_COORDINATES.latitude,
  longitude: number = MALAYBALAY_COORDINATES.longitude,
): string {
  const params = new URLSearchParams({
    latitude: latitude.toFixed(5),
    longitude: longitude.toFixed(5),
    current:
      "temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m",
    hourly:
      "temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,precipitation_probability,weather_code,wind_speed_10m",
    daily:
      "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset",
    forecast_hours: "24",
    forecast_days: "7",
    timezone: "Asia/Manila",
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}

export const MALAYBALAY_WEATHER_URL = buildOpenMeteoWeatherUrl(
  MALAYBALAY_COORDINATES.latitude,
  MALAYBALAY_COORDINATES.longitude,
);

export type WeatherDailyForecast = {
  time: string[];
  weather_code: number[];
  temperature_2m_max: number[];
  temperature_2m_min: number[];
  precipitation_sum: number[];
  precipitation_probability_max: number[];
  wind_speed_10m_max: number[];
  sunrise?: string[];
  sunset?: string[];
};

export type WeatherCrossCheck = {
  provider: string;
  observedAt: string;
  temperatureC: number | null;
  humidityPct: number | null;
  windKmh: number | null;
  next1hPrecipMm: number | null;
};

export type MalaybalayWeather = {
  timezone: string;
  latitude?: number;
  longitude?: number;
  elevation?: number;
  locationName?: string;
  syncedAt?: string;
  sourceLabel?: string;
  crossCheck?: WeatherCrossCheck | null;
  current: {
    time: string;
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    precipitation: number;
    weather_code: number;
    wind_speed_10m: number;
  };
  current_units: {
    temperature_2m: string;
    apparent_temperature: string;
    relative_humidity_2m: string;
    precipitation: string;
    wind_speed_10m: string;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    apparent_temperature: number[];
    relative_humidity_2m: number[];
    precipitation?: number[];
    precipitation_probability: number[];
    weather_code: number[];
    wind_speed_10m: number[];
  };
  hourly_units: {
    temperature_2m: string;
    apparent_temperature: string;
    relative_humidity_2m: string;
    precipitation?: string;
    precipitation_probability: string;
    wind_speed_10m: string;
  };
  daily?: WeatherDailyForecast;
};

const isNumberArray = (value: unknown): value is number[] =>
  Array.isArray(value) && value.every((item) => typeof item === "number");

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

export function isMalaybalayWeather(value: unknown): value is MalaybalayWeather {
  if (!value || typeof value !== "object") return false;
  const data = value as Partial<MalaybalayWeather>;
  return Boolean(
    data.timezone === "Asia/Manila" &&
      data.current &&
      typeof data.current.time === "string" &&
      typeof data.current.temperature_2m === "number" &&
      typeof data.current.apparent_temperature === "number" &&
      typeof data.current.relative_humidity_2m === "number" &&
      typeof data.current.precipitation === "number" &&
      typeof data.current.weather_code === "number" &&
      typeof data.current.wind_speed_10m === "number" &&
      data.hourly &&
      isStringArray(data.hourly.time) &&
      data.hourly.time.length >= 24 &&
      isNumberArray(data.hourly.temperature_2m) &&
      isNumberArray(data.hourly.apparent_temperature) &&
      isNumberArray(data.hourly.relative_humidity_2m) &&
      isNumberArray(data.hourly.precipitation_probability) &&
      isNumberArray(data.hourly.weather_code) &&
      isNumberArray(data.hourly.wind_speed_10m) &&
      data.hourly.temperature_2m.length === data.hourly.time.length &&
      data.hourly.apparent_temperature.length === data.hourly.time.length &&
      data.hourly.relative_humidity_2m.length === data.hourly.time.length &&
      data.hourly.precipitation_probability.length === data.hourly.time.length &&
      data.current_units &&
      typeof data.current_units.temperature_2m === "string" &&
      typeof data.current_units.apparent_temperature === "string" &&
      typeof data.current_units.relative_humidity_2m === "string" &&
      typeof data.current_units.precipitation === "string" &&
      typeof data.current_units.wind_speed_10m === "string" &&
      data.hourly_units &&
      typeof data.hourly_units.temperature_2m === "string" &&
      typeof data.hourly_units.apparent_temperature === "string" &&
      typeof data.hourly_units.relative_humidity_2m === "string" &&
      typeof data.hourly_units.precipitation_probability === "string" &&
      typeof data.hourly_units.wind_speed_10m === "string",
  );
}

export async function fetchMalaybalayWeather(
  signal?: AbortSignal,
  options?: { latitude?: number; longitude?: number; locationName?: string },
): Promise<MalaybalayWeather> {
  const lat = options?.latitude ?? MALAYBALAY_COORDINATES.latitude;
  const lon = options?.longitude ?? MALAYBALAY_COORDINATES.longitude;
  const locationName = options?.locationName ?? "Malaybalay City";
  const timeout = AbortSignal.timeout(10_000);
  const combinedSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;

  // Prefer the synced BetterMC edge weather API in production browsers; fall back cleanly to Open-Meteo.
  const isBrowserProd =
    typeof window !== "undefined" &&
    typeof window.location?.origin === "string" &&
    window.location.origin.startsWith("http") &&
    !window.location.hostname.includes("localhost") &&
    !window.location.hostname.includes("127.0.0.1");

  if (isBrowserProd) {
    try {
      const apiParams = new URLSearchParams({
        lat: lat.toFixed(5),
        lon: lon.toFixed(5),
        location: locationName,
      });
      const apiRes = await fetch(`/api/weather?${apiParams.toString()}`, {
        signal: combinedSignal,
        headers: { Accept: "application/json" },
      });
      if (apiRes.ok) {
        const payload: unknown = await apiRes.json();
        if (isMalaybalayWeather(payload)) {
          return payload;
        }
      }
    } catch {
      // Fall through to direct Open-Meteo retrieval
    }
  }

  const response = await fetch(buildOpenMeteoWeatherUrl(lat, lon), {
    signal: combinedSignal,
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Weather service returned ${response.status}`);
  }
  const data: unknown = await response.json();
  if (!isMalaybalayWeather(data)) {
    throw new Error("Weather service returned an incomplete forecast");
  }
  return {
    ...data,
    locationName,
    syncedAt: data.syncedAt ?? new Date().toISOString(),
    sourceLabel: data.sourceLabel ?? "Open-Meteo",
  };
}

export function weatherCondition(code: number) {
  if (code === 0) return "Clear sky";
  if (code <= 3) return code === 1 ? "Mainly clear" : code === 2 ? "Partly cloudy" : "Overcast";
  if (code === 45 || code === 48) return "Foggy";
  if (code >= 51 && code <= 57) return "Drizzle";
  if (code >= 61 && code <= 67) return "Rain";
  if (code >= 71 && code <= 77) return "Snow";
  if (code >= 80 && code <= 82) return "Rain showers";
  if (code >= 85 && code <= 86) return "Snow showers";
  if (code >= 95) return "Thunderstorms";
  return "Variable conditions";
}
