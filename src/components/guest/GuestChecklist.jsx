import { useEffect, useRef } from "react";
import { HiCheck, HiChevronDown } from "react-icons/hi2";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { GUEST_TASKS } from "../../demo/guestTasks";
import { enterGuestMode, homeFor } from "../../services/session";
import { completeTask, setChecklistOpen } from "../../slices/guestSlice";

const RADIUS = 15;
const LENGTH = 2 * Math.PI * RADIUS;
const WIDE = 1024;

function Ring({ share }) {
  return (
    <svg viewBox="0 0 36 36" className="h-6 w-6 -rotate-90" fill="none" strokeWidth="6" aria-hidden="true">
      <circle cx="18" cy="18" r={RADIUS} className="stroke-richblack-500" />
      <circle cx="18" cy="18" r={RADIUS} className="stroke-yellow-50 transition-all duration-700" strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - share)} />
    </svg>
  );
}

// A guided tour made of real tasks. The bar always names the next one, and the full list
// folds away on every page change, so it never covers what the guest is doing.
export default function GuestChecklist() {
  const role = useSelector((state) => state.profile.user?.accountType);
  const { done, checklistOpen } = useSelector((state) => state.guest);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const root = useRef(null);
  const tasks = GUEST_TASKS[role] ?? [];
  const finished = tasks.filter(({ id }) => done.includes(id)).length;
  const next = tasks.find(({ id }) => !done.includes(id));

  const started = useRef(false);
  started.current = finished > 0;

  // Opens by itself once per role: on its dashboard, before anything is done, where there is room.
  useEffect(() => {
    dispatch(setChecklistOpen(pathname === homeFor(role) && !started.current && window.innerWidth >= WIDE));
  }, [pathname, role, dispatch]);

  useEffect(() => {
    if (!checklistOpen) return undefined;
    const close = () => dispatch(setChecklistOpen(false));
    const onPointer = (event) => !root.current.contains(event.target) && close();
    const onKey = (event) => event.key === "Escape" && close();
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [checklistOpen, dispatch]);

  const switchRole = async (task) => {
    dispatch(completeTask(task.id));
    await dispatch(enterGuestMode(task.switchTo));
    navigate("/catalog?sort=newest");
  };

  return (
    <div ref={root} className="relative">
      <button type="button" aria-expanded={checklistOpen} onClick={() => dispatch(setChecklistOpen(!checklistOpen))}
        className="flex min-h-9 items-center gap-2 rounded px-2 font-medium text-richblack-5 hover:bg-richblack-600">
        <Ring share={tasks.length ? finished / tasks.length : 0} />
        <span className="max-w-[60vw] truncate">{next ? `Next: ${next.title}` : "Tour finished"}</span>
        <HiChevronDown className={`shrink-0 transition ${checklistOpen ? "rotate-180" : ""}`} />
      </button>

      {checklistOpen && (
        <div className="panel absolute left-0 top-11 z-40 w-80 max-w-[calc(100vw-2rem)] animate-pop p-1.5 shadow-2xl md:left-auto md:right-0">
          <p className="px-2.5 pb-1 pt-2">{finished} of {tasks.length} done</p>
          <ol>
            {tasks.map((task) => {
              const isDone = done.includes(task.id);
              const Row = task.to ? Link : task.switchTo ? "button" : "div";
              return (
                <li key={task.id}>
                  <Row {...(task.to && { to: task.to })} {...(task.switchTo && { type: "button", onClick: () => switchRole(task) })}
                    className={`flex w-full gap-3 rounded-md p-2.5 text-left ${task.to || task.switchTo ? "hover:bg-richblack-700" : ""}`}>
                    <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${isDone ? "bg-caribbeangreen-100 text-richblack-900" : task === next ? "border-2 border-yellow-50" : "border-2 border-richblack-500"}`}>
                      {isDone && <HiCheck />}
                    </span>
                    <span>
                      <span className={`block font-medium ${isDone ? "text-richblack-300" : "text-richblack-5"}`}>
                        {task.title}{isDone && <span className="sr-only"> (done)</span>}
                      </span>
                      {!isDone && <span className="block text-richblack-200">{task.hint}</span>}
                    </span>
                  </Row>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </div>
  );
}
