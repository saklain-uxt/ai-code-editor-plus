const TOKEN_KEY = "ace_token";

function getToken() {
  return localStorage.getItem(TOKEN_KEY) ?? null;
}

function authHeaders(extra = {}) {
  const token = getToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

function createApiError(message, code, status) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  return error;
}

async function readResponse(response) {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw createApiError(data.error ?? "Request failed.", data.code ?? "API_ERROR", response.status);
  }

  return data;
}

export async function fetchEditorStatus(signal) {
  const response = await fetch("/api/editor/status", {
    method: "GET",
    headers: authHeaders(),
    signal,
  });

  return readResponse(response);
}

export async function analyzeCode({ code, language, filename, signal }) {
  const response = await fetch("/api/editor/analyze", {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ code, language, filename }),
    signal,
  });

  return readResponse(response);
}

export async function runEditorCode({ code, language, filename, signal }) {
  const response = await fetch("/api/editor/run", {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ code, language, filename }),
    signal,
  });

  return readResponse(response);
}

export async function fetchLeaderboard(signal) {
  const response = await fetch("/api/dashboard/leaderboard", {
    method: "GET",
    headers: authHeaders(),
    signal,
  });

  return readResponse(response);
}

export async function chatWithAI({ message, code, language, filename, history, signal }) {
  const response = await fetch("/api/editor/chat", {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ message, code, language, filename, history }),
    signal,
  });

  return readResponse(response);
}
