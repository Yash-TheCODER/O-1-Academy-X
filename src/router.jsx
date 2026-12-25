import { createBrowserRouter, Navigate } from "react-router-dom";
import AppLayout from "./components/layout/AppLayout";
import { RequireRole, SignedInOnly, SignedOutOnly, StudentOnly } from "./components/layout/Guards";
import Home from "./pages/Home";
import RouteError from "./pages/RouteError";
import { ACCOUNT_TYPE } from "./utils/constants";

// Every page except Home is its own download, fetched when someone opens it. The router
// keeps the current page on screen until the next one is ready.
const page = (load) => ({ lazy: async () => ({ Component: (await load()).default }) });
const redirect = (path, to) => ({ path, element: <Navigate to={to} replace /> });

const consoleRoutes = [
  { index: true, ...page(() => import("./pages/console/Overview")) },
  { path: "payments", ...page(() => import("./pages/console/Payments")) },
  { path: "payments/:id", ...page(() => import("./pages/console/PaymentDetails")) },
  { path: "disputes", ...page(() => import("./pages/console/Disputes")) },
  { path: "settlements", ...page(() => import("./pages/console/Settlements")) },
  { path: "ledger", ...page(() => import("./pages/console/Ledger")) },
  { path: "routing", ...page(() => import("./pages/console/Routing")) },
  { path: "risk", ...page(() => import("./pages/console/Risk")) },
  { path: "webhooks", ...page(() => import("./pages/console/Webhooks")) },
  { path: "developers", ...page(() => import("./pages/console/Developers")) },
];

const accountRoutes = [
  { path: "/login", ...page(() => import("./pages/Login")) },
  { path: "/signup", ...page(() => import("./pages/Signup")) },
  { path: "/verify-email", ...page(() => import("./pages/VerifyEmail")) },
  { path: "/forgot-password", ...page(() => import("./pages/ForgotPassword")) },
  { path: "/update-password/:token", ...page(() => import("./pages/UpdatePassword")) },
];

const dashboardRoutes = [
  redirect("my-profile", "/dashboard/settings"),
  { element: <SignedInOnly />, children: [{ path: "settings", ...page(() => import("./pages/dashboard/Settings")) }] },
  {
    element: <StudentOnly />,
    children: [
      { path: "enrolled-courses", ...page(() => import("./pages/dashboard/Learning")) },
      { path: "purchase-history", ...page(() => import("./pages/dashboard/Purchases")) },
    ],
  },
  {
    element: <RequireRole role={ACCOUNT_TYPE.INSTRUCTOR} />,
    children: [
      { path: "instructor", ...page(() => import("./pages/dashboard/InstructorOverview")) },
      { path: "my-courses", ...page(() => import("./pages/dashboard/MyCourses")) },
      { path: "add-course", ...page(() => import("./pages/dashboard/CourseEditor")) },
      { path: "edit-course/:courseId", ...page(() => import("./pages/dashboard/CourseEditor")) },
      { path: "earnings", ...page(() => import("./pages/dashboard/Earnings")) },
    ],
  },
  { element: <RequireRole role={ACCOUNT_TYPE.ADMIN} />, children: [{ path: "finance", ...page(() => import("./pages/dashboard/FinanceConsole")) }] },
];

export const routes = [
  {
    element: <AppLayout />,
    errorElement: <RouteError />,
    // Shown on the first visit, while the code of a page other than Home downloads.
    hydrateFallbackElement: <span className="loader fixed left-1/2 top-1/2 -ml-5 -mt-5" />,
    children: [
      {
        // Catches a crash in one page, so the navigation around it keeps working.
        errorElement: <RouteError />,
        children: [
          { path: "/", element: <Home /> },
          { path: "/console", ...page(() => import("./components/layout/ConsoleLayout")), children: [{ errorElement: <RouteError />, children: consoleRoutes }] },
          { path: "/architecture", ...page(() => import("./pages/Architecture")) },
          { path: "/contact", ...page(() => import("./pages/Contact")) },
          { path: "/catalog/:category?", ...page(() => import("./pages/Catalog")) },
          { path: "/courses/:courseId", ...page(() => import("./pages/CourseDetails")) },
          { path: "/cart", ...page(() => import("./pages/Cart")) },
          redirect("/guest", "/console"),
          redirect("/about", "/architecture"),
          redirect("/dashboard/cart", "/cart"),
          { element: <SignedOutOnly />, children: accountRoutes },
          { path: "/dashboard", ...page(() => import("./components/layout/DashboardLayout")), children: dashboardRoutes },
          {
            element: <StudentOnly />,
            children: [
              { path: "/view-course/:courseId", ...page(() => import("./pages/Learn")) },
              { path: "/view-course/:courseId/section/:sectionId/sub-section/:lectureId", ...page(() => import("./pages/Learn")) },
              { path: "/certificate/:courseId", ...page(() => import("./pages/Certificate")) },
            ],
          },
          { path: "*", ...page(() => import("./pages/NotFound")) },
        ],
      },
    ],
  },
];

export const createRouter = () => createBrowserRouter(routes);
