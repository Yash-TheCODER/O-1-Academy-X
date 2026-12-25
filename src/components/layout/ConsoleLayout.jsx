import { useEffect } from "react";
import {
  HiOutlineArrowsRightLeft, HiOutlineBanknotes, HiOutlineBolt, HiOutlineBookOpen, HiOutlineCodeBracket, HiOutlineFlag, HiOutlineHome, HiOutlineScale, HiOutlineShieldCheck,
} from "react-icons/hi2";
import { useSelector } from "react-redux";
import { NavLink, Outlet } from "react-router-dom";
import { resetSandbox, startSandboxWorker } from "../../console/client";
import { selectIsSandbox } from "../../slices/authSlice";
import TrafficButton from "../console/TrafficButton";

const LINKS = [
  { to: "/console", label: "Overview", icon: HiOutlineHome, end: true },
  { to: "/console/payments", label: "Payments", icon: HiOutlineArrowsRightLeft },
  { to: "/console/disputes", label: "Disputes", icon: HiOutlineFlag },
  { to: "/console/settlements", label: "Settlements", icon: HiOutlineBanknotes },
  { to: "/console/ledger", label: "Ledger", icon: HiOutlineScale },
  { to: "/console/routing", label: "Routing", icon: HiOutlineBolt },
  { to: "/console/risk", label: "Risk", icon: HiOutlineShieldCheck },
  { to: "/console/webhooks", label: "Webhooks", icon: HiOutlineBookOpen },
  { to: "/console/developers", label: "Developers", icon: HiOutlineCodeBracket },
];

export default function ConsoleLayout() {
  const isSandbox = useSelector(selectIsSandbox);
  useEffect(() => startSandboxWorker(), []);

  return (
    <div className="page flex w-full max-w-[88rem] flex-1 flex-col md:flex-row md:gap-10">
      <aside className="-mx-4 border-b border-line px-4 sm:-mx-6 sm:px-6 md:mx-0 md:w-52 md:shrink-0 md:border-b-0 md:px-0">
        <div className="md:sticky md:top-16 md:flex md:h-[calc(100vh-4rem)] md:flex-col md:py-8">
          <nav aria-label="Console" className="overflow-x-auto scrollbar-none md:overflow-visible">
            <ul className="flex gap-1 py-2 md:flex-col md:py-0">
              {LINKS.map(({ to, label, icon: Icon, end }) => (
                <li key={to}>
                  <NavLink to={to} end={end} className={({ isActive }) => `flex min-h-10 items-center gap-3 whitespace-nowrap rounded-xl px-3 font-medium transition ${isActive ? "bg-accent-soft text-ink" : "text-muted hover:bg-raised hover:text-ink"}`}>
                    <Icon aria-hidden="true" className="text-lg" /> {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="hidden text-sm md:mt-auto md:block">
            <TrafficButton />
            <p className="mt-4 text-muted">{isSandbox ? "Test mode. Your data stays in this browser." : "Test mode. Your data is on the server."}</p>
            {isSandbox && <button type="button" onClick={resetSandbox} className="link mt-2">Start over</button>}
          </div>
        </div>
      </aside>
      <div className="min-w-0 flex-1 py-8 pb-24"><Outlet /></div>
    </div>
  );
}
