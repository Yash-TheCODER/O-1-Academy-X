import { RequestError } from "../services/RequestError";
import { ACCOUNT_TYPE } from "../utils/constants";
import { db, load, save } from "./database";
import { courseRoutes } from "./routes/courses";
import { financeRoutes } from "./routes/finance";
import { paymentRoutes } from "./routes/payments";
import { profileRoutes } from "./routes/profile";
import { teachingRoutes } from "./routes/teaching";

// The guest sandbox: an in-browser version of the backend. It answers the same paths with the
// same response shapes, so every page works for guests without knowing about guest mode.

const routes = { ...courseRoutes, ...teachingRoutes, ...paymentRoutes, ...financeRoutes, ...profileRoutes };
const VISITOR = { _id: null, accountType: null }; // someone without an account can browse, and that is all
const LATENCY = import.meta.env.MODE === "test" ? 0 : 180;

export async function handleDemoRequest(method, path, { body, params, token }) {
  load();
  const route = routes[`${method} ${path}`];
  if (!route) throw new RequestError("This part needs a real account", 403);

  const role = Object.values(ACCOUNT_TYPE).find((type) => type.toLowerCase() === token?.split("-")[1]);
  await new Promise((resolve) => setTimeout(resolve, LATENCY)); // long enough for loading states to show
  const result = await route({ body, params, user: db.users[role] ?? VISITOR });
  if (method !== "GET") save();
  // A copy, so the pages cannot change the database by changing a response.
  return structuredClone({ success: true, ...result });
}
