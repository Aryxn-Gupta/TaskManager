const API_BASE =
  window.location.port === "5000" ? "" : "http://localhost:5000";

export const AUTH_API = `${API_BASE}/api/auth`;
export const TASKS_API = `${API_BASE}/api/tasks`;

export function getToken() {
  return localStorage.getItem("token");
}

export function setToken(token) {
  localStorage.setItem("token", token);
}

export function clearToken() {
  localStorage.removeItem("token");
}

export function logout() {
  clearToken();
  window.location = "index.html";
}

export function getAuthHeaders(extra = {}) {
  const token = getToken();
  if (!token) {
    logout();
    return extra;
  }

  return {
    ...extra,
    Authorization: `Bearer ${token}`
  };
}

/**
 * Escapes HTML special characters to prevent XSS when rendering user content.
 * @param {unknown} value
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
