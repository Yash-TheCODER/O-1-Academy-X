import { useSelector } from "react-redux";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { homeFor } from "../../services/session";
import { selectIsGuest } from "../../slices/authSlice";

// Signed-in users only (guests count). With `role`, only that account type.
export function RequireUser({ role }) {
  const { token } = useSelector((state) => state.auth);
  const { user } = useSelector((state) => state.profile);
  const location = useLocation();
  if (!token || !user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (role && user.accountType !== role) return <Navigate to={homeFor(user.accountType)} replace />;
  return <Outlet />;
}

// Login and sign-up. Guests may open them, since that is how they get a real account.
export function SignedOutOnly() {
  const { token } = useSelector((state) => state.auth);
  const { user } = useSelector((state) => state.profile);
  const isGuest = useSelector(selectIsGuest);
  if (token && user && !isGuest) return <Navigate to={homeFor(user.accountType)} replace />;
  return <Outlet />;
}
