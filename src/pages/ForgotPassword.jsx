import { useState } from "react";
import { Link } from "react-router-dom";
import AuthLayout from "../components/layout/AuthLayout";
import Button from "../components/ui/Button";
import Field from "../components/ui/Field";
import { useAction } from "../hooks/useAction";
import { usePageTitle } from "../hooks/usePageTitle";
import { api } from "../services/apiconnector";
import { USES_TEST_DATA } from "../services/preview";

export default function ForgotPassword() {
  usePageTitle("Reset your password");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [send, busy] = useAction(async () => {
    await api.post("/auth/reset-password-token", { email });
    setSent(true);
  });

  return (
    <AuthLayout
      title={sent ? "Check your email" : "Reset your password"}
      intro={sent ? `If ${email} has an account, a reset link is on its way. It works for one hour.` : "Enter your email and we will send you a link to choose a new one."}
    >
      <form onSubmit={(event) => { event.preventDefault(); send(); }} className="grid gap-5">
        {!sent && <Field label="Email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />}
        <Button type="submit" size="lg" busy={busy} variant={sent ? "secondary" : "primary"}>{sent ? "Send it again" : "Send the link"}</Button>
      </form>
      {sent && USES_TEST_DATA && <p className="panel mt-6 p-4">This is a test version, so no email is sent. <Link to={`/update-password/${encodeURIComponent(email)}`} className="link">Open the link from the email</Link></p>}
      <p className="mt-6"><Link to="/login" className="link">Back to log in</Link></p>
    </AuthLayout>
  );
}
