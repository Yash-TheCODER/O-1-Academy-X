import { useSelector } from "react-redux";
import { selectIsGuest } from "../../slices/authSlice";
import Button from "../ui/Button";
import Illustration from "../ui/Illustration";

// Form on one side, the way in without a form on the other.
export default function AuthLayout({ title, intro, children }) {
  const isGuest = useSelector(selectIsGuest);
  return (
    <div className="grid flex-1 lg:grid-cols-2">
      <div className="mx-auto w-full max-w-md px-4 py-12 sm:py-16">
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
        {intro && <p className="mt-3">{intro}</p>}
        <div className="mt-8">{children}</div>
      </div>
      <div className="flex flex-col justify-center gap-4 border-richblack-700 bg-richblack-800 p-8 max-lg:border-t sm:p-12 lg:border-l">
        <Illustration name="student" className="mb-4 max-w-lg rounded-xl max-lg:hidden" />
        <p className="max-w-md font-display text-3xl font-extrabold leading-tight tracking-tight text-richblack-5 sm:text-4xl">{isGuest ? "Keep what you learn." : "Only looking around?"}</p>
        <p className="max-w-md text-lg">
          {isGuest
            ? "Guest progress stays in this browser. With an account, your courses follow you to any device."
            : "Guest mode opens the whole platform with sample data. No account, no email."}
        </p>
        {!isGuest && <Button to="/guest" variant="secondary" size="lg" className="w-fit">Continue as a guest</Button>}
      </div>
    </div>
  );
}
