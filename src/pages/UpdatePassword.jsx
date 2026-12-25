import { useForm } from "react-hook-form";
import { useNavigate, useParams } from "react-router-dom";
import AuthLayout from "../components/layout/AuthLayout";
import Button from "../components/ui/Button";
import Field from "../components/ui/Field";
import { useAction } from "../hooks/useAction";
import { usePageTitle } from "../hooks/usePageTitle";
import { api } from "../services/apiconnector";

export default function UpdatePassword() {
  usePageTitle("Choose a new password");
  const { token } = useParams();
  const navigate = useNavigate();
  const { register, handleSubmit, formState: { errors } } = useForm();
  const [save, busy] = useAction(
    async ({ password }) => {
      await api.post("/auth/reset-password", { password, confirmPassword: password, token });
      navigate("/login");
    },
    { success: "Password updated. You can log in now" }
  );

  return (
    <AuthLayout title="Choose a new password">
      <form onSubmit={handleSubmit(save)} noValidate className="grid gap-5">
        <Field label="New password" type="password" autoComplete="new-password" hint="At least 8 characters" error={errors.password?.message}
          {...register("password", { required: "Choose a password", minLength: { value: 8, message: "Use at least 8 characters" } })} />
        <Button type="submit" size="lg" busy={busy}>Save password</Button>
      </form>
    </AuthLayout>
  );
}
