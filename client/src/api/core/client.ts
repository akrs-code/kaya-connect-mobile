/**
 * @file client.ts
 * @description Centralized HTTP client wrapping Fetch with automatic Bearer token injection,
 * single-flight token refresh mutex, structured error normalization, and platform-aware base URL resolution.
 */

import { Platform } from "react-native";
import { Storage } from "./storage";
import { ApiErrorResponse } from "../types/common.types";
import {
  appendUploadFile,
  isUnreadableUpload,
  postUploadForm,
} from "@/utils/upload-file";

/**
 * Custom error class wrapping API error responses with HTTP status codes and parsed validation messages.
 */
export class ApiError extends Error {
  public statusCode: number;
  public details?: string | string[];

  constructor(
    statusCode: number,
    message: string,
    details?: string | string[],
  ) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.details = details;
  }
}

/** Resolves appropriate host endpoint depending on execution environment */
function getDefaultBaseUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  if (Platform.OS === "android") {
    return "http://10.0.2.2:5000/api/v1";
  }
  return "http://localhost:5000/api/v1";
}

export const BASE_URL = getDefaultBaseUrl();

/** Single-flight token refresh synchronization variables */
let isRefreshing = false;
let refreshQueue: {
  resolve: (token: string) => void;
  reject: (err: any) => void;
}[] = [];

/**
 * Resolves queued API calls waiting for a single token refresh operation to finish.
 * @param token Newly acquired access token
 */
function processQueue(token: string | null, error: any = null): void {
  refreshQueue.forEach((prom) => {
    if (token) {
      prom.resolve(token);
    } else {
      prom.reject(error);
    }
  });
  refreshQueue = [];
}

/**
 * Performs token rotation against the backend when an existing access token expires.
 * Uses a single-flight mutex to prevent concurrent refresh requests from invalidating one another.
 */
