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

export async function detectArchitectureFramework({ code, url, filename, signal }) {
  const response = await fetch("/api/dna/detect", {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ code, url, filename }),
    signal,
  });

  return readResponse(response);
}

export async function analyzeArchitectureCode({ code, language, filename, schema, framework, signal }) {
  const response = await fetch("/api/dna/analyze-raw", {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ code, language, filename, schema, framework }),
    signal,
  });

  return readResponse(response);
}

export async function analyzeArchitectureRepo({ url, schema, framework, paths, signal }) {
  const response = await fetch("/api/dna/analyze-repo", {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ url, schema, framework, paths }),
    signal,
  });

  return readResponse(response);
}
