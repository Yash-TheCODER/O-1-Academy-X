import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { Outlet, ScrollRestoration, useLocation, useNavigation } from "react-router-dom";
import { refreshUser } from "../../services/session";
import Footer from "./Footer";
import Navbar from "./Navbar";

export default function AppLayout() {
  const dispatch = useDispatch();
  const { pathname, hash } = useLocation();
  const navigation = useNavigation();
  const isWorkspace = /^\/(console|dashboard|view-course)/.test(pathname);

  useEffect(() => {
    dispatch(refreshUser());
  }, [dispatch]);
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash, pathname]);

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only z-50 rounded-xl bg-accent px-4 py-2 font-medium text-on-accent focus:not-sr-only focus:fixed focus:left-4 focus:top-3">Skip to content</a>
      {navigation.state !== "idle" && <div role="status" aria-label="Loading page" className="fixed inset-x-0 top-0 z-50 h-0.5 origin-left animate-load bg-accent" />}
      <Navbar />
      <main id="main" className="flex flex-1 flex-col"><Outlet /></main>
      {!isWorkspace && <Footer />}
      <ScrollRestoration />
    </div>
  );
}
