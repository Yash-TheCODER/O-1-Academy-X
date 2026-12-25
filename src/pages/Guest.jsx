import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { usePageTitle } from "../hooks/usePageTitle";
import { enterGuestMode, homeFor } from "../services/session";
import { selectIsGuest } from "../slices/authSlice";
import { ACCOUNT_TYPE } from "../utils/constants";
import { useAction } from "../hooks/useAction";

const DOORS = [
  { role: ACCOUNT_TYPE.STUDENT, title: "Student", color: "bg-yellow-50", text: "Watch lessons, buy a course with a simulated payment, earn a certificate." },
  { role: ACCOUNT_TYPE.INSTRUCTOR, title: "Instructor", color: "bg-blue-50", text: "Publish a course, see how it performs, withdraw what you earned." },
  { role: ACCOUNT_TYPE.ADMIN, title: "Finance team", color: "bg-caribbeangreen-100", text: "Read the ledger, decide a dispute, approve a payout, find a missing payment." },
];

export default function Guest() {
  usePageTitle("Guest mode");
  const [active, setActive] = useState(0);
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
        <h1 className="text-5xl font-extrabold leading-none tracking-tight sm:text-7xl">{isGuest ? "Try another side" : "Who do you want to be?"}</h1>
        <p className="mt-4 max-w-2xl text-lg">
          Everything works, and nothing is real: the courses, people and money are samples that live in your browser. You can switch sides at any time.
        </p>
      </div>
      <div className="flex flex-1 flex-col md:min-h-[26rem] md:flex-row">
        {DOORS.map(({ role, title, color, text }, i) => (
          <button key={role} type="button" disabled={busy} onClick={() => enter(role)} onPointerEnter={() => setActive(i)} onFocus={() => setActive(i)}
            className={`group relative flex min-h-60 flex-col justify-between overflow-hidden p-6 text-left text-richblack-900 transition-[flex-grow] duration-500 ease-out sm:p-8 focus-visible:outline-offset-[-6px] focus-visible:outline-richblack-900 ${color} ${active === i ? "md:grow-[2]" : "md:grow"} md:basis-0`}>
            <span className="font-display text-4xl font-extrabold tracking-tight lg:text-6xl">{title}</span>
            <span className={`mt-6 max-w-sm text-lg font-medium leading-snug transition-opacity duration-300 md:min-w-64 ${active === i ? "" : "md:opacity-0"}`}>
              {text}
              <span className="mt-4 block w-fit rounded-md bg-richblack-900 px-5 py-3 text-base font-semibold text-richblack-5">Enter as {title === "Finance team" ? "the finance team" : title === "Instructor" ? "an instructor" : "a student"}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
