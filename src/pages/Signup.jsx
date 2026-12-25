import { useForm } from "react-hook-form";
import { useDispatch } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import AuthLayout from "../components/layout/AuthLayout";
import Button from "../components/ui/Button";
import Field from "../components/ui/Field";
import { useAction } from "../hooks/useAction";
import { usePageTitle } from "../hooks/usePageTitle";
import { request } from "../services/apiconnector";
import { setSignupData } from "../slices/authSlice";
import { ACCOUNT_TYPE } from "../utils/constants";

const ROLES = [[ACCOUNT_TYPE.STUDENT, "I want to learn"], [ACCOUNT_TYPE.INSTRUCTOR, "I want to teach"]];

export default function Signup() {
  usePageTitle("Create an account");
  const { register, handleSubmit, watch, formState: { errors } } = useForm({ defaultValues: { accountType: ACCOUNT_TYPE.STUDENT } });
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [submit, busy] = useAction(async (data) => {
    await request("POST", "/auth/sendotp", { body: { email: data.email } });
    dispatch(setSignupData(data));
    navigate("/verify-email");
  });

  return (
    <AuthLayout title="Create an account" intro="We will email you a code to confirm the address.">
      <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-5">
        <fieldset className="grid grid-cols-2 gap-1 rounded-lg bg-richblack-800 p-1">
          <legend className="sr-only">Account type</legend>
          {ROLES.map(([value, label]) => (
            <label key={value} className={`relative grid min-h-11 cursor-pointer place-items-center rounded-md px-3 text-center font-medium transition has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-yellow-50 ${watch("accountType") === value ? "bg-richblack-600 text-richblack-5" : ""}`}>
              <input type="radio" value={value} className="sr-only" {...register("accountType")} />
              {label}
            </label>
          ))}
        </fieldset>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="First name" autoComplete="given-name" error={errors.firstName?.message} {...register("firstName", { required: "Enter your first name" })} />
          <Field label="Last name" autoComplete="family-name" error={errors.lastName?.message} {...register("lastName", { required: "Enter your last name" })} />
        </div>
        <Field label="Email" type="email" autoComplete="email" error={errors.email?.message}
          {...register("email", { required: "Enter your email", pattern: { value: /^\S+@\S+\.\S+$/, message: "That email does not look right" } })} />
        <Field label="Password" type="password" autoComplete="new-password" hint="At least 8 characters" error={errors.password?.message}
          {...register("password", { required: "Choose a password", minLength: { value: 8, message: "Use at least 8 characters" } })} />
        <Button type="submit" size="lg" busy={busy}>{busy ? "Sending the code" : "Continue"}</Button>
      </form>
      <p className="mt-6">Already have an account? <Link to="/login" className="link">Log in</Link></p>
    </AuthLayout>
  );
}
