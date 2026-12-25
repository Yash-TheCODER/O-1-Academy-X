import { useEffect, useRef, useState } from "react";
import { HiBars3, HiOutlineMoon, HiOutlineShoppingCart, HiOutlineSun, HiXMark } from "react-icons/hi2";
import { useDispatch, useSelector } from "react-redux";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { leaveGuestMode, logout, homeFor } from "../../services/session";
import { selectIsGuest } from "../../slices/authSlice";
import { ACCOUNT_TYPE } from "../../utils/constants";
import { fullName } from "../../utils/format";
import { setTheme, useTheme } from "../../utils/theme";
import Avatar from "../ui/Avatar";
import Button from "../ui/Button";
import Logo from "../ui/Logo";

const LINKS = [
  { to: "/catalog", label: "Courses" },
  { to: "/about", label: "How it's built" },
  { to: "/contact", label: "Contact" },
];

const linkClass = ({ isActive }) =>
  `rounded-xl px-3 py-2 font-medium transition hover:text-ink ${isActive ? "text-accent" : "text-body"}`;

function AccountMenu({ user, onLogout }) {
  const menu = useRef(null);
  const { pathname } = useLocation();
  const isGuest = useSelector(selectIsGuest);

  useEffect(() => {
    menu.current.open = false;
  }, [pathname]);
  useEffect(() => {
    const closeOutside = (event) => {
      if (!menu.current?.contains(event.target)) menu.current.open = false;
    };
    const closeOnEscape = (event) => event.key === "Escape" && (menu.current.open = false);
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  const item = "block w-full rounded px-3 py-2.5 text-left hover:bg-raised hover:text-ink";
  return (
    <details ref={menu} className="relative">
      <summary aria-label="Account menu" className="grid h-11 w-11 cursor-pointer place-items-center rounded-full">
        <Avatar person={user} size={36} />
      </summary>
      <div className="panel absolute right-0 top-12 z-50 w-56 animate-pop p-1.5 shadow-2xl">
        <p className="truncate border-b border-line px-3 pb-2.5 pt-1.5 text-sm">{fullName(user)}</p>
        <Link to={homeFor(user.accountType)} className={`${item} mt-1.5`}>Dashboard</Link>
        <Link to="/dashboard/settings" className={item}>Settings</Link>
        <button type="button" onClick={onLogout} className={item}>{isGuest ? "Leave guest mode" : "Log out"}</button>
      </div>
    </details>
  );
}

export default function Navbar() {
  const { user } = useSelector((state) => state.profile);
  const { token } = useSelector((state) => state.auth);
  const isGuest = useSelector(selectIsGuest);
  const count = useSelector((state) => state.cart.cart.length);
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const signedIn = Boolean(token && user);
  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");
  const themeLabel = theme === "dark" ? "Use the light theme" : "Use the dark theme";
  const canBuy = !signedIn || user.accountType === ACCOUNT_TYPE.STUDENT;

  useEffect(() => setOpen(false), [pathname]);

  const handleLogout = async () => {
    navigate("/");
    await dispatch(isGuest ? leaveGuestMode() : logout());
  };

  return (
    <header className="no-print sticky top-0 z-40 border-b border-line bg-bg">
      <div className="page flex h-16 items-center gap-2">
        <Link to="/" aria-label="O(1) Academy X, home" className="mr-1 rounded-xl sm:mr-4"><Logo /></Link>

        <nav aria-label="Main" className="hidden items-center md:flex">
          {LINKS.map(({ to, label }) => <NavLink key={to} to={to} className={linkClass}>{label}</NavLink>)}
        </nav>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          {canBuy && (
            <Link to="/cart" aria-label={`Cart, ${count} items`} className={`relative h-11 w-11 place-items-center rounded-xl text-2xl text-body hover:text-ink ${signedIn || count ? "grid" : "hidden sm:grid"}`}>
              <HiOutlineShoppingCart />
              {count > 0 && (
                <span key={count} className="absolute right-0.5 top-0.5 grid h-5 min-w-5 animate-pop place-items-center rounded-full bg-accent px-1 text-xs font-bold text-on-accent">{count}</span>
              )}
            </Link>
          )}
          <button type="button" onClick={toggleTheme} aria-label={themeLabel} className="hidden h-11 w-11 place-items-center rounded-xl text-xl text-body hover:text-ink md:grid">
            {theme === "dark" ? <HiOutlineSun /> : <HiOutlineMoon />}
          </button>
          {signedIn ? (
            <AccountMenu user={user} onLogout={handleLogout} />
          ) : (
            <>
              <Button to="/login" variant="ghost" size="sm" className="hidden sm:inline-flex">Log in</Button>
              <Button to="/guest" size="sm">Try as guest</Button>
            </>
          )}
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu" className="grid h-11 w-11 place-items-center rounded-xl text-2xl md:hidden">
            {open ? <HiXMark /> : <HiBars3 />}
          </button>
        </div>
      </div>

      {open && (
        <nav aria-label="Main" className="page grid gap-1 border-t border-line py-3 text-lg md:hidden">
          {LINKS.map(({ to, label }) => <NavLink key={to} to={to} className={linkClass}>{label}</NavLink>)}
          {!signedIn && (
            <>
              <NavLink to="/login" className={linkClass}>Log in</NavLink>
              <NavLink to="/signup" className={linkClass}>Create an account</NavLink>
            </>
          )}
          <button type="button" onClick={toggleTheme} className={`text-left ${linkClass({ isActive: false })}`}>{themeLabel}</button>
        </nav>
      )}
    </header>
  );
}
