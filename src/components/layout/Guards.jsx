import { useSelector } from "react-redux";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { homeFor } from "../../services/session";
import { selectIsSandbox, selectUser } from "../../slices/authSlice";
import { ACCOUNT_TYPE } from "../../utils/constants";

// Pages for one kind of account. Visitors without an account count as students, and use the sandbox.
export function RequireRole({ role }) {
  const user = useSelector(selectUser);
  const isSandbox = useSelector(selectIsSandbox);
  const { pathname } = useLocation();
  if (user?.accountType === role) return <Outlet />;
  if (isSandbox || !user) return <Navigate to="/login" replace state={{ from: pathname }} />;
  return <Navigate to={homeFor(user.accountType)} replace />;
}
export const StudentOnly = () => <RequireRole role={ACCOUNT_TYPE.STUDENT} />;

export function SignedInOnly() {
  const isSandbox = useSelector(selectIsSandbox);
  const { pathname } = useLocation();
  return isSandbox ? <Navigate to="/login" replace state={{ from: pathname }} /> : <Outlet />;
}

export function SignedOutOnly() {
  const isSandbox = useSelector(selectIsSandbox);
  const user = useSelector(selectUser);
  return isSandbox || !user ? <Outlet /> : <Navigate to={homeFor(user.accountType)} replace />;
}
