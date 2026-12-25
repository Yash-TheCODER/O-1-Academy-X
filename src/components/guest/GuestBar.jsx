import { useState } from "react";
import toast from "react-hot-toast";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { enterGuestMode, homeFor, restartGuestMode } from "../../services/session";
import { ACCOUNT_TYPE } from "../../utils/constants";
import ConfirmDialog from "../ui/ConfirmDialog";
import GuestChecklist from "./GuestChecklist";

const ROLES = [
  [ACCOUNT_TYPE.STUDENT, "Student"],
  [ACCOUNT_TYPE.INSTRUCTOR, "Instructor"],
  [ACCOUNT_TYPE.ADMIN, "Finance"],
];

export default function GuestBar() {
  const role = useSelector((state) => state.profile.user?.accountType);
  const [confirming, setConfirming] = useState(false);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const switchTo = async (accountType) => {
    await dispatch(enterGuestMode(accountType));
    navigate(homeFor(accountType));
  };
  const restart = async () => {
    await dispatch(restartGuestMode());
    setConfirming(false);
    navigate(homeFor(role));
    toast.success("Guest data reset");
  };

  return (
    <div className="no-print z-30 bg-richblack-700 text-sm md:sticky md:top-16">
      <div className="page flex flex-wrap items-center gap-x-4 gap-y-1 py-1.5">
        <p className="hidden font-medium text-richblack-5 lg:block">Guest mode with sample data</p>
        <div role="group" aria-label="View as" className="flex rounded-md bg-richblack-900 p-0.5">
          {ROLES.map(([accountType, label]) => (
            <button key={accountType} type="button" aria-pressed={role === accountType} onClick={() => switchTo(accountType)}
              className={`min-h-9 rounded px-3 font-medium transition ${role === accountType ? "bg-yellow-50 text-richblack-900" : "text-richblack-50 hover:text-richblack-5"}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="order-last w-full md:order-none md:ml-auto md:w-auto"><GuestChecklist /></div>
        <button type="button" onClick={() => setConfirming(true)} className="ml-auto min-h-9 md:ml-0 rounded px-2 font-medium text-richblack-50 hover:text-richblack-5">Start over</button>
      </div>
      {confirming && (
        <ConfirmDialog title="Start over?" confirmLabel="Reset guest data" onConfirm={restart} onClose={() => setConfirming(false)}>
          Your courses, purchases and progress go back to how they were when you came in.
        </ConfirmDialog>
      )}
    </div>
  );
}
