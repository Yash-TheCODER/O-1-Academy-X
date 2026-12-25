import React from "react";
import { createRoot } from "react-dom/client";
import toast, { Toaster } from "react-hot-toast";
import { Provider } from "react-redux";
import { RouterProvider } from "react-router-dom";
import "@fontsource-variable/bricolage-grotesque/index.css";
import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/jetbrains-mono/index.css";
import "./index.css";
import { createRouter } from "./router";
import { setSessionExpiredHandler } from "./services/apiconnector";
import { logout } from "./services/session";
import { store } from "./store";

setSessionExpiredHandler(() => {
  store.dispatch(logout());
  toast.error("Your session has expired. Please log in again", { id: "session" });
});

const router = createRouter();

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Provider store={store}>
      <RouterProvider router={router} />
      <Toaster position="bottom-center" toastOptions={{ style: { background: "rgb(var(--ink))", color: "rgb(var(--bg))", maxWidth: 420 } }} />
    </Provider>
  </React.StrictMode>
);
