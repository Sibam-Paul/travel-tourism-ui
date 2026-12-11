import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(
  /\/$/,
  ""
);

export const TOKEN_STORAGE = {
  ACCESS: "by_access_token",
  REFRESH: "by_refresh_token",
};

type SlowServerListener = (isWakingUp: boolean) => void;
const slowListeners = new Set<SlowServerListener>();
let activeSlowTimers = 0;

export function subscribeSlowServer(listener: SlowServerListener): () => void {
  slowListeners.add(listener);
  return () => {
    slowListeners.delete(listener);
  };
}

function notifySlowServer(waking: boolean) {
  slowListeners.forEach((fn) => fn(waking));
}

export const api = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  timeout: 45000,
  headers: {
    "Content-Type": "application/json",
  },
});

interface RetryConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _slowTimer?: ReturnType<typeof setTimeout>;
}

api.interceptors.request.use((config: RetryConfig) => {
  const token = localStorage.getItem(TOKEN_STORAGE.ACCESS);
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  config._slowTimer = setTimeout(() => {
    activeSlowTimers += 1;
    if (activeSlowTimers === 1) notifySlowServer(true);
  }, 2500);

  return config;
});

function clearSlowTimer(config?: RetryConfig) {
  if (config?._slowTimer) {
    clearTimeout(config._slowTimer);
    config._slowTimer = undefined;
    if (activeSlowTimers > 0) {
      activeSlowTimers -= 1;
      if (activeSlowTimers === 0) notifySlowServer(false);
    }
  }
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refresh = localStorage.getItem(TOKEN_STORAGE.REFRESH);
  if (!refresh) return null;

  try {
    const res = await axios.post(
      `${API_BASE_URL}/api/auth/refresh/`,
      { refresh },
      { timeout: 30000 }
    );
    const newAccess: string = res.data.access;
    localStorage.setItem(TOKEN_STORAGE.ACCESS, newAccess);
    return newAccess;
  } catch {
    localStorage.removeItem(TOKEN_STORAGE.ACCESS);
    localStorage.removeItem(TOKEN_STORAGE.REFRESH);
    return null;
  }
}

api.interceptors.response.use(
  (response) => {
    clearSlowTimer(response.config as RetryConfig);
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryConfig | undefined;
    clearSlowTimer(originalRequest);

    const isAuthRoute =
      originalRequest?.url?.includes("/auth/login/") ||
      originalRequest?.url?.includes("/auth/register/") ||
      originalRequest?.url?.includes("/auth/refresh/");

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthRoute
    ) {
      originalRequest._retry = true;
      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
      }
      const newToken = await refreshPromise;
      if (newToken && originalRequest.headers) {
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest);
      }
      window.dispatchEvent(new Event("auth:expired"));
    }

    return Promise.reject(error);
  }
);

export function extractApiError(
  err: unknown,
  fallback = "Something went wrong. Please try again."
): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as Record<string, unknown> | undefined;
    if (!data) {
      return err.code === "ECONNABORTED"
        ? "Server took too long to respond. Please try again."
        : "Cannot reach the server. Make sure Django API is running.";
    }
    if (typeof data.detail === "string") return data.detail;
    if (typeof data === "object") {
      const firstKey = Object.keys(data)[0];
      const val = data[firstKey];
      if (Array.isArray(val) && val.length > 0) return String(val[0]);
      if (typeof val === "string") return val;
    }
  }
  return fallback;
}