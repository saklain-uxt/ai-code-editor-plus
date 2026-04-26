const TOKEN_KEY = "ace_token";

function getToken() {
  return localStorage.getItem(TOKEN_KEY) ?? null;
}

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

export async function fetchDashboardStats() {
  const token = getToken();
  const response = await fetch("/api/dashboard/stats", {
    method: "GET",
    headers: { 
      Authorization: `Bearer ${token}` 
    },
  });
  return readResponse(response);
}

export async function fetchActivityDetails(id) {
  const token = getToken();
  const response = await fetch(`/api/dashboard/activity/${id}`, {
    method: "GET",
    headers: { 
      Authorization: `Bearer ${token}` 
    },
  });
  return readResponse(response);
}
