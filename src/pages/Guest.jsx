import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import Illustration from "../components/ui/Illustration";
import { usePageTitle } from "../hooks/usePageTitle";
import { enterGuestMode, homeFor } from "../services/session";
import { selectIsGuest } from "../slices/authSlice";
import { ACCOUNT_TYPE } from "../utils/constants";
import { useAction } from "../hooks/useAction";

const DOORS = [
  { role: ACCOUNT_TYPE.STUDENT, title: "Student", art: "student", enter: "a student", text: "Watch lessons, buy a course with a simulated payment, earn a certificate." },
  { role: ACCOUNT_TYPE.INSTRUCTOR, title: "Instructor", art: "instructor", enter: "an instructor", text: "Publish a course, see how it performs, withdraw what you earned." },
  { role: ACCOUNT_TYPE.ADMIN, title: "Finance team", art: "finance", enter: "the finance team", text: "Read the ledger, decide a dispute, approve a payout, find a missing payment." },
];

export default function Guest() {
  usePageTitle("Guest mode");
  const isGuest = useSelector(selectIsGuest);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [enter, busy] = useAction(async (role) => {
    await dispatch(enterGuestMode(role));
    navigate(homeFor(role));
  });

  return (
    <div className="flex flex-1 flex-col">
      <div className="page py-10 sm:py-12">
        <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">{isGuest ? "Try another side" : "Who do you want to be?"}</h1>
        <p className="mt-4 max-w-2xl text-lg">
          Everything works, and nothing is real: the courses, people and money are samples that live in your browser. You can switch sides at any time.
        </p>
      </div>
      <div className="page grid gap-6 pb-16 md:grid-cols-3">
        {DOORS.map(({ role, title, art, enter: label, text }) => (
          <button key={role} type="button" disabled={busy} onClick={() => enter(role)} className="panel group flex flex-col overflow-hidden text-left">
            <span className="block overflow-hidden"><Illustration name={art} eager className="transition duration-500 ease-out group-hover:scale-105" /></span>
            <span className="flex flex-1 flex-col p-6">
              <span className="font-display text-3xl font-bold tracking-tight text-ink">{title}</span>
              <span className="mb-6 mt-2 text-lg">{text}</span>
              <span className="mt-auto w-fit rounded-xl bg-accent px-5 py-2.5 font-semibold text-on-accent">Enter as {label}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
