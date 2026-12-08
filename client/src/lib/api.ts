import { guestFetch, isGuestSession } from './dev-guest';

const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

export interface AssistantChatResult {
  answer: string;
  sources?: Array<{
    entity_type?: string;
    entity_id?: string;
    label?: string;
    similarity?: number;
  }>;
  usedRag?: boolean;
  toolsUsed?: string[];
  model?: string;
}

export interface AssistantHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/** Session token + active business, refreshed by the AuthProvider. */
let accessToken: string | null = null;
let activeBusinessId: string | null = null;

export function setApiAuth(options: { accessToken: string | null; businessId: string | null }): void {
  accessToken = options.accessToken;
  activeBusinessId = options.businessId;
}

/**
 * Thin fetch wrapper for the Express API. In dev, VITE_API_URL is usually empty
 * and Vite proxies /api to the server, so relative URLs just work.
 */
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const normalized = path.startsWith('/') ? path : `/${path}`;

  // Developer guest mode runs entirely in-memory and never reaches tenant data.
  if (isGuestSession()) return guestFetch<T>(normalized, init);

  let response: Response;

  try {
    response = await fetch(`${API_BASE}/api${normalized}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...(activeBusinessId ? { 'x-business-id': activeBusinessId } : {}),
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the API server.');
  }

  const text = await response.text();
  let payload: unknown = null;

  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      throw new ApiError(response.status, 'INVALID_RESPONSE', 'The server returned an invalid response.');
    }
  }

  if (!response.ok) {
    const error = (payload as { error?: { code?: string; message?: string } } | null)?.error;
    throw new ApiError(
      response.status,
      error?.code ?? 'REQUEST_FAILED',
      error?.message ?? `Request failed with status ${response.status}.`,
    );
  }

  return payload as T;
}

/** Fetch a binary response (e.g. spoken audio) with the same auth headers. */
export async function apiFetchAudio(path: string, init: RequestInit = {}): Promise<Blob> {
  const normalized = path.startsWith('/') ? path : `/${path}`;

  // Audio routes are public, so the in-memory guest demo can use them too.

  let response: Response;
  try {
    response = await fetch(`${API_BASE}/api${normalized}`, {
      ...init,
      headers: {
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...(activeBusinessId ? { 'x-business-id': activeBusinessId } : {}),
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the API server.');
  }

  if (!response.ok) {
    throw new ApiError(response.status, 'AUDIO_FAILED', `Audio request failed with status ${response.status}.`);
  }

  return response.blob();
}

/**
 * Real, general-purpose assistant call. This bypasses guest mode so the live
 * demo uses the deployed Vercel function instead of the in-memory preview.
 */
export async function askAssistant(payload: {
  message: string;
  history?: AssistantHistoryItem[];
  businessContext?: unknown;
}): Promise<AssistantChatResult> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/api/assistant`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: payload.message,
        history: payload.history,
        businessContext: payload.businessContext,
      }),
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the AI assistant.');
  }

  if (!response.ok) {
    throw new ApiError(response.status, 'ASSISTANT_ERROR', `Assistant request failed with status ${response.status}.`);
  }

  return (await response.json()) as AssistantChatResult;
}
