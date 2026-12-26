import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Outlet, ScrollRestoration, useLocation, useNavigation } from "react-router-dom";
import { IS_PREVIEW } from "../../services/preview";
import { refreshUser } from "../../services/session";
import { selectIsGuest } from "../../slices/authSlice";
import GuestBar from "../guest/GuestBar";
import Footer from "./Footer";
import Navbar from "./Navbar";
import PreviewBar from "./PreviewBar";

export default function AppLayout() {
  const isGuest = useSelector(selectIsGuest);
  const dispatch = useDispatch();
  const { pathname } = useLocation();
  const navigation = useNavigation();
  const isWorkspace = /^\/(dashboard|view-course)/.test(pathname);

  useEffect(() => {
    dispatch(refreshUser());
  }, [dispatch]);

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only z-50 rounded-md bg-yellow-50 px-4 py-2 font-semibold text-richblack-900 focus:not-sr-only focus:fixed focus:left-4 focus:top-3">Skip to content</a>
      {navigation.state !== "idle" && <div role="status" aria-label="Loading page" className="fixed inset-x-0 top-0 z-50 h-1 origin-left animate-load bg-yellow-50" />}
      {IS_PREVIEW && <PreviewBar />}
      <Navbar />
      {isGuest && <GuestBar />}
      <main id="main" className="flex flex-1 flex-col">
        <Outlet />
      </main>
      {!isWorkspace && <Footer />}
      <ScrollRestoration />
    </div>
  );
}
