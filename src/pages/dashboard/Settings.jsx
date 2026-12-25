import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import Avatar from "../../components/ui/Avatar";
import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import Field from "../../components/ui/Field";
import PageHeading from "../../components/ui/PageHeading";
import { useAction } from "../../hooks/useAction";
import { usePageTitle } from "../../hooks/usePageTitle";
import { api } from "../../services/apiconnector";
import { logout } from "../../services/session";
import { selectIsGuest } from "../../slices/authSlice";
import { setUser } from "../../slices/profileSlice";

const GENDERS = ["Female", "Male", "Non-binary", "Prefer not to say", "Other"];

function Photo({ user }) {
  const input = useRef(null);
  const dispatch = useDispatch();
  const [upload, busy] = useAction(
    async (file) => {
      const body = new FormData();
      body.append("displayPicture", file);
      const { data } = await api.put("/profile/updateDisplayPicture", body);
      dispatch(setUser(data));
    },
    { success: "Photo updated" }
  );
  return (
    <div className="flex items-center gap-5">
      <Avatar person={user} size={80} />
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(event) => event.target.files[0] && upload(event.target.files[0])} />
      <Button variant="secondary" busy={busy} onClick={() => input.current.click()}>{busy ? "Uploading" : "Change photo"}</Button>
    </div>
  );
}

function ProfileForm({ user }) {
  const dispatch = useDispatch();
  const details = user.additionalDetails ?? {};
  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm({
    defaultValues: {
      firstName: user.firstName, lastName: user.lastName, about: details.about ?? "",
      dateOfBirth: details.dateOfBirth ?? "", gender: details.gender ?? "", contactNumber: details.contactNumber ? String(details.contactNumber) : "",
    },
  });
  const [save, busy] = useAction(
    async (form) => {
      const { updatedUserDetails } = await api.put("/profile/updateProfile", form);
      dispatch(setUser(updatedUserDetails));
      reset(form);
    },
    { success: "Profile saved" }
  );
  return (
    <form onSubmit={handleSubmit(save)} noValidate className="grid gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="First name" error={errors.firstName?.message} {...register("firstName", { required: "Enter your first name" })} />
        <Field label="Last name" error={errors.lastName?.message} {...register("lastName", { required: "Enter your last name" })} />
        <Field label="Phone" type="tel" optional error={errors.contactNumber?.message} {...register("contactNumber", { pattern: { value: /^\d{0,15}$/, message: "Use digits only" } })} />
        <Field label="Date of birth" type="date" optional max={new Date().toISOString().slice(0, 10)} {...register("dateOfBirth")} />
        <Field label="Gender" as="select" optional {...register("gender")}>
          <option value="">Not set</option>
          {GENDERS.map((gender) => <option key={gender}>{gender}</option>)}
        </Field>
      </div>
      <Field label="About you" as="textarea" rows={3} optional hint="Shown on your course pages if you teach." {...register("about")} />
      <Button type="submit" busy={busy} disabled={!isDirty} className="justify-self-start">Save profile</Button>
    </form>
  );
}

function PasswordForm() {
  const { register, handleSubmit, reset, formState: { errors } } = useForm();
  const [save, busy] = useAction(
    async (form) => {
      await api.post("/auth/changepassword", form);
      reset();
    },
    { success: "Password updated" }
  );
  return (
    <form onSubmit={handleSubmit(save)} noValidate className="grid gap-5 sm:grid-cols-2">
      <Field label="Current password" type="password" autoComplete="current-password" error={errors.oldPassword?.message} {...register("oldPassword", { required: "Enter your current password" })} />
      <Field label="New password" type="password" autoComplete="new-password" error={errors.newPassword?.message}
        {...register("newPassword", { required: "Choose a new password", minLength: { value: 8, message: "Use at least 8 characters" } })} />
      <Button type="submit" busy={busy} className="justify-self-start">Update password</Button>
    </form>
  );
}

function DeleteAccount() {
  const [confirming, setConfirming] = useState(false);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [remove, busy] = useAction(
    async () => {
      await api.delete("/profile/deleteProfile");
      navigate("/");
      dispatch(logout());
    },
    { success: "Account deleted" }
  );
  return (
    <>
      <p className="mb-4">This removes your profile, progress and reviews, and your access to courses you bought.</p>
      <Button variant="danger" onClick={() => setConfirming(true)}>Delete my account</Button>
      {confirming && (
        <ConfirmDialog title="Delete your account?" confirmLabel="Delete my account" danger busy={busy} onConfirm={remove} onClose={() => setConfirming(false)}>
          This cannot be undone.
        </ConfirmDialog>
      )}
    </>
  );
}

function Section({ title, children }) {
  return (
    <section className="grid gap-5 border-t border-richblack-700 py-8">
      <h2 className="text-2xl font-bold">{title}</h2>
      <div className="max-w-2xl">{children}</div>
    </section>
  );
}

export default function Settings() {
  usePageTitle("Settings");
  const { user } = useSelector((state) => state.profile);
  const isGuest = useSelector(selectIsGuest);
  return (
    <>
      <PageHeading title="Settings" />
      <Section title="Photo"><Photo user={user} /></Section>
      <Section title="Profile"><ProfileForm key={user._id} user={user} /></Section>
      {isGuest ? (
        <Section title="Password and account">
          <p className="mb-4">Guests have neither. Create an account to keep your progress on every device.</p>
          <Button to="/signup">Create an account</Button>
        </Section>
      ) : (
        <>
          <Section title="Password"><PasswordForm /></Section>
          <Section title="Delete account"><DeleteAccount /></Section>
        </>
      )}
    </>
  );
}
