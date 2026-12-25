import { store } from "../store";
import { RequestError } from "./RequestError";

const BASE_URL = import.meta.env.REACT_APP_BASE_URL;

// Signing up, logging in and writing to us always need the real server.
const isRealRequest = (path) => path.startsWith("/auth/") || path.startsWith("/reach/");

let onSessionExpired = () => {};
export const setSessionExpiredHandler = (handler) => {
  onSessionExpired = handler;
};

// Every request in the app goes through here. It adds the token, answers visitors without an
// account from the in-browser sandbox, and turns every failure into an Error that can be shown as is.
export async function request(method, path, { body, params, headers } = {}) {
  const { token } = store.getState().auth;

  if (!token && !isRealRequest(path)) {
    // Loaded on demand, so signed-in users never download the sample data.
    const { handleSandboxRequest } = await import("../sandbox/learnApi");
    return handleSandboxRequest(method, path, { body, params });
  }

  if (!BASE_URL) throw new RequestError("The server is not configured. Everything still works without an account");

  const isForm = body instanceof FormData;
  // Uploads can be slow, and a sleeping free-tier server takes about a minute to start.
  const timeout = isForm ? 10 * 60 * 1000 : 90 * 1000;
  let response;
  let data;
  try {
    response = await fetch(`${BASE_URL}${path}${params ? `?${new URLSearchParams(params)}` : ""}`, {
      method,
      headers: {
        ...headers,
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(body && !isForm && { "Content-Type": "application/json" }), // the browser sets it for forms
      },
      body: isForm || !body ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
    data = await response.json().catch(() => null);
  } catch {
    throw new RequestError("We could not reach the server. Check your connection and try again");
  }

  if (!response.ok) {
    if (response.status === 401 && token && !path.startsWith("/auth/")) onSessionExpired();
    throw new RequestError(data?.message || "Something went wrong. Please try again", response.status);
  }
  return data;
}

export const api = {
  get: (path, params) => request("GET", path, { params }),
  post: (path, body) => request("POST", path, { body }),
  put: (path, body) => request("PUT", path, { body }),
  patch: (path, body) => request("PATCH", path, { body }),
  delete: (path, body) => request("DELETE", path, { body }),
};
