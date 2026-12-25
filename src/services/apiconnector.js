import { taskForRequest } from "../demo/guestTasks";
import { isGuestToken } from "../slices/authSlice";
import { completeTask } from "../slices/guestSlice";
import { store } from "../store";
import { RequestError } from "./RequestError";

const BASE_URL = import.meta.env.REACT_APP_BASE_URL;

// A guest who signs up, logs in or writes to us is talking to the real server.
const isRealRequest = (path) => path.startsWith("/auth/") || path.startsWith("/reach/");

// Visitors without an account browse the sample courses, straight from the browser. The server
// sleeps when nobody uses it, and nobody should wait a minute for a first look.
const BROWSING = new Set(["/course/showAllCategories", "/course/getAllCourses", "/course/getCourseDetails", "/course/getReviews"]);

let onSessionExpired = () => {};
export const setSessionExpiredHandler = (handler) => {
  onSessionExpired = handler;
};

// Every request in the app goes through here. It adds the token, answers guests from the
// in-browser demo API, and turns every failure into an Error whose message can be shown as is.
export async function request(method, path, { body, params, headers } = {}) {
  const { token } = store.getState().auth;

  if ((isGuestToken(token) && !isRealRequest(path)) || (!token && BROWSING.has(path))) {
    // Loaded on demand, so signed-in users never download the demo data.
    const { handleDemoRequest } = await import("../demo/demoApi");
    const data = await handleDemoRequest(method, path, { body, params, token });
    const task = taskForRequest(method, path, body);
    if (task && token) store.dispatch(completeTask(task));
    return data;
  }

  if (!BASE_URL) throw new RequestError("The course server is not configured. You can still explore as a guest");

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
        ...(token && !isGuestToken(token) && { Authorization: `Bearer ${token}` }),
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
  delete: (path, body) => request("DELETE", path, { body }),
};
