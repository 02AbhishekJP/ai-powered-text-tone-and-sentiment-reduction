import axios, { AxiosError } from "axios";
import {
  ApiErrorPayload,
  AuthResponse,
  HealthResponse,
  MessageResponse,
  SubmissionDetail,
  SubmissionListResponse,
} from "../types";

const RAW_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || "";
export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, "");

let inMemoryCsrfToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setCsrfToken(token: string | null): void {
  inMemoryCsrfToken = token;
}

export function registerUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined" || !document.cookie) {
    return null;
  }
  const prefix = `${name}=`;
  const parts = document.cookie.split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return null;
}

export function getDocsUrl(): string {
  return API_BASE_URL ? `${API_BASE_URL}/docs` : "/docs";
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 45000,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const method = (config.method || "get").toUpperCase();
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const token = inMemoryCsrfToken || readCookie("csrf_token");
    if (token) {
      config.headers.set("X-CSRF-Token", token);
    }
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorPayload>) => {
    const requestUrl = error.config?.url || "";
    const status = error.response?.status;

    const isAuthBootstrapOrCredentialCall =
      requestUrl.includes("/api/v1/auth/login") ||
      requestUrl.includes("/api/v1/auth/register") ||
      requestUrl.includes("/api/v1/auth/me") ||
      requestUrl.includes("/api/v1/auth/logout");

    if (status === 401 && !isAuthBootstrapOrCredentialCall && unauthorizedHandler) {
      unauthorizedHandler();
    }

    return Promise.reject(error);
  }
);

export interface ExtractedApiError {
  status: number | null;
  message: string;
  errorCode: string;
  fieldErrors: NonNullable<ApiErrorPayload["errors"]>;
  isNetworkError: boolean;
  isTimeout: boolean;
}

export function extractApiError(error: unknown): ExtractedApiError {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<ApiErrorPayload>;
    const status = axiosErr.response?.status ?? null;
    const isTimeout =
      axiosErr.code === "ECONNABORTED" || status === 504;
    const isNetworkError = !axiosErr.response && !isTimeout;

    if (isTimeout) {
      return {
        status: status ?? 504,
        message:
          axiosErr.response?.data?.detail ||
          "The request timed out while waiting for the server. Your inputs are preserved—please try again.",
        errorCode: "TIMEOUT",
        fieldErrors: [],
        isNetworkError: false,
        isTimeout: true,
      };
    }

    if (isNetworkError) {
      return {
        status: null,
        message:
          "Unable to reach the backend service. Please verify your network connection and try again.",
        errorCode: "NETWORK_ERROR",
        fieldErrors: [],
        isNetworkError: true,
        isTimeout: false,
      };
    }

    const payload = axiosErr.response?.data;
    return {
      status,
      message:
        payload?.detail ||
        `Request failed with status ${status ?? "unknown"}. Please try again.`,
      errorCode: payload?.error_code || "API_ERROR",
      fieldErrors: payload?.errors || [],
      isNetworkError: false,
      isTimeout: false,
    };
  }

  return {
    status: null,
    message: error instanceof Error ? error.message : "An unexpected error occurred.",
    errorCode: "UNKNOWN_ERROR",
    fieldErrors: [],
    isNetworkError: false,
    isTimeout: false,
  };
}

export const authApi = {
  async register(email: string, password: string, confirmPassword: string): Promise<AuthResponse> {
    const { data } = await apiClient.post<AuthResponse>("/api/v1/auth/register", {
      email,
      password,
      confirm_password: confirmPassword,
    });
    setCsrfToken(data.csrf_token);
    return data;
  },

  async login(email: string, password: string): Promise<AuthResponse> {
    const { data } = await apiClient.post<AuthResponse>("/api/v1/auth/login", {
      email,
      password,
    });
    setCsrfToken(data.csrf_token);
    return data;
  },

  async logout(): Promise<MessageResponse> {
    try {
      const { data } = await apiClient.post<MessageResponse>("/api/v1/auth/logout");
      return data;
    } finally {
      setCsrfToken(null);
    }
  },

  async me(): Promise<AuthResponse> {
    const { data } = await apiClient.get<AuthResponse>("/api/v1/auth/me");
    setCsrfToken(data.csrf_token);
    return data;
  },
};

export interface ListSubmissionsParams {
  search?: string;
  sort?: "newest" | "oldest";
  page?: number;
  pageSize?: number;
}

export const submissionsApi = {
  async create(texts: string[]): Promise<SubmissionDetail> {
    const { data } = await apiClient.post<SubmissionDetail>("/api/v1/submissions", {
      texts,
    });
    return data;
  },

  async list(params: ListSubmissionsParams = {}): Promise<SubmissionListResponse> {
    const { data } = await apiClient.get<SubmissionListResponse>("/api/v1/submissions", {
      params: {
        search: params.search?.trim() || undefined,
        sort: params.sort || "newest",
        page: params.page || 1,
        page_size: params.pageSize || 10,
      },
    });
    return data;
  },

  async getById(id: string): Promise<SubmissionDetail> {
    const { data } = await apiClient.get<SubmissionDetail>(`/api/v1/submissions/${id}`);
    return data;
  },
};

export const systemApi = {
  async health(): Promise<HealthResponse> {
    const { data } = await apiClient.get<HealthResponse>("/health");
    return data;
  },
};
