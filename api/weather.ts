import {
  buildOpenMeteoWeatherUrl,
  isMalaybalayWeather,
  MALAYBALAY_BOUNDS,
  MALAYBALAY_COORDINATES,
  type WeatherCrossCheck,
} from "../src/weather";

export const config = {
  runtime: "edge",
};

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=300, stale-while-revalidate=900",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
      ...extraHeaders,
    },
  });
}

function clampCoordinate(raw: string | null, fallback: number, min: number, max: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseFloat(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

async function fetchMetNorwayCrossCheck(
  lat: number,
  lon: number,
  timeoutMs = 4500,
): Promise<WeatherCrossCheck | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(
      `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`,
      {
        signal: controller.signal,
        headers: {
          "User-Agent": "BetterMC-WeatherSync/1.0 (+https://www.bettermalaybalay.cloud; bettermc.org@gmail.com)",
          Accept: "application/json",
        },
      },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      properties?: {
        timeseries?: Array<{
          time?: string;
          data?: {
            instant?: {
              details?: {
                air_temperature?: number;
                relative_humidity?: number;
                wind_speed?: number;
              };
            };
            next_1_hours?: {
              details?: {
                precipitation_amount?: number;
              };
            };
          };
        }>;
      };
    };
    const first = json.properties?.timeseries?.[0];
    if (!first?.time || !first.data?.instant?.details) return null;
    const details = first.data.instant.details;
    return {
      provider: "MET Norway (Yr)",
      observedAt: first.time,
      temperatureC: typeof details.air_temperature === "number" ? details.air_temperature : null,
      humidityPct: typeof details.relative_humidity === "number" ? details.relative_humidity : null,
      windKmh:
        typeof details.wind_speed === "number"
          ? Number((details.wind_speed * 3.6).toFixed(1))
          : null,
      next1hPrecipMm:
        typeof first.data.next_1_hours?.details?.precipitation_amount === "number"
          ? first.data.next_1_hours.details.precipitation_amount
          : null,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const lat = clampCoordinate(
    url.searchParams.get("lat"),
    MALAYBALAY_COORDINATES.latitude,
    MALAYBALAY_BOUNDS.minLat,
    MALAYBALAY_BOUNDS.maxLat,
  );
  const lon = clampCoordinate(
    url.searchParams.get("lon"),
    MALAYBALAY_COORDINATES.longitude,
    MALAYBALAY_BOUNDS.minLon,
    MALAYBALAY_BOUNDS.maxLon,
  );
  const rawLocation = url.searchParams.get("location")?.trim() ?? "";
  const locationName =
    rawLocation.length > 0 && rawLocation.length <= 80 ? rawLocation : "Malaybalay City";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7500);

  try {
    const [openMeteoRes, crossCheck] = await Promise.all([
      fetch(buildOpenMeteoWeatherUrl(lat, lon), {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      }),
      fetchMetNorwayCrossCheck(lat, lon, 4500),
    ]);

    if (!openMeteoRes.ok) {
      return jsonResponse(
        { ok: false, error: `Upstream weather service returned ${openMeteoRes.status}` },
        502,
      );
    }

    const data: unknown = await openMeteoRes.json();
    if (!isMalaybalayWeather(data)) {
      return jsonResponse(
        { ok: false, error: "Upstream weather payload failed validation" },
        502,
      );
    }

    return jsonResponse({
      ...data,
      ok: true,
      locationName,
      syncedAt: new Date().toISOString(),
      sourceLabel: crossCheck ? "Open-Meteo · Cross-checked with MET Norway" : "Open-Meteo",
      crossCheck,
    });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Weather synchronization failed",
      },
      502,
    );
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method === "GET") {
    return GET(request);
  }
  return jsonResponse(
    { ok: false, error: "Method not allowed. Use GET for weather forecasts." },
    405,
    { Allow: "GET" },
  );
}
