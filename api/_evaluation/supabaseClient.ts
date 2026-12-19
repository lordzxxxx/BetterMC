export type SupabaseConfig = {
  url: string;
  secretKey: string;
};

const SUPABASE_TIMEOUT_MS = 8_000;

/**
 * Returns Supabase server credentials when configured in environment variables.
 * Uses only server-side secret/service_role keys — never exposed to browsers.
 */
export function getSupabaseConfig(): SupabaseConfig | null {
  const rawUrl = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const secretKey = (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ""
  ).trim();
  if (!rawUrl || !secretKey) return null;
  return { url: rawUrl, secretKey };
}

export class SupabaseHttpError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function supabaseRest<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: unknown;
    prefer?: string;
  } = {},
): Promise<T> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    throw new Error("Supabase is not configured.");
  }

  const headers: Record<string, string> = {
    apikey: cfg.secretKey,
    authorization: `Bearer ${cfg.secretKey}`,
    accept: "application/json",
  };
  if (options.body !== undefined) {
    headers["content-type"] = "application/json";
  }
  if (options.prefer) {
    headers["prefer"] = options.prefer;
  }

  const res = await fetch(`${cfg.url}/rest/v1/${path.replace(/^\/+/, "")}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(SUPABASE_TIMEOUT_MS),
  });

  const text = await res.text();
  if (!res.ok) {
    let errCode: string | undefined;
    let errMsg = `Supabase request failed (${res.status})`;
    try {
      const parsed = JSON.parse(text) as { code?: string; message?: string; details?: string };
      errCode = parsed.code;
      errMsg = parsed.message || parsed.details || errMsg;
    } catch {
      if (text) errMsg = `${errMsg}: ${text.slice(0, 200)}`;
    }
    throw new SupabaseHttpError(res.status, errMsg, errCode);
  }

  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}
