import { HiOutlineAcademicCap, HiOutlineBanknotes, HiOutlineChartBar, HiOutlineCog6Tooth, HiOutlinePlusCircle, HiOutlineReceiptPercent, HiOutlineRectangleStack, HiOutlineScale } from "react-icons/hi2";
import { useSelector } from "react-redux";
import { NavLink, Outlet } from "react-router-dom";
import { selectIsSandbox, selectUser } from "../../slices/authSlice";
import { ACCOUNT_TYPE } from "../../utils/constants";

const SETTINGS = { to: "/dashboard/settings", label: "Settings", icon: HiOutlineCog6Tooth };
const LINKS = {
  [ACCOUNT_TYPE.STUDENT]: [
    { to: "/dashboard/enrolled-courses", label: "My courses", icon: HiOutlineAcademicCap },
    { to: "/dashboard/purchase-history", label: "Purchases", icon: HiOutlineReceiptPercent },
    SETTINGS,
  ],
  [ACCOUNT_TYPE.INSTRUCTOR]: [
    { to: "/dashboard/instructor", label: "Overview", icon: HiOutlineChartBar },
    { to: "/dashboard/my-courses", label: "Courses", icon: HiOutlineRectangleStack },
    { to: "/dashboard/add-course", label: "New course", icon: HiOutlinePlusCircle },
    { to: "/dashboard/earnings", label: "Earnings", icon: HiOutlineBanknotes },
    SETTINGS,
  ],
  [ACCOUNT_TYPE.ADMIN]: [{ to: "/dashboard/finance", label: "Finance", icon: HiOutlineScale }, SETTINGS],
};

export default function DashboardLayout() {
  const user = useSelector(selectUser);
  const isSandbox = useSelector(selectIsSandbox);
  const links = LINKS[user.accountType].filter((link) => !isSandbox || link !== SETTINGS);
  return (
    <div className="page flex w-full flex-1 flex-col gap-6 pb-20 md:flex-row md:gap-10">
      <nav aria-label="Dashboard" className="no-print -mx-4 overflow-x-auto border-b border-line px-4 scrollbar-none md:mx-0 md:overflow-visible md:w-48 md:shrink-0 md:border-b-0 md:px-0 md:pt-10">
        <ul className="flex gap-1 py-2 md:sticky md:top-32 md:flex-col">
          {links.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink to={to} className={({ isActive }) => `flex min-h-11 items-center gap-3 whitespace-nowrap rounded-xl px-3 font-medium transition ${isActive ? "bg-accent-soft text-ink" : "hover:bg-surface hover:text-ink"}`}>
                <Icon className="text-xl" /> {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="min-w-0 flex-1 md:pt-10"><Outlet /></div>
    </div>
  );
}
