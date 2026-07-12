import axios, { type AxiosRequestConfig } from "axios";
import { mockRequest, setBackendStatus, type MockAxiosError } from "./mock/mockApi";

const realApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 4000,
});

// Attach JWT to every request if present
realApi.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Redirect to login on 401 from the REAL backend only (mock 401s are handled
// inline by the login form itself, since a wrong demo password shouldn't
// force a redirect loop).
realApi.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !sessionStorage.getItem("using_mock")) {
      sessionStorage.removeItem("token");
      sessionStorage.removeItem("user");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

function isNetworkError(err: unknown): boolean {
  if (!axios.isAxiosError(err)) return false;
  // No response at all means the request never reached a server:
  // connection refused, DNS failure, CORS block, or timeout.
  return !err.response;
}

async function request<T = unknown>(
  method: "get" | "post" | "patch",
  url: string,
  config: AxiosRequestConfig & { data?: unknown } = {}
) {
  try {
    const res = await realApi.request<T>({ method, url, ...config });
    setBackendStatus("live");
    sessionStorage.removeItem("using_mock");
    return res;
  } catch (err) {
    if (isNetworkError(err)) {
      setBackendStatus("mock");
      sessionStorage.setItem("using_mock", "1");
      const mockRes = await mockRequest<T>(
        method,
        url,
        (config.params as Record<string, unknown>) || {},
        (config.data as Record<string, unknown>) || {}
      );
      return mockRes;
    }
    // Real backend responded (even with an error) — surface it as-is,
    // this is a genuine validation/business-rule error, not an outage.
    setBackendStatus("live");
    sessionStorage.removeItem("using_mock");
    throw err;
  }
}

const api = {
  get: <T = unknown>(url: string, config?: AxiosRequestConfig) => request<T>("get", url, config),
  post: <T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
    request<T>("post", url, { ...config, data }),
  patch: <T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
    request<T>("patch", url, { ...config, data }),
  defaults: realApi.defaults,
};

export default api;

// Helper to pull a readable error message out of a failed call, whether it
// came from the real backend (axios error) or the mock fallback (MockAxiosError).
export function getErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    return err.response?.data?.error || err.message || "Something went wrong";
  }
  const mockErr = err as MockAxiosError;
  if (mockErr && mockErr.isMockError) {
    return mockErr.response.data.error || "Something went wrong";
  }
  return "Something went wrong";
}