async function performTokenRefresh(): Promise<string> {
  const refreshToken = await Storage.getRefreshToken();
  if (!refreshToken) {
    throw new ApiError(401, "No refresh token available");
  }

  const response = await fetch(`${BASE_URL}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });

  if (!response.ok) {
    await Storage.clearAuth();
    throw new ApiError(401, "Session expired. Please log in again.");
  }

  const data = await response.json();
  await Storage.setAccessToken(data.accessToken);
  await Storage.setRefreshToken(data.refreshToken);
  return data.accessToken;
}

export interface RequestOptions extends RequestInit {
  requiresAuth?: boolean;
}

export type NativeUploadOptions = {
  uri: string;
  mimeType: string;
  fieldName: "image" | "file";
  fileName?: string;
  file?: Blob;
  parameters?: Record<string, string>;
  signal?: AbortSignal;
};

/**
 * Acquires a fresh access token using the single-flight refresh mutex so
 * concurrent JSON requests and file uploads never invalidate one another's tokens.
 */
async function getRefreshedAccessToken(): Promise<string> {
  if (isRefreshing) {
    return new Promise<string>((resolve, reject) => {
      refreshQueue.push({ resolve, reject });
    });
  }

  isRefreshing = true;
  try {
    const newAccessToken = await performTokenRefresh();
    processQueue(newAccessToken, null);
    return newAccessToken;
  } catch (refreshErr) {
    processQueue(null, refreshErr);
    throw refreshErr;
  } finally {
    isRefreshing = false;
  }
}

function parseUploadResponse<T>(status: number, bodyText: string): T {
  let payload: any = {};
  try {
    payload = bodyText ? JSON.parse(bodyText) : {};
  } catch {
    payload = { message: bodyText || "File upload failed" };
  }
  if (status < 200 || status >= 300) {
    const message = Array.isArray(payload.message)
      ? payload.message.join(", ")
      : payload.message || "File upload failed";
    throw new ApiError(status, message, payload.message);
  }
  return payload as T;
}

/**
 * Sends multipart data with one retry after a 401 token refresh.
 */
export async function uploadNativeFile<T = any>(
  endpoint: string,
  upload: NativeUploadOptions,
): Promise<T> {
  if (!upload.uri?.trim() && !upload.file) {
    throw new ApiError(400, "Choose a valid file to upload.");
  }

  const url = `${BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;

  const sendUpload = async (token: string | null) => {
    if (upload.signal?.aborted) throw new ApiError(0, "Upload cancelled.");
    const formData = new FormData();
    await appendUploadFile(formData, upload.fieldName, upload, upload.signal);
    if (upload.parameters) {
      for (const [key, value] of Object.entries(upload.parameters)) {
        formData.append(key, value);
      }
    }
    const headers: Record<string, string> = { Accept: "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    return postUploadForm(url, formData, headers, upload.signal);
  };

  try {
    let response = await sendUpload(await Storage.getAccessToken());
    if (response.status === 401) {
      response = await sendUpload(await getRefreshedAccessToken());
    }
    return parseUploadResponse<T>(response.status, response.body);
  } catch (error: any) {
    if (upload.signal?.aborted) throw new ApiError(0, "Upload cancelled.");
    if (isUnreadableUpload(error)) {
      throw new ApiError(400, "Couldn't read the selected file. Choose it again and retry.");
    }
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      0,
      error?.message ||
        "File upload failed. Check your network connection and try again.",
    );
  }
}

/**
 * Dispatches an HTTP request to the KayaConnect backend.
 * @param endpoint Relative URL path starting after /api/v1
 * @param options Fetch options including HTTP method and payload
 */
export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestOptions = {},
): Promise<T> {
  const {
    requiresAuth = true,
    headers: customHeaders,
    ...restOptions
  } = options;
  const url = `${BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(customHeaders as Record<string, string>),
  };

  if (!(restOptions.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  if (requiresAuth) {
    const token = await Storage.getAccessToken();
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }

  let response: Response;
  try {
    response = await fetch(url, { ...restOptions, headers });
  } catch (networkErr: any) {
    throw new ApiError(
      0,
      networkErr.message ||
        "Network request failed. Is the API server running?",
    );
  }

  if (response.status === 401 && requiresAuth && !endpoint.includes("/auth/")) {
    const newAccessToken = await getRefreshedAccessToken();
    headers["Authorization"] = `Bearer ${newAccessToken}`;
    const retried = await fetch(url, { ...restOptions, headers });
    return handleResponse<T>(retried);
  }

  return handleResponse<T>(response);
}

/**
 * Normalizes HTTP response data or throws structured ApiError on non-2xx status.
 * @param response Fetch Response object
 */
async function handleResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) {
    return {} as T;
  }

  const text = await response.text();
  let data: any;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text };
  }

  if (!response.ok) {
    const errorBody = data as ApiErrorResponse;
    const message = Array.isArray(errorBody.message)
      ? errorBody.message.join(", ")
      : errorBody.message || response.statusText || "Request failed";
    throw new ApiError(response.status, message, errorBody.message);
  }

  return data as T;
}

export const client = {
  get: <T = any>(endpoint: string, options?: RequestOptions) =>
    apiRequest<T>(endpoint, { ...options, method: "GET" }),

  post: <T = any>(endpoint: string, body?: any, options?: RequestOptions) =>
    apiRequest<T>(endpoint, {
      ...options,
      method: "POST",
      body: body instanceof FormData ? body : JSON.stringify(body),
    }),

  put: <T = any>(endpoint: string, body?: any, options?: RequestOptions) =>
    apiRequest<T>(endpoint, {
      ...options,
      method: "PUT",
      body: body instanceof FormData ? body : JSON.stringify(body),
    }),

  patch: <T = any>(endpoint: string, body?: any, options?: RequestOptions) =>
    apiRequest<T>(endpoint, {
      ...options,
      method: "PATCH",
      body: body instanceof FormData ? body : JSON.stringify(body),
    }),

  delete: <T = any>(endpoint: string, options?: RequestOptions) =>
    apiRequest<T>(endpoint, { ...options, method: "DELETE" }),
};
