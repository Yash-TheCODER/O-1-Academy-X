import { useState } from "react";
import { useForm } from "react-hook-form";
import Button from "../components/ui/Button";
import Field from "../components/ui/Field";
import { useAction } from "../hooks/useAction";
import { usePageTitle } from "../hooks/usePageTitle";
import { api } from "../services/apiconnector";

export default function Contact() {
  usePageTitle("Contact");
  const { register, handleSubmit, reset, formState: { errors } } = useForm();
  const [sentTo, setSentTo] = useState(null);
  const [send, busy] = useAction(async (form) => {
    await api.post("/reach/contact", form);
    setSentTo(form.email);
    reset();
  });

  return (
    <div className="page grid w-full gap-12 py-12 sm:py-16 lg:grid-cols-2">
      <div>
        <h1 className="text-5xl font-extrabold leading-none tracking-tight sm:text-7xl">Say hello.</h1>
        <p className="mt-5 max-w-md text-lg">Found a bug, want to teach here, or want to talk about the code? Write to me.</p>
        <p className="mt-6">
          Or find me on <a href="https://www.linkedin.com/in/yash-kumar-rastogi/" className="link">LinkedIn</a>.
        </p>
      </div>
      {sentTo ? (
        <div role="status" className="panel animate-rise self-start p-8">
          <h2 className="text-2xl font-bold">Message sent</h2>
          <p className="mt-2">A copy is on its way to {sentTo}.</p>
          <Button variant="secondary" className="mt-6" onClick={() => setSentTo(null)}>Write another</Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(send)} noValidate className="grid gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="First name" autoComplete="given-name" error={errors.firstname?.message} {...register("firstname", { required: "Enter your name" })} />
            <Field label="Last name" optional autoComplete="family-name" {...register("lastname")} />
          </div>
          <Field label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email", { required: "Enter your email so I can reply" })} />
          <Field label="Message" as="textarea" rows={6} error={errors.message?.message} {...register("message", { required: "Write a message" })} />
          <Button type="submit" size="lg" busy={busy} className="justify-self-start">{busy ? "Sending" : "Send message"}</Button>
        </form>
      )}
    </div>
  );
}
