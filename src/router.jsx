import { createBrowserRouter, Navigate } from "react-router-dom";
import AppLayout from "./components/layout/AppLayout";
import { RequireUser, SignedOutOnly } from "./components/layout/Guards";
import Home from "./pages/Home";
import RouteError from "./pages/RouteError";
import { ACCOUNT_TYPE } from "./utils/constants";

// Every page except Home is its own download, fetched when someone opens it. The router
// keeps the current page on screen until the next one is ready.
const page = (load) => ({ lazy: async () => ({ Component: (await load()).default }) });

export const routes = [
  {
    element: <AppLayout />,
    errorElement: <RouteError />,
    // Shown on the first visit, while the code of a page other than Home downloads.
    hydrateFallbackElement: <span className="loader fixed left-1/2 top-1/2 -ml-5 -mt-5" />,
    children: [
      { path: "/", element: <Home /> },
      { path: "/catalog/:category?", ...page(() => import("./pages/Catalog")) },
      { path: "/courses/:courseId", ...page(() => import("./pages/CourseDetails")) },
      { path: "/cart", ...page(() => import("./pages/Cart")) },
      { path: "/guest", ...page(() => import("./pages/Guest")) },
      { path: "/about", ...page(() => import("./pages/About")) },
      { path: "/contact", ...page(() => import("./pages/Contact")) },
      { path: "/dashboard/cart", element: <Navigate to="/cart" replace /> },
      {
        element: <SignedOutOnly />,
        children: [
          { path: "/login", ...page(() => import("./pages/Login")) },
          { path: "/signup", ...page(() => import("./pages/Signup")) },
          { path: "/verify-email", ...page(() => import("./pages/VerifyEmail")) },
          { path: "/forgot-password", ...page(() => import("./pages/ForgotPassword")) },
          { path: "/update-password/:token", ...page(() => import("./pages/UpdatePassword")) },
        ],
      },
      {
        element: <RequireUser />,
        children: [
          {
            path: "/dashboard",
            ...page(() => import("./components/layout/DashboardLayout")),
            children: [
              { path: "my-profile", element: <Navigate to="/dashboard/settings" replace /> },
              { path: "settings", ...page(() => import("./pages/dashboard/Settings")) },
              {
                element: <RequireUser role={ACCOUNT_TYPE.STUDENT} />,
                children: [
                  { path: "enrolled-courses", ...page(() => import("./pages/dashboard/Learning")) },
                  { path: "purchase-history", ...page(() => import("./pages/dashboard/Purchases")) },
                ],
              },
              {
                element: <RequireUser role={ACCOUNT_TYPE.INSTRUCTOR} />,
                children: [
                  { path: "instructor", ...page(() => import("./pages/dashboard/InstructorOverview")) },
                  { path: "my-courses", ...page(() => import("./pages/dashboard/MyCourses")) },
                  { path: "add-course", ...page(() => import("./pages/dashboard/CourseEditor")) },
                  { path: "edit-course/:courseId", ...page(() => import("./pages/dashboard/CourseEditor")) },
                  { path: "earnings", ...page(() => import("./pages/dashboard/Earnings")) },
                ],
              },
              {
                element: <RequireUser role={ACCOUNT_TYPE.ADMIN} />,
                children: [{ path: "finance", ...page(() => import("./pages/dashboard/FinanceConsole")) }],
              },
            ],
          },
        ],
      },
      {
        element: <RequireUser role={ACCOUNT_TYPE.STUDENT} />,
        children: [
          { path: "/view-course/:courseId", ...page(() => import("./pages/Learn")) },
          { path: "/view-course/:courseId/section/:sectionId/sub-section/:lectureId", ...page(() => import("./pages/Learn")) },
          { path: "/certificate/:courseId", ...page(() => import("./pages/Certificate")) },
        ],
      },
      { path: "*", ...page(() => import("./pages/NotFound")) },
    ],
  },
];

export const createRouter = () => createBrowserRouter(routes);
