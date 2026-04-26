const BASE = "/api/auth";

async function readResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error ?? "Request failed.");
    error.code = data.code ?? "API_ERROR";
    error.status = response.status;
    throw error;
  }
  return data;
}

export async function apiSignup({ username, email, password, confirmPassword }) {
  const response = await fetch(`${BASE}/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, email, password, confirmPassword }),
  });
  return readResponse(response);
}

export async function apiLogin({ email, password }) {
  const response = await fetch(`${BASE}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return readResponse(response);
}

export async function apiGetMe(token) {
  const response = await fetch(`${BASE}/me`, {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
  });
  return readResponse(response);
}
