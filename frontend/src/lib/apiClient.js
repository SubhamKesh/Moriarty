const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:4000/api/v1").replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(message, { status = 0, code = "REQUEST_FAILED", details = null, data = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.data = data;
  }
}

function readCookie(name) {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : "";
}

function getCsrfToken() {
  return (
    readCookie("moriarty_csrf") ||
    readCookie("XSRF-TOKEN") ||
    readCookie("csrf_token") ||
    readCookie("csrfToken") ||
    ""
  );
}

let memoryCsrfToken = "";
let csrfFetchPromise = null;

// Fallback when the CSRF cookie is not readable from JS (shared-hosting proxies,
// cookie-domain mismatches): fetch the session-bound token from /auth/me once.
async function ensureCsrfToken() {
  // Prefer the session-bound token from /auth/me (authoritative); a stale or
  // duplicate cookie must never win over it.
  if (memoryCsrfToken) return memoryCsrfToken;
  const fromCookie = getCsrfToken();
  if (fromCookie) return fromCookie;
  if (!csrfFetchPromise) {
    csrfFetchPromise = fetch(buildUrl("/auth/me"), {
      method: "GET",
      credentials: "include",
      headers: { Accept: "application/json" },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const t = j?.data?.csrfToken;
        if (typeof t === "string" && t) memoryCsrfToken = t;
        return memoryCsrfToken;
      })
      .catch(() => "")
      .finally(() => {
        csrfFetchPromise = null;
      });
  }
  return csrfFetchPromise;
}

export function clearCsrfMemory() {
  memoryCsrfToken = "";
}

let onUnauthorizedHandler = null;
export function setUnauthorizedHandler(fn) {
  onUnauthorizedHandler = fn;
}

let onMaintenanceHandler = null;
export function setMaintenanceHandler(fn) {
  onMaintenanceHandler = fn;
}

export function buildUrl(path, query) {
  const normalized = path.startsWith("http")
    ? path
    : `${API_BASE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
  if (!query) return normalized;
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== "") {
      params.append(key, String(val));
    }
  });
  const qs = params.toString();
  return qs ? `${normalized}${normalized.includes("?") ? "&" : "?"}${qs}` : normalized;
}

export async function apiRequest(path, options = {}) {
  const {
    method = "GET",
    body,
    query,
    headers = {},
    skipAuthRedirect = false,
    signal,
  } = options;

  const finalHeaders = { Accept: "application/json", ...headers };
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  if (body !== undefined && !isFormData && !finalHeaders["Content-Type"]) {
    finalHeaders["Content-Type"] = "application/json";
  }

  const upperMethod = method.toUpperCase();
  if (!["GET", "HEAD", "OPTIONS"].includes(upperMethod)) {
    const csrf = await ensureCsrfToken();
    if (csrf && !finalHeaders["X-CSRF-Token"]) {
      finalHeaders["X-CSRF-Token"] = csrf;
    }
  }

  let response;
  try {
    response = await fetch(buildUrl(path, query), {
      method: upperMethod,
      credentials: "include",
      headers: finalHeaders,
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
      signal,
    });
  } catch (err) {
    throw new ApiError("Unable to reach the server. Please check your connection.", {
      status: 0,
      code: "NETWORK_ERROR",
      details: err?.message || null,
    });
  }

  let payload = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  } else {
    const text = await response.text().catch(() => "");
    payload = text ? { message: text } : null;
  }

  if (!response.ok || (payload && payload.success === false)) {
    const code = payload?.error?.code || payload?.code || `HTTP_${response.status}`;
    const message =
      payload?.error?.message ||
      payload?.message ||
      `Request failed (${response.status})`;
    const details = payload?.error?.details || payload?.details || null;

    if (response.status === 401) memoryCsrfToken = "";
    if (response.status === 403 && code === "CSRF_INVALID") memoryCsrfToken = "";
    if (response.status === 401 && !skipAuthRedirect && typeof onUnauthorizedHandler === "function") {
      onUnauthorizedHandler();
    }
    if (
      response.status === 503 &&
      code === "MAINTENANCE_MODE" &&
      typeof onMaintenanceHandler === "function"
    ) {
      onMaintenanceHandler(details || payload?.data || null);
    }

    throw new ApiError(message, {
      status: response.status,
      code,
      details,
      data: payload?.data ?? payload,
    });
  }

  if (upperMethod !== "GET" && String(path).includes("/auth/")) memoryCsrfToken = "";

  if (payload && typeof payload === "object" && "data" in payload) {
    const data = payload.data;
    if (data && typeof data === "object" && typeof data.csrfToken === "string" && data.csrfToken) {
      memoryCsrfToken = data.csrfToken;
    }
    if (payload.meta && data && typeof data === "object") {
      const meta = payload.meta;
      const attach = (key, value) => {
        if (value !== undefined && !(key in data)) {
          Object.defineProperty(data, key, {
            value,
            enumerable: false,
            configurable: true,
            writable: true,
          });
        }
      };
      attach("meta", meta);
      attach("totalPages", meta.totalPages);
      attach("total", meta.total);
      attach("page", meta.page);
      attach("limit", meta.limit);
    }
    return data;
  }
  return payload;
}

export const api = {
  get: (path, opts) => apiRequest(path, { ...opts, method: "GET" }),
  post: (path, body, opts) => apiRequest(path, { ...opts, method: "POST", body }),
  put: (path, body, opts) => apiRequest(path, { ...opts, method: "PUT", body }),
  patch: (path, body, opts) => apiRequest(path, { ...opts, method: "PATCH", body }),
  delete: (path, opts) => apiRequest(path, { ...opts, method: "DELETE" }),
};
