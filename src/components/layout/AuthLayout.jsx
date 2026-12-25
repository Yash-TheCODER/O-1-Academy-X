import { Link } from "react-router-dom";
import Illustration from "../ui/Illustration";

export default function AuthLayout({ title, intro, children }) {
  return (
    <div className="grid flex-1 lg:grid-cols-2">
      <div className="mx-auto w-full max-w-md px-4 py-12 sm:py-20">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
        {intro && <p className="mt-3">{intro}</p>}
        <div className="mt-8">{children}</div>
      </div>
      <div className="flex flex-col justify-center p-8 sm:p-14">
        <Illustration name="welcome" className="mb-8 w-full rounded-3xl" />
        <p className="max-w-md text-2xl font-semibold leading-snug tracking-tight text-ink sm:text-3xl">You do not need an account to look around.</p>
        <p className="mt-3 max-w-md text-lg">With one, you get API keys, and your payments and courses follow you to any device. <Link to="/console" className="link">Open the console without one</Link></p>
      </div>
    </div>
  );
}
