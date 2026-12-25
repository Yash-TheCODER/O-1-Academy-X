import { useEffect, useRef, useState } from "react";
import { HiBars3, HiOutlineMoon, HiOutlineShoppingCart, HiOutlineSun, HiXMark } from "react-icons/hi2";
import { useDispatch, useSelector } from "react-redux";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { homeFor, logout } from "../../services/session";
import { selectIsSandbox } from "../../slices/authSlice";
import { fullName } from "../../utils/format";
import { setTheme, useTheme } from "../../utils/theme";
import Avatar from "../ui/Avatar";
import Button from "../ui/Button";
import Logo from "../ui/Logo";

const LINKS = [
  { to: "/console", label: "Console" },
  { to: "/catalog", label: "Courses" },
  { to: "/architecture", label: "Architecture" },
];
const linkClass = ({ isActive }) => `rounded-xl px-3 py-2 font-medium transition hover:text-ink ${isActive ? "text-ink" : "text-muted"}`;
const iconClass = "grid h-10 w-10 place-items-center rounded-xl text-xl text-muted transition hover:bg-raised hover:text-ink";

function AccountMenu({ user, onLogout }) {
  const menu = useRef(null);
  const { pathname } = useLocation();
  useEffect(() => {
    menu.current.open = false;
  }, [pathname]);
  useEffect(() => {
    const close = (event) => {
      if (event.type === "keydown" ? event.key === "Escape" : !menu.current?.contains(event.target)) menu.current.open = false;
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  const item = "block w-full rounded px-3 py-2.5 text-left hover:bg-raised hover:text-ink";
  return (
    <details ref={menu} className="relative">
      <summary aria-label="Account menu" className="grid h-11 w-11 cursor-pointer place-items-center rounded-full"><Avatar person={user} size={34} /></summary>
      <div className="panel absolute right-0 top-12 z-50 w-56 animate-pop p-1.5 shadow-lg">
        <p className="truncate border-b border-line px-3 pb-2.5 pt-1.5 text-sm">{fullName(user)}</p>
        <Link to="/console" className={`${item} mt-1.5`}>Console</Link>
        <Link to={homeFor(user.accountType) === "/console" ? "/dashboard/enrolled-courses" : homeFor(user.accountType)} className={item}>My courses</Link>
        <Link to="/dashboard/settings" className={item}>Settings</Link>
        <button type="button" onClick={onLogout} className={item}>Log out</button>
      </div>
    </details>
  );
}

export default function Navbar() {
  const { user } = useSelector((state) => state.profile);
  const isSandbox = useSelector(selectIsSandbox);
  const count = useSelector((state) => state.cart.cart.length);
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const inCourses = /^\/(catalog|courses|cart|view-course|certificate|dashboard)/.test(pathname);

  useEffect(() => setOpen(false), [pathname]);

  const handleLogout = () => {
    navigate("/");
    dispatch(logout());
  };

  return (
    <header className="no-print sticky top-0 z-40 border-b border-line bg-bg/95 backdrop-blur">
      <div className="page flex h-16 max-w-[88rem] items-center gap-1">
        <Link to="/" aria-label="Nodal, home" className="mr-2 rounded-xl sm:mr-6"><Logo /></Link>
        <nav aria-label="Main" className="hidden items-center md:flex">
          {LINKS.map(({ to, label }) => <NavLink key={to} to={to} className={linkClass}>{label}</NavLink>)}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          {(inCourses || count > 0) && (
            <Link to="/cart" aria-label={`Cart, ${count} items`} className={`relative ${iconClass}`}>
              <HiOutlineShoppingCart />
              {count > 0 && <span key={count} className="absolute right-0 top-0 grid h-5 min-w-5 animate-pop place-items-center rounded-full bg-accent px-1 text-xs font-semibold text-on-accent">{count}</span>}
            </Link>
          )}
          <button type="button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label={theme === "dark" ? "Use the light theme" : "Use the dark theme"} className={iconClass}>
            {theme === "dark" ? <HiOutlineSun /> : <HiOutlineMoon />}
          </button>
          {!isSandbox && user ? (
            <AccountMenu user={user} onLogout={handleLogout} />
          ) : (
            <>
              <Button to="/login" variant="ghost" size="sm" className="hidden sm:inline-flex">Log in</Button>
              {!pathname.startsWith("/console") && <Button to="/console" size="sm">Open console</Button>}
            </>
          )}
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu" className={`${iconClass} text-2xl md:hidden`}>{open ? <HiXMark /> : <HiBars3 />}</button>
        </div>
      </div>

      {open && (
        <nav aria-label="Main" className="page grid gap-1 border-t border-line py-3 text-lg md:hidden">
          {LINKS.map(({ to, label }) => <NavLink key={to} to={to} className={linkClass}>{label}</NavLink>)}
          {isSandbox && <NavLink to="/login" className={linkClass}>Log in</NavLink>}
        </nav>
      )}
    </header>
  );
}
