// In production set VITE_API_URL to the deployed API (e.g. https://api.example.com/api).
// In local dev it falls back to "/api", which Vite proxies to the server.
function normalizeApiBase(raw?: string): string {
  const trimmed = (raw ?? "").trim().replace(/\/+$/, "");
  if (!trimmed) return "/api";
  if (trimmed.startsWith("/")) return trimmed;

  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  return /\/api$/i.test(withProtocol) ? withProtocol : `${withProtocol}/api`;
}

const API_BASE = normalizeApiBase(import.meta.env.VITE_API_URL as string | undefined);

export class ApiError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("X-Requested-With", "TalentLens");
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

  if (!res.ok) {
    let message =
      res.status === 429
        ? "Too many requests. Please wait a moment and try again."
        : `Request failed (${res.status})`;
    try {
      const errBody = (await res.json()) as { error?: string };
      if (errBody.error) message = errBody.error;
    } catch {
      // Keep fallback status message
    }
    throw new ApiError(res.status, message);
  }

  return (await res.json()) as T;
}

export async function downloadExportFile(
  path: string,
  fallbackFileName: string
): Promise<void> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "GET",
    headers: { "X-Requested-With": "TalentLens" },
    credentials: "include",
  });

  if (!res.ok) {
    let message = `Export failed (${res.status})`;
    try {
      const errBody = (await res.json()) as { error?: string };
      if (errBody.error) message = errBody.error;
    } catch {
      // Ignore
    }
    throw new ApiError(res.status, message);
  }

  const disposition = res.headers.get("Content-Disposition") ?? "";
  const fileMatch = disposition.match(/filename="([^"]+)"/);
  const fileName = fileMatch?.[1] ?? fallbackFileName;

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

