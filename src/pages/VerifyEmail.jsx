import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, Navigate, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import AuthLayout from "../components/layout/AuthLayout";
import Button from "../components/ui/Button";
import Field from "../components/ui/Field";
import { useAction } from "../hooks/useAction";
import { usePageTitle } from "../hooks/usePageTitle";
import { request } from "../services/apiconnector";
import { setSignupData } from "../slices/authSlice";
import { USES_TEST_DATA, PREVIEW_CODE } from "../services/preview";
import { homeFor, login } from "../services/session";

export default function VerifyEmail() {
  usePageTitle("Confirm your email");
  const { signupData } = useSelector((state) => state.auth);
  const [otp, setOtp] = useState("");
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [verify, busy] = useAction(async () => {
    const { email, password } = signupData;
    await request("POST", "/auth/signup", { body: { ...signupData, confirmPassword: password, otp } });
    const user = await dispatch(login({ email, password }));
    toast.success(`Welcome, ${user.firstName}`);
    navigate(homeFor(user.accountType), { replace: true });
    dispatch(setSignupData(null));
  });
  const [resend, resending] = useAction(() => request("POST", "/auth/sendotp", { body: { email: signupData.email } }), { success: "We sent a new code" });

  if (!signupData) return <Navigate to="/signup" replace />;

  return (
    <AuthLayout title="Check your email" intro={<>We sent a 6-digit code to <strong className="text-richblack-5">{signupData.email}</strong>. It works for 5 minutes.</>}>
      {USES_TEST_DATA && <p className="panel mb-6 p-4">This is a test version, so no email is sent. Your code is <strong className="font-mono text-richblack-5">{PREVIEW_CODE}</strong>.</p>}
      <form onSubmit={(event) => { event.preventDefault(); verify(); }} className="grid gap-5">
        <Field label="Code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} autoFocus
          onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))} />
        <Button type="submit" size="lg" busy={busy} disabled={otp.length !== 6}>{busy ? "Creating your account" : "Create account"}</Button>
      </form>
      <p className="mt-6 flex gap-5">
        <button type="button" onClick={() => resend()} disabled={resending} className="link">Send a new code</button>
        <Link to="/signup" className="link">Use another email</Link>
      </p>
    </AuthLayout>
  );
}
