import { useForm } from "react-hook-form";
import { useDispatch } from "react-redux";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthLayout from "../components/layout/AuthLayout";
import Button from "../components/ui/Button";
import Field from "../components/ui/Field";
import { useAction } from "../hooks/useAction";
import { usePageTitle } from "../hooks/usePageTitle";
import { homeFor, login } from "../services/session";

export default function Login() {
  usePageTitle("Log in");
  const { register, handleSubmit, formState: { errors } } = useForm();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  // Only pages that exist for every account. A sample course would not be found on the server.
  const wanted = useLocation().state?.from;
  const from = wanted?.startsWith("/dashboard") ? wanted : null;
  const [submit, busy] = useAction(async (credentials) => {
    const user = await dispatch(login(credentials));
    navigate(from ?? homeFor(user.accountType), { replace: true });
  });

  return (
    <AuthLayout title="Welcome back">
      <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-5">
        <Field label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email", { required: "Enter your email" })} />
        <div>
          <Field label="Password" type="password" autoComplete="current-password" error={errors.password?.message} {...register("password", { required: "Enter your password" })} />
          <Link to="/forgot-password" className="link mt-2 inline-block text-sm">Forgot your password?</Link>
        </div>
        <Button type="submit" size="lg" busy={busy}>{busy ? "Logging in" : "Log in"}</Button>
      </form>
      <p className="mt-6">New here? <Link to="/signup" className="link">Create an account</Link></p>
    </AuthLayout>
  );
}
