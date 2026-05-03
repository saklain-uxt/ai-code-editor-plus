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

async function readResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Request failed.");
  }
  return data;
}

export async function loadGithubRepo(url) {
  const response = await fetch("/api/github/load", {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ url }),
  });
  return readResponse(response);
}

export async function getGithubFile({ owner, repo, path }) {
  const response = await fetch(`/api/github/file?owner=${owner}&repo=${repo}&path=${encodeURIComponent(path)}`, {
    method: "GET",
    headers: authHeaders(),
  });
  return readResponse(response);
}
